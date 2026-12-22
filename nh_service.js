// Read-only service reporting, using the latest recorded route as a conservative boundary.
const id=x=>Number(x)||0,ts=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
const fb=x=>typeof x==='string'?(x.trim()==='0'?'':x.trim()):Number.isSafeInteger(x)&&x>0?String(x):'';
const fmt=x=>ts(x)?new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(ts(x))):'—';
const day=x=>{if(!ts(x))return '';const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ts(x))).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const dir=x=>String(x||'').toLowerCase();
const routeTime=r=>Math.max(ts(r.classified_at),ts(r.route_updated_at));
export function validServiceOverview(d){return !!d&&id(d.franchise_id)>0&&/^\d{4}-\d{2}-\d{2}$/.test(d.today)&&['routes','messages','inquiries','parents','students'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&typeof r==='object'&&id(r.id)>0))}
export function buildServiceOverview(d){
 const inquiries=new Map(d.inquiries.map(r=>[id(r.id),r])),canonical=new Map(),parents=new Map(d.parents.map(r=>[id(r.id),r])),children=new Map(d.students.map(r=>[id(r.id),r]));
 for(const [i] of inquiries){let cur=i;const seen=new Set();while(inquiries.has(cur)&&!seen.has(cur)){seen.add(cur);const next=id(inquiries.get(cur).merged_into_inquiry_id);if(!next){canonical.set(i,cur);break}cur=next}}
 // Never accept a page-level route without a branch inquiry link; Facebook IDs are strings, not JS numbers.
 const routes=new Map();let excludedRoutes=0;
 for(const r of d.routes){const canonicalId=canonical.get(id(r.ad_inquiry_id));if(!canonicalId){excludedRoutes++;continue}const page=fb(r.facebook_page_id),sender=fb(r.facebook_sender_id);
 const key=page&&sender?'sender:'+page+':'+sender:'inquiry:'+canonicalId;
 const old=routes.get(key);if(!old||routeTime(r)>routeTime(old.route)||routeTime(r)===routeTime(old.route)&&id(r.id)>id(old.route.id))routes.set(key,{route:r,key,canonicalId,page,sender})
 }
 const byInquiry=new Map(),service=new Map();
 for(const entry of routes.values()){const a=byInquiry.get(entry.canonicalId)||[];a.push(entry);byInquiry.set(entry.canonicalId,a)}
 for(const entry of routes.values()){const {route:r,canonicalId}=entry;if(dir(r.message_route)!=='service')continue;
 const original=inquiries.get(id(r.ad_inquiry_id)),i=inquiries.get(canonicalId);
 const student=children.get(id(i.student_id)||id(original?.student_id));
 const parent=parents.get(id(i.parent_id)||id(original?.parent_id)||id(student?.parent_id));
 const linkedChildren=parent?[...children.values()].filter(c=>id(c.parent_id)===id(parent.id)):student?[student]:[];
 service.set(entry.key,{...entry,name:r.facebook_name||i.facebook_name||'Unknown contact',parent:parent||null,children:linkedChildren,cutoff:routeTime(r),messages:[],excludedEarlier:0});
 }
 const seen=new Set();let unknownDirection=0,ambiguous=0;
 for(const m of [...d.messages].sort((a,b)=>ts(a.message_timestamp)-ts(b.message_timestamp)||id(a.id)-id(b.id))){
 const date=ts(m.message_timestamp);if(!date)continue;const page=fb(m.facebook_page_id),sender=fb(m.sender_id),linkedId=id(m.ad_inquiry_id),cid=canonical.get(linkedId);
 // A conflicting authoritative inquiry is not corrected by a sender match.
 if(linkedId&&!cid)continue;
 const exact=page&&sender?routes.get('sender:'+page+':'+sender):null;
 let route=exact;
 if(route&&cid&&cid!==route.canonicalId){ambiguous++;continue}
 if(!route&&cid){const candidates=byInquiry.get(cid)||[];const compatible=candidates.filter(x=>(!page||!x.page||page===x.page)&&(!sender||!x.sender||sender===x.sender));if(compatible.length===1)route=compatible[0];else if(compatible.length>1){ambiguous++;continue}}
 if(!route)continue;const row=service.get(route.key);if(!row)continue;
 const messageKey=String(m.message_id||'').trim();const dedup=messageKey?'msg:'+page+':'+messageKey:'id:'+id(m.id);
 if(seen.has(dedup))continue;seen.add(dedup);
 if(!row.cutoff||date<row.cutoff){row.excludedEarlier++;continue}
 const direction=dir(m.direction);if(direction!=='inbound'&&direction!=='outbound'){unknownDirection++;continue}
 row.messages.push({date,direction,actor:dir(m.actor_type)});
 }
 const rows=[...service.values()];for(const r of rows){r.lastInbound=Math.max(0,...r.messages.filter(m=>m.direction==='inbound').map(m=>m.date));r.lastOutbound=Math.max(0,...r.messages.filter(m=>m.direction==='outbound').map(m=>m.date));r.last=Math.max(r.lastInbound,r.lastOutbound);r.state=!r.cutoff?'unknown':!r.last?'none':r.lastInbound>r.lastOutbound?'inbound':r.lastOutbound>r.lastInbound?'outbound':'tied';}
 return {rows,today:d.today,excludedRoutes,unknownDirection,ambiguous};
}
const el=(tag,cls,val)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(val!==undefined)e.textContent=val;return e};
const labels={inbound:'Latest inbound',outbound:'Latest outbound',none:'No activity since classification',unknown:'Classification date unavailable',tied:'Direction not established'};
export function renderServiceOverview(root,model,periodSelector,track=()=>{}){
 root.replaceChildren();const controls=el('div'),filters=el('div','nh-pipeline-filters nh-service-filters'),stats=el('div','nh-attendance-summary nh-service-stats'),meta=el('p','nh-empty'),results=el('div','nh-service-results'),pager=el('div','nh-pipeline-pager');root.append(controls,filters,stats,meta,results,pager);
 let range={start:model.today.slice(0,7)+'-01',end:model.today},page=0,ready=false;
 const field=(label,input)=>{const l=el('label');l.append(el('span','',label),input);filters.append(l);return input};
 const select=(label,options)=>{const s=el('select');for(const [v,t]of options){const o=el('option','',t);o.value=v;s.append(o)}return field(label,s)};
 const search=el('input');search.type='search';search.placeholder='Parent or child';field('Search',search);
 const state=select('Latest recorded activity',[['','All contacts'],...Object.entries(labels)]);
 const link=select('Family link',[['','All contacts'],['linked','Linked parent'],['unlinked','No linked parent']]);
 const activity=select('Activity in selected period',[['','All contacts'],['active','With messages'],['inactive','No messages']]);
 const selector=periodSelector(controls,{today:model.today,track,onApply:r=>{range=r;page=0;if(ready)draw()},onCancel:()=>{}});if(selector.initialRange)range=selector.initialRange;
 const detail=(label,value)=>{const d=el('div');d.append(el('span','',label),el('strong','',value));return d};
 const size=40;
 function draw(){
 const query=search.value.trim().toLowerCase();
 const rows=model.rows.map(r=>{const messages=r.messages.filter(m=>day(m.date)>=range.start&&day(m.date)<=range.end);return {...r,periodMessages:messages,inbound:messages.filter(x=>x.direction==='inbound').length,outbound:messages.filter(x=>x.direction==='outbound').length}}).filter(r=>(!state.value||r.state===state.value)&&(!link.value||(link.value==='linked')===!!r.parent)&&(!activity.value||(activity.value==='active')===!!r.periodMessages.length)&&(!query||[r.name,r.parent?.full_name,...r.children.map(c=>c.name+' '+(c.preferred_name||''))].join(' ').toLowerCase().includes(query)));
 rows.sort((a,b)=>(a.state==='inbound'?0:1)-(b.state==='inbound'?0:1)||b.last-a.last||a.name.localeCompare(b.name));
 stats.replaceChildren();for(const [label,n]of [['Service contacts',rows.length],['Active in period',rows.filter(r=>r.periodMessages.length).length],['Inbound in period',rows.reduce((n,r)=>n+r.inbound,0)],['Outbound in period',rows.reduce((n,r)=>n+r.outbound,0)],['Latest inbound (current)',rows.filter(r=>r.state==='inbound').length],['Linked parents',new Set(rows.filter(r=>r.parent).map(r=>id(r.parent.id))).size]]){const box=el('div');box.append(el('span','',label),el('strong','',String(n)));stats.append(box)}
 const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);meta.textContent=rows.length+' service contacts · '+range.start+' to '+range.end+(pages>1?' · Page '+(page+1)+' of '+pages:'');results.replaceChildren();pager.replaceChildren();
 if(!rows.length){results.append(el('p','nh-empty','No matching service contacts.'));return}
 const header=el('div','nh-service-row nh-pipeline-header');for(const h of ['Contact','Latest activity','Inbound','Outbound','Status',''])header.append(el('span','',h));results.append(header);
 for(const r of rows.slice(page*size,(page+1)*size)){const item=el('details','nh-pipeline-item'),summary=el('summary','nh-service-row'),name=el('div','nh-service-name');name.append(el('strong','',r.name),el('small','',r.parent?r.parent.full_name:'No linked parent record'));summary.append(name,el('span','nh-service-last',fmt(r.last)),el('span','nh-service-num',String(r.inbound)),el('span','nh-service-num',String(r.outbound)),el('span',r.state==='inbound'?'nh-service-followup':'',labels[r.state]),el('span','nh-pipeline-chevron','›'));item.append(summary);
 const body=el('div','nh-pipeline-detail');body.append(detail('Service route updated',fmt(r.cutoff)),detail('Latest inbound',fmt(r.lastInbound)),detail('Latest outbound',fmt(r.lastOutbound)),detail('Linked family',r.parent?r.parent.full_name+(r.parent.is_active?' · Active':' · Inactive'):'No linked parent'),detail('Children',r.children.length?r.children.map(c=>(c.preferred_name||c.name)+(c.is_active?'':' (inactive)')).join(', '):'No linked child'),detail('Earlier or unclassified messages excluded',String(r.excludedEarlier)));
 if(r.periodMessages.length){const hist=el('div','nh-pipeline-history');hist.append(el('strong','','Recent recorded activity in period'));for(const m of [...r.periodMessages].reverse().slice(0,20)){const line=el('div');line.append(el('span','',m.direction==='inbound'?'Incoming message':'Outgoing message'),el('span','',fmt(m.date)));hist.append(line)}body.append(hist)}item.append(body);item.addEventListener('toggle',()=>{if(item.open)track('service_contact_opened',{operation:'service_overview'})});results.append(item)}
 if(pages>1){const p=el('button','','Previous'),n=el('button','','Next');p.type=n.type='button';p.disabled=page===0;n.disabled=page===pages-1;p.addEventListener('click',()=>{page--;draw()});n.addEventListener('click',()=>{page++;draw()});pager.append(p,n)}
 }
 for(const [key,control]of [['status',state],['link',link],['activity',activity]])control.addEventListener('change',()=>{page=0;track('report_filter_changed',{operation:'service_overview',filter:key});draw()});search.addEventListener('input',()=>{page=0;draw()});root.append(el('p','nh-empty','Current service contacts only. Message counts start at the latest classification or route update. Latest inbound means no later outgoing message was recorded; it is not proof of an unanswered question.'));
 if(model.excludedRoutes||model.ambiguous||model.unknownDirection)root.append(el('p','nh-empty','Records lacking a reliable branch/contact or message-direction match were excluded.'));
 ready=true;draw();
}
