/* NestHome engagement: current account adoption and dated usage are separate. */
const pos=v=>Number.isInteger(v)&&v>0;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const clean=v=>typeof v==='string'?v.trim():'';
const ts=v=>{if(v==null||v===0||v===''||typeof v==='boolean')return 0;const d=new Date(typeof v==='string'&&/^\d+$/.test(v)?Number(v):v);return Number.isFinite(d.getTime())&&d.getTime()>0?d.getTime():0};
const manila=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'});
const day=v=>{const n=ts(v);if(!n)return '';const p=Object.fromEntries(manila.formatToParts(new Date(n)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const inRange=(v,start,end)=>{const d=day(v);return !!d&&d>=start&&d<=end};
const keys=['families','students','accounts','usage_sessions','sessions'];
const byId=rows=>new Map(rows.map(r=>[r.id,r]));
const eventNames={chapter_view:'Chapter views',album_open:'Albums opened',media_view_requested:'Media view requests',download_requested:'Download requests',bulk_download_requested:'Bulk download requests',share_requested:'Share requests',social_post_open:'Social posts opened',notifications_open:'Notifications opened',account_open:'Account screen opened'};
const eventCounts=()=>Object.fromEntries(Object.keys(eventNames).map(k=>[k,0]));
const childName=s=>clean(s?.name)||clean(s?.preferred_name)||'Unnamed child';
export function validParentEngagement(d){
 return pos(d?.franchise_id)&&validDate(d.range_start)&&validDate(d.range_end)&&d.range_start<=d.range_end&&keys.every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&pos(r.id)))&&
 d.families.every(r=>typeof r.is_active==='boolean')&&d.students.every(r=>typeof r.is_active==='boolean')&&d.accounts.every(r=>pos(r.parent_id)&&typeof r.is_active==='boolean')&&
 d.usage_sessions.every(r=>pos(r.parent_id)&&pos(r.student_id)&&inRange(r.started_at,d.range_start,d.range_end));
}
export function mergeParentEngagement(parts,start,end){
 if(!parts.length||parts.some(d=>!validParentEngagement(d)||d.franchise_id!==parts[0].franchise_id))throw Error('Invalid parent engagement response');
 const result={franchise_id:parts[0].franchise_id,range_start:start,range_end:end};
 for(const k of keys){const map=new Map();for(const d of parts)for(const r of d[k])map.set(r.id,r);result[k]=[...map.values()]}
 return result;
}
export function parentEngagementSummary(data){
 const families=byId(data.families),students=byId(data.students),accounts=byId(data.accounts),sessions=byId(data.sessions),rows=new Map();
 const makeStat=()=>({sessions:0,activeMs:0,lastActivity:0,days:new Set(),accountsUsed:new Set(),childrenUsed:new Set(),events:eventCounts(),incomplete:0,missingEvents:0,badDuration:0});
 const totals=makeStat();let orphanStudents=0,unlinked=0,missingAccount=0,duplicates=0,ungrouped=0;
 for(const f of families.values())rows.set(f.id,{id:f.id,name:clean(f.full_name)||'Unnamed family',parentActive:f.is_active,children:[],accounts:[],activeChildren:0,activeAccounts:0,lastLogin:0,...makeStat()});
 for(const s of students.values()){
  const row=rows.get(s.parent_id);if(!row){if(s.is_active)orphanStudents++;continue}
  row.children.push({...s,schedule:clean(sessions.get(s.session_enrolled)?.name)});if(s.is_active)row.activeChildren++;
 }
 for(const a of accounts.values()){const row=rows.get(a.parent_id);if(!row)continue;row.accounts.push(a);if(a.is_active)row.activeAccounts++;row.lastLogin=Math.max(row.lastLogin,ts(a.last_login_at))}
 const distinct=new Map();
 for(const s of data.usage_sessions){
  if(!inRange(s.started_at,data.range_start,data.range_end))continue;
  const uuid=clean(s.session_uuid),key=uuid?'uuid:'+uuid:'id:'+s.id;
  if(!uuid)ungrouped++;
  const prev=distinct.get(key);
  if(prev){duplicates++;if(ts(prev.last_event_at)>ts(s.last_event_at)||(ts(prev.last_event_at)===ts(s.last_event_at)&&Number(prev.event_count||0)>Number(s.event_count||0)))continue}
  distinct.set(key,s)
 }
 const device=new Map(),chapterTypes=new Map();let usedFamilies=0;
 function add(s,u){
  s.sessions++;s.days.add(day(u.started_at));s.lastActivity=Math.max(s.lastActivity,ts(u.last_event_at),ts(u.started_at));
  if(pos(u.user_id))s.accountsUsed.add(u.user_id);if(pos(u.student_id))s.childrenUsed.add(u.student_id);
  if(u.is_complete!==true)s.incomplete++;
  const active=u.active_duration_ms,total=u.total_duration_ms;
  if(typeof active==='number'&&Number.isFinite(active)&&active>=0&&(!(typeof total==='number'&&Number.isFinite(total))||active<=total))s.activeMs+=active;else s.badDuration++;
  if(!Array.isArray(u.events)||(Number.isInteger(u.event_count)&&u.event_count>u.events.length))s.missingEvents++;
  if(Array.isArray(u.events))for(const e of u.events){if(e&&Object.hasOwn(s.events,e.event))s.events[e.event]++}
 }
 for(const u of distinct.values()){
  const row=rows.get(u.parent_id),student=students.get(u.student_id),account=accounts.get(u.user_id);
  if(!row||!student||student.parent_id!==u.parent_id||(account&&account.parent_id!==u.parent_id)){unlinked++;continue}
  if(!account)missingAccount++;
  add(row,u);add(totals,u);
  const dev=['mobile','tablet','desktop'].includes(u.device_type)?u.device_type:'unknown';device.set(dev,(device.get(dev)||0)+1);
  if(Array.isArray(u.events))for(const e of u.events)if(e?.event==='chapter_view'){const raw=clean(e.chapter_type),type=['intro','story','activity','learning','growth','award','moment','prompt','media','today','next','experience','worksheet','memories'].includes(raw)?raw:'Other / unknown';chapterTypes.set(type,(chapterTypes.get(type)||0)+1)}
 }
 const list=[...rows.values()],current=list.filter(r=>r.activeChildren>0);
 const activeAccountFamilies=current.filter(r=>r.activeAccounts>0).length;
 const noAccountFamilies=current.filter(r=>r.accounts.length===0).length;
 const inactiveOnlyFamilies=current.filter(r=>r.accounts.length>0&&!r.activeAccounts).length;
 const signedInFamilies=current.filter(r=>r.accounts.some(a=>ts(a.last_login_at)>0)).length;
 const usedCurrent=current.filter(r=>r.sessions>0).length;usedFamilies=list.filter(r=>r.sessions>0).length;
 return {start:data.range_start,end:data.range_end,rows:list,currentCount:current.length,activeAccountFamilies,noAccountFamilies,inactiveOnlyFamilies,signedInFamilies,usedCurrent,usedFamilies,totals,device,chapterTypes,orphanStudents,unlinked,missingAccount,duplicates,ungrouped};
}
export function renderParentEngagement(target,m,track=()=>{}){
 const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=String(t);if(cls)e.className=cls;return e};
 const number=n=>new Intl.NumberFormat('en-PH').format(n);
 const ratio=(a,b)=>b?Math.round(100*a/b)+'%':'—';
 const duration=ms=>{const seconds=Math.floor(ms/1000),h=Math.floor(seconds/3600),min=Math.floor(seconds%3600/60),s=seconds%60;return h?h+'h '+min+'m':min?min+'m '+s+'s':s+'s'};
 const fmt=d=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 const stamp=n=>n?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Manila'}).format(new Date(n)):'—';
 const section=t=>node('h3',t,'nh-engagement-heading');
 function grid(items){const g=node('div','','nh-attendance-summary nh-engagement-stats');for(const [label,value]of items){const cell=node('div');cell.append(node('small',label),node('strong',value));g.append(cell)}return g}
 target.replaceChildren();
 target.append(section('Current account adoption'),grid([
  ['Families with active children',number(m.currentCount)],['With active account',number(m.activeAccountFamilies)+' / '+number(m.currentCount)],['Adoption',ratio(m.activeAccountFamilies,m.currentCount)],['Without any account',number(m.noAccountFamilies)],['Inactive accounts only',number(m.inactiveOnlyFamilies)],['Ever signed in (recorded)',number(m.signedInFamilies)]
 ]));
 target.append(node('p','Account and enrollment status are current snapshots, even when viewing earlier usage. Siblings and multiple accounts count as one family.','nh-empty'));
 target.append(section('Engagement in selected period'),node('p',fmt(m.start)+' – '+fmt(m.end),'nh-student-summary'),grid([
  ['Families using NestHome',number(m.usedFamilies)],['Current families using NestHome',number(m.usedCurrent)+' / '+number(m.currentCount)],['Usage sessions',number(m.totals.sessions)],['Recorded active time',duration(m.totals.activeMs)],['Accounts with recorded usage',number(m.totals.accountsUsed.size)],['Children selected',number(m.totals.childrenUsed.size)]
 ]));
 target.append(node('p','All linked family usage in the period is included, including historical or inactive families. Each usage session and its recorded duration are assigned to its Manila start date. Sessions are not sign-in counts.','nh-empty'));
 const notes=[];if(m.orphanStudents)notes.push(number(m.orphanStudents)+' active children have no linked family in the branch directory.');if(m.unlinked)notes.push(number(m.unlinked)+' sessions with inconsistent family links excluded.');if(m.missingAccount)notes.push(number(m.missingAccount)+' sessions refer to an account not in the current directory.');if(m.duplicates)notes.push(number(m.duplicates)+' duplicate session snapshots removed.');if(m.ungrouped)notes.push(number(m.ungrouped)+' sessions lack a UUID and use record IDs.');if(m.totals.incomplete)notes.push(number(m.totals.incomplete)+' sessions are incomplete checkpoints.');if(m.totals.badDuration)notes.push(number(m.totals.badDuration)+' sessions have unavailable or invalid active duration.');if(m.totals.missingEvents)notes.push(number(m.totals.missingEvents)+' sessions have incomplete event data.');
 if(notes.length)target.append(node('p',notes.join(' '),'nh-empty'));
 target.append(section('Recorded content activity'));
 const events=node('div','','nh-engagement-event-grid');
 for(const [k,label]of Object.entries(eventNames)){const c=node('div','','nh-engagement-event');c.append(node('span',label),node('strong',number(m.totals.events[k])));events.append(c)}target.append(events,node('p','Events are counts of recorded interactions, not unique content or proof of a completed view, download or share.','nh-empty'));
 if(m.chapterTypes.size){const line=node('div','','nh-engagement-tags');for(const [k,n]of [...m.chapterTypes.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])))line.append(node('span',k.replace(/^./,x=>x.toUpperCase())+' · '+number(n)));target.append(section('Chapter types'),line)}
 if(m.device.size){const line=node('div','','nh-engagement-tags');for(const [k,n]of [...m.device.entries()].sort((a,b)=>b[1]-a[1]))line.append(node('span',k.replace(/^./,x=>x.toUpperCase())+' · '+number(n)));target.append(section('Usage by device'),line)}
 target.append(section('Families'));
 const filters=node('div','','nh-student-filters nh-engagement-filters'),status=node('select'),usage=node('select'),search=node('input');
 const label=(t,el)=>{const l=node('label','','nh-student-filter');l.append(node('span',t),el);return l};
 function options(el,values,def){for(const [v,t]of values){const o=node('option',t);o.value=v;el.append(o)}el.value=def}
 options(status,[['current','Families with active children'],['other','Other families'],['all','All families']],'current');
 options(usage,[['all','All account / usage states'],['no_account','No account'],['no_active','No active account'],['signed_in','Recorded sign-in'],['never','No recorded sign-in (account exists)'],['used','Used in period'],['not_used','No recorded usage']],'all');
 search.type='search';search.placeholder='Search family or child';search.autocomplete='off';
 filters.append(label('Family status',status),label('Account / activity',usage),label('Search',search));target.append(filters);
 const list=node('div','','nh-engagement-list');target.append(list);let limit=40;
 function render(){
  list.replaceChildren();const q=search.value.trim().toLowerCase();
  const rows=m.rows.filter(r=>status.value==='all'||(status.value==='current')===(r.activeChildren>0)).filter(r=>{
   const v=usage.value;return v==='all'||(v==='no_account'&&!r.accounts.length)||(v==='no_active'&&!r.activeAccounts)||(v==='signed_in'&&r.lastLogin>0)||(v==='never'&&r.accounts.length>0&&!r.lastLogin)||(v==='used'&&r.sessions>0)||(v==='not_used'&&!r.sessions)
  }).filter(r=>!q||r.name.toLowerCase().includes(q)||r.children.some(c=>childName(c).toLowerCase().includes(q)||clean(c.preferred_name).toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
  list.append(node('p',number(rows.length)+' families found','nh-student-result-count'));
  if(!rows.length){list.append(node('p','No matching families.','nh-empty'));return}
  for(const r of rows.slice(0,limit)){
   const details=node('details','','nh-curriculum-record'),row=node('summary','','nh-engagement-row'),name=node('div','','nh-engagement-name');
   name.append(node('strong',r.name),node('small',r.activeChildren+' active child'+(r.activeChildren===1?'':'ren'),'nh-attendance-muted'));
   row.append(name,node('span',r.activeAccounts?r.activeAccounts+' active account'+(r.activeAccounts===1?'':'s'):r.accounts.length?'Inactive only':'No account','nh-engagement-state'),node('span',number(r.sessions)+' sessions','nh-engagement-sessions'),node('span',duration(r.activeMs),'nh-engagement-time'),node('span',r.lastActivity?fmt(day(r.lastActivity)):'No activity','nh-engagement-last'),node('span','›','nh-curriculum-chevron'));details.append(row);
   const body=node('div','','nh-curriculum-detail');
   body.append(node('h3','Children'),node('p',r.children.length?r.children.map(c=>childName(c)+(c.is_active?'':' (inactive)')).join(' · '):'No linked children.','nh-empty'));
   body.append(node('h3','NestHome accounts'));
   if(!r.accounts.length)body.append(node('p','No account records.','nh-empty'));
   for(const a of r.accounts){const line=node('div','','nh-engagement-account');line.append(node('strong',[clean(a.first_name),clean(a.last_name)].filter(Boolean).join(' ')||'Parent account'),node('span',(a.is_active?'Active':'Inactive')+' · Last sign-in: '+stamp(ts(a.last_login_at))));body.append(line)}
   body.append(node('h3','Usage in selected period'),node('p',number(r.days.size)+' active date(s) · '+number(r.sessions)+' sessions · '+duration(r.activeMs)+' recorded active time · Last activity: '+stamp(r.lastActivity),'nh-empty'));
   const eventLine=node('div','','nh-engagement-tags');for(const [k,t]of Object.entries(eventNames))if(r.events[k])eventLine.append(node('span',t+' · '+number(r.events[k])));if(eventLine.children.length)body.append(eventLine);
   details.append(body);details.addEventListener('toggle',()=>{if(details.open)track('engagement_family_opened')});list.append(details)
  }
  if(rows.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=40;track('engagement_list_more');render()});list.append(more)}
 }
 for(const [el,k]of [[status,'family_status'],[usage,'account_activity']])el.addEventListener('change',()=>{limit=40;track('engagement_filter_changed',{filter:k+'_'+el.value});render()});
 search.addEventListener('input',()=>{limit=40;render()});search.addEventListener('change',()=>track('engagement_search_used'));render();
}
