// Read-only Ads Journey pipeline. All timestamps shown in Philippine time.
const list=x=>Array.isArray(x)?x:[];
const num=x=>Number(x)||0;
const time=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
const stamp=x=>time(x)?new Date(time(x)).toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const day=x=>time(x)?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time(x))).filter(p=>p.type!=='literal').reduce((v,p)=>(v[p.type]=p.value,v),{}):null;
const iso=x=>{const d=day(x);return d?d.year+'-'+d.month+'-'+d.day:''};
const labels={inquiry:'New inquiry',inquiry_followup:'Inquiry follow-up',inquiry_follow_up:'Inquiry follow-up',inquiry_follow_up_pending:'Re-engagement',scheduled:'Appointment scheduled',awaiting_outcome:'Awaiting franchise outcome',follow_up_decision:'Parent follow-up',follow_up:'Parent follow-up',followup:'Parent follow-up',enrollment:'Enrollment',wait_parent_reply:'Wait for parent reply',contact_franchise:'Contact franchise',follow_up_parent:'Follow up with parent',send_details_to_franchise:'Send details to franchise',send_to_franchise:'Send to franchise',wait_for_scheduled_visit_trial:'Wait for appointment'};
const pretty=x=>labels[x]||String(x||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())||'—';
const states={open:'Open',dormant:'Dormant',closed:'Closed',enrolled:'Enrolled',inactive:'Inactive',unlinked:'No journey'};
export function validSalesPipeline(d){return !!d&&num(d.franchise_id)>0&&/^\d{4}-\d{2}-\d{2}$/.test(d.today)&&['inquiries','journeys','appointment_events'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&typeof r==='object'&&num(r.id)>0))}
export function buildSalesPipeline(d){
 const inquiries=new Map(list(d.inquiries).map(r=>[num(r.id),r])),canonical=new Map(),unresolved=new Set();
 for(const [id] of inquiries){let cur=id;const seen=new Set();while(inquiries.has(cur)&&!seen.has(cur)){seen.add(cur);const next=num(inquiries.get(cur).merged_into_inquiry_id);if(!next){canonical.set(id,cur);break}cur=next}if(!canonical.has(id))unresolved.add(id)}
 const groups=new Map(),journeyIds=new Map();
 for(const j of list(d.journeys)){const id=canonical.get(num(j.ad_inquiry_id));if(!id)continue;const arr=groups.get(id)||[];arr.push(j);groups.set(id,arr);journeyIds.set(num(j.id),id)}
 const events=new Map();
 for(const e of list(d.appointment_events)){const id=journeyIds.get(num(e.ad_journey_id));if(!id)continue;const arr=events.get(id)||[];arr.push(e);events.set(id,arr)}
 const rows=[];
 for(const [id,i] of inquiries){if(canonical.get(id)!==id)continue;const all=groups.get(id)||[],direct=all.filter(j=>num(j.ad_inquiry_id)===id);
 const newest=arr=>[...arr].sort((a,b)=>(time(b.last_activity_at)||time(b.updated_at)||time(b.created_at))-(time(a.last_activity_at)||time(a.updated_at)||time(a.created_at))||num(b.id)-num(a.id))[0];
 const j=direct.find(j=>num(j.id)===num(i.journey_id))||newest(direct)||newest(all)||null;
 const state=j?.enrolled?'enrolled':i.is_active===false?'inactive':!j?'unlinked':j.is_closed?'closed':j.is_dormant?'dormant':'open';
 const related=new Set(all.filter(x=>num(x.id)===num(j?.id)||num(x.ad_inquiry_id)!==id).map(x=>num(x.id)));
 const history=(events.get(id)||[]).filter(e=>related.has(num(e.ad_journey_id))).sort((a,b)=>(time(a.event_at)||time(a.created_at))-(time(b.event_at)||time(b.created_at))||num(a.id)-num(b.id));
 let appointment=null,kind='Appointment';
 for(const e of history){const t=e.event_type;if(t==='trial_scheduled')kind='Free trial';if(t==='visit_scheduled')kind='School visit';if(['trial_scheduled','visit_scheduled','rescheduled'].includes(t)&&time(e.scheduled_for)){appointment={kind,date:time(e.scheduled_for),outcome:''}}else if(appointment&&['trial_completed','visit_completed','no_show','trial_no_show','visit_no_show','cancelled','trial_cancelled','visit_cancelled','appointment_cancelled'].includes(t)){appointment.outcome=pretty(t)}}
 const action=state==='open'&&j.next_action_type&&j.next_action_type!=='none'?{type:pretty(j.next_action_type),date:time(j.next_action_at)}:null;
 rows.push({id,name:i.facebook_name||'Unnamed inquiry',inquiryType:i.inquiry_type||'',first:time(i.first_message_at)||time(i.created_at),state,stage:j?.current_stage||'',status:j?.current_status||'',last:time(j?.last_activity_at)||time(j?.created_at),enrolledAt:time(j?.enrolled_at),appointment,action,history,merged:[...canonical].filter(([a,b])=>b===id&&a!==id).length,duplicate:Math.max(0,direct.length-1)});
 }
 const counts=Object.fromEntries(Object.keys(states).map(k=>[k,rows.filter(r=>r.state===k).length]));return {rows,counts,today:d.today,unresolved:unresolved.size,duplicates:rows.reduce((s,r)=>s+r.duplicate,0)};
}
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n};
export function renderSalesPipeline(root,model,track=()=>{}){
 root.replaceChildren();const stats=el('div','nh-attendance-summary nh-pipeline-stats');
 for(const k of ['open','dormant','enrolled','closed','inactive','unlinked']){const item=el('div');item.append(el('span','',states[k]),el('strong','',String(model.counts[k])));stats.append(item)}root.append(stats);
 const filters=el('div','nh-pipeline-filters'),results=el('div','nh-pipeline-results'),count=el('p','nh-empty'),pager=el('div','nh-pipeline-pager');
 const field=(title,control)=>{const l=el('label');l.append(el('span','',title),control);filters.append(l);return control};
 const select=(title,options,value)=>{const s=el('select');for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o)}s.value=value;return field(title,s)};
 const search=el('input');search.type='search';search.placeholder='Search by name';field('Search',search);
 const state=select('Status',[['all','All statuses'],...Object.entries(states)],'open');
 const unique=k=>[...new Set(model.rows.map(r=>r[k]).filter(Boolean))].sort().map(x=>[x,pretty(x)]);
 const stage=select('Stage',[['','All stages'],...unique('stage')],'');
 const type=select('Inquiry type',[['','All types'],...unique('inquiryType')],'');
 const date=(title)=>{const i=el('input');i.type='date';i.max=model.today;return field(title,i)};
 const from=date('First inquiry from'),to=date('First inquiry through');
 const sort=select('Sort',[['recent','Latest activity'],['new','Newest inquiry'],['name','Name A–Z'],['action','Next action']],'recent');
 root.append(filters,count,results,pager);
 if(model.unresolved||model.duplicates)root.append(el('p','nh-empty',[model.unresolved?model.unresolved+' unresolved merged records excluded.':'',model.duplicates?model.duplicates+' duplicate current journeys consolidated.':''].filter(Boolean).join(' ')));
 let page=0;const size=40;
 const detail=(label,value)=>{const n=el('div');n.append(el('span','',label),el('strong','',value));return n};
 function draw(){
 const q=search.value.trim().toLowerCase();const invalid=from.value&&to.value&&from.value>to.value;
 const rows=invalid?[]:model.rows.filter(r=>(state.value==='all'||r.state===state.value)&&(!stage.value||r.stage===stage.value)&&(!type.value||r.inquiryType===type.value)&&(!q||r.name.toLowerCase().includes(q))&&(!from.value||iso(r.first)>=from.value)&&(!to.value||!!iso(r.first)&&iso(r.first)<=to.value));
 rows.sort((a,b)=>sort.value==='name'?a.name.localeCompare(b.name):sort.value==='new'?b.first-a.first:sort.value==='action'?(a.action?.date||Infinity)-(b.action?.date||Infinity)||b.last-a.last:b.last-a.last);
 const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);count.textContent=invalid?'Start date must be on or before the end date.':rows.length+' inquiries'+(pages>1?' · Page '+(page+1)+' of '+pages:'');results.replaceChildren();pager.replaceChildren();
 if(!rows.length){results.append(el('p','nh-empty','No matching inquiries.'));return}
 const header=el('div','nh-pipeline-row nh-pipeline-header');for(const h of ['Inquiry','Stage / status','Last activity','Next action',''])header.append(el('span','',h));results.append(header);
 for(const r of rows.slice(page*size,(page+1)*size)){
 const wrapper=el('details','nh-pipeline-item'),summary=el('summary','nh-pipeline-row'),name=el('div','nh-pipeline-name'),stageCell=el('div'),last=el('div','nh-pipeline-last',stamp(r.last)),actionCell=el('div','nh-pipeline-next');
 name.append(el('strong','',r.name),el('small','',pretty(r.inquiryType)+' · '+(iso(r.first)||'Unknown date')));
 stageCell.append(el('strong','',r.stage?pretty(r.stage):states[r.state]),el('small','nh-pipeline-state nh-state-'+r.state,states[r.state]+(r.status?' · '+pretty(r.status):'')));
 actionCell.append(el('span','',r.action?.type||'—'));if(r.action?.date)actionCell.append(el('small','',stamp(r.action.date)));summary.append(name,stageCell,last,actionCell,el('span','nh-pipeline-chevron','›'));wrapper.append(summary);
 const body=el('div','nh-pipeline-detail');body.append(detail('First inquiry',stamp(r.first)),detail('Last activity',stamp(r.last)),detail('Journey status',pretty(r.status)),detail('Enrollment reported',stamp(r.enrolledAt)),detail('Latest recorded appointment',r.appointment?r.appointment.kind+' · '+stamp(r.appointment.date):'No booking record'),detail('Recorded appointment outcome',r.appointment?.outcome||'Not recorded'),detail('Next action',r.action?r.action.type+(r.action.date?' · '+stamp(r.action.date):''):'None'));
 if(r.merged)body.append(detail('Merged inquiries',String(r.merged)));
 if(r.history.length){const hist=el('div','nh-pipeline-history');hist.append(el('strong','','Appointment history'));for(const e of [...r.history].reverse()){const line=el('div');line.append(el('span','',pretty(e.event_type)),el('span','',stamp(e.event_at||e.created_at)+(time(e.scheduled_for)?' · Booked for '+stamp(e.scheduled_for):'')));hist.append(line)}body.append(hist)}
 wrapper.append(body);wrapper.addEventListener('toggle',()=>{if(wrapper.open)track('pipeline_detail_opened',{operation:'sales_pipeline'})});results.append(wrapper);
 }
 if(pages>1){const prev=el('button','','Previous'),next=el('button','','Next');prev.type=next.type='button';prev.disabled=page===0;next.disabled=page===pages-1;prev.addEventListener('click',()=>{page--;draw()});next.addEventListener('click',()=>{page++;draw()});pager.append(prev,next)}
 }
 for(const [key,node] of [['status',state],['stage',stage],['inquiry_type',type],['date_from',from],['date_to',to],['sort',sort]])node.addEventListener('change',()=>{page=0;track('report_filter_changed',{operation:'sales_pipeline',filter:key});draw()});
 search.addEventListener('input',()=>{page=0;draw()});draw();
}
