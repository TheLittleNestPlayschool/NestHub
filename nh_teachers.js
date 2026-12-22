/* Compact branch teacher directory. No salary, tax or raw usage events. */
export function validTeacherList(d){
return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&Array.isArray(d.teachers)&&d.teachers.every(x=>x&&Number.isInteger(x.id));
}
const clean=v=>typeof v==='string'?v.trim():'';
const teacherName=t=>[clean(t.first_name),clean(t.last_name)].filter(Boolean).join(' ')||'Teacher #'+t.id;
const status=t=>t.is_active===true?'Active':t.is_active===false?'Inactive':'Unknown';
function dateLabel(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v==='1111-11-11'||v==='0000-00-00')return '—';
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d):'—';
}
function activityLabel(v){
 if(v==null||v===''||v===0)return '—';
 const numeric=typeof v==='number'||/^\d+$/.test(String(v)),n=Number(v);if(numeric&&n<=0)return '—';
 const d=numeric?new Date(n<100000000000?n*1000:n):new Date(v);
 return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'Asia/Manila'}).format(d):'—';
}
export function usageDuration(t){
 if(!(t.usage_sessions>0)||typeof t.active_duration_ms!=='number'||!Number.isFinite(t.active_duration_ms)||t.active_duration_ms<0)return '—';
 const m=Math.floor(t.active_duration_ms/60000);return m<60?m+'m':Math.floor(m/60)+'h '+m%60+'m';
}
const contact=v=>{const a=clean(v);return !a||/^(none|n\/a|null|not provided|0+|none@gmail\.com)$/i.test(a)?'—':a};
const countLabel=t=>Number.isInteger(t.usage_sessions)&&t.usage_sessions>=0?String(t.usage_sessions):'—';
export function validTeacherDetail(d,id){
return d?.teacher_id===id&&['attendance_records','media_records','sharable_media_records','special_moments','classroom_experiences'].every(k=>Number.isInteger(d[k])&&d[k]>=0);
}
export function renderTeacherDirectory(target,state,data,track=()=>{},loadDetail=null){
if(!target)return;target.replaceChildren();
const node=(tag,content='',cls='')=>{const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading teachers…':'Teacher directory unavailable. Reopen Teachers to retry.','nh-empty'));return}
const all=data.teachers.slice().sort((a,b)=>teacherName(a).localeCompare(teacherName(b),'en',{sensitivity:'base'}));
const active=all.filter(t=>t.is_active===true).length,inactive=all.filter(t=>t.is_active===false).length,used=all.filter(t=>t.is_active===true&&t.usage_sessions>0).length;
const period=dateLabel(data.month_start);
target.append(node('p',active+' active · '+inactive+' inactive'+(all.length>active+inactive?' · '+(all.length-active-inactive)+' unknown':'')+' · '+used+' active with usage records since '+period,'nh-student-summary'));
if(all.length&&all.every(t=>t.usage_sessions===0))target.append(node('p','No matching usage records for this month. This may reflect incomplete tracking, not absence or non-use.','nh-student-warning'));
const filters=node('div','','nh-student-filters');target.append(filters);
function labeled(label,control){const w=node('label','','nh-student-filter');w.append(node('span',label),control);filters.append(w)}
function select(opts){const e=node('select');for(const [v,l]of opts){const o=node('option',l);o.value=v;e.append(o)}return e}
const search=node('input');search.type='search';search.placeholder='Search teachers';search.autocomplete='off';search.setAttribute('aria-label','Search teachers');labeled('Search',search);
const statusFilter=select([['active','Active'],['inactive','Inactive'],['all','All teachers']]);labeled('Status',statusFilter);
const usageFilter=select([['all','All usage'],['recorded','Usage recorded'],['none','No usage records']]);labeled('NestGuide usage',usageFilter);
const count=node('p','','nh-student-result-count');count.setAttribute('aria-live','polite');target.append(count);
const profile=node('section','','nh-student-profile');profile.hidden=true;target.append(profile);
const list=node('div','','nh-students-list');target.append(list);
let limit=30,profileVersion=0,profileController=null;
function close(){profileVersion++;profileController?.abort();profileController=null;profile.hidden=true;profile.replaceChildren()}
async function show(t){
close();const version=profileVersion;profile.hidden=false;const top=node('div','','nh-student-profile-top'),title=node('h3',teacherName(t)),button=node('button','Close','nh-student-action');title.tabIndex=-1;button.type='button';button.addEventListener('click',close);top.append(title,button);profile.append(top);
const dl=node('dl','','nh-student-profile-fields');
for(const [label,value] of [['Status',status(t)],['Email',contact(t.email)],['Phone',contact(t.phone)],['Start date',dateLabel(t.start_date)],['Recorded last work date',dateLabel(t.last_day_of_work)],['Experience state',clean(t.teacher_experience_state)||'—'],['Usage sessions this month',countLabel(t)],['Active app time',usageDuration(t)],['Last recorded activity',activityLabel(t.last_activity)]]){const w=node('div');w.append(node('dt',label),node('dd',value));dl.append(w)}
profile.append(dl);track('teacher_profile_opened');title.focus({preventScroll:true});profile.scrollIntoView({block:'nearest',behavior:'smooth'});
if(!loadDetail)return;
const details=node('section');details.append(node('h4','Classroom contributions','nh-family-children-title'));const loading=node('p','Loading classroom contributions…','nh-empty');details.append(loading);profile.append(details);
const controller=new AbortController();profileController=controller;
const current=()=>version===profileVersion&&!controller.signal.aborted&&profile.isConnected!==false;
try{
const d=await loadDetail(t.id,controller.signal);if(!current())return;
loading.textContent=dateLabel(d.month_start)+' – '+dateLabel(d.report_date);
const contributions=node('dl','','nh-student-profile-fields');const fmt=n=>new Intl.NumberFormat('en-PH').format(n);
for(const [label,value]of [['Student attendance records',d.attendance_records],...(['present_records','absent_records','other_status_records'].every(k=>Number.isInteger(d[k])&&d[k]>=0)?[['Present entries',d.present_records],['Absent entries',d.absent_records],...(d.other_status_records?[['Other attendance statuses',d.other_status_records]]:[])]:[]),['Media records',d.media_records],['Sharable media records',d.sharable_media_records],['Special moments',d.special_moments],['Classroom experiences',d.classroom_experiences]]){
const group=node('div');group.append(node('dt',label),node('dd',fmt(value)));contributions.append(group)}
details.append(contributions);details.append(node('p','Counts reflect records linked to this teacher. Media records may include the same upload linked to multiple students.','nh-empty'));
}catch(error){if(current())loading.textContent='Classroom contribution data unavailable. Close and reopen to retry.';}
}
function render(){
close();list.replaceChildren();const q=search.value.trim().toLowerCase();
const filtered=all.filter(t=>{
if(statusFilter.value==='active'&&t.is_active!==true||statusFilter.value==='inactive'&&t.is_active!==false)return false;
if(usageFilter.value==='recorded'&&!(t.usage_sessions>0)||usageFilter.value==='none'&&t.usage_sessions!==0)return false;
return !q||teacherName(t).toLowerCase().includes(q);
});
count.textContent=filtered.length+' teacher'+(filtered.length===1?'':'s')+' found';if(!filtered.length){list.append(node('p','No teachers match these filters.','nh-empty'));return}
const head=node('div','','nh-student-head nh-teacher-head');for(const label of ['Teacher','Start date','App sessions','Active time','Last activity','Status',''])head.append(node('span',label));list.append(head);
for(const t of filtered.slice(0,limit)){
const row=node('div','','nh-student-row nh-teacher-row'),name=node('div','','nh-student-name nh-teacher-name');name.append(node('strong',teacherName(t)));
const date=node('span',dateLabel(t.start_date),'nh-teacher-start'),sessions=node('span',countLabel(t),'nh-teacher-sessions'),duration=node('span',usageDuration(t),'nh-teacher-duration'),last=node('span',activityLabel(t.last_activity),'nh-teacher-last'),badge=node('span',status(t),'nh-student-state nh-teacher-status '+(t.is_active===true?'active':'inactive'));
const view=node('button','View','nh-student-action');view.type='button';view.setAttribute('aria-label','View '+teacherName(t));view.addEventListener('click',()=>show(t));row.append(name,date,sessions,duration,last,badge,view);list.append(row);
}
if(filtered.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=30;track('teacher_list_more');render()});list.append(more)}
}
search.addEventListener('input',()=>{limit=30;render()});search.addEventListener('change',()=>track('teacher_search_used'));
statusFilter.addEventListener('change',()=>{limit=30;track('teacher_filter_changed',{filter:'status_'+statusFilter.value});render()});usageFilter.addEventListener('change',()=>{limit=30;track('teacher_filter_changed',{filter:'usage_'+usageFilter.value});render()});
render();
}
