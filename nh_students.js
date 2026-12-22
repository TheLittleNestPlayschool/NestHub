/* Read-only branch student directory. No student information is sent to usage tracking. */
export function validStudentList(data){
return Number.isInteger(data?.franchise_id)&&data.franchise_id>0&&Array.isArray(data.students)&&Array.isArray(data.sessions)&&data.students.every(s=>s&&Number.isInteger(s.id))&&data.sessions.every(s=>s&&Number.isInteger(s.id));
}
function dayParts(value){
if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
const [y,m,d]=value.split('-').map(Number);const test=new Date(Date.UTC(y,m-1,d));return test.getUTCFullYear()===y&&test.getUTCMonth()===m-1&&test.getUTCDate()===d?[y,m,d]:null;
}
function todayParts(){
const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const o=Object.fromEntries(p.map(x=>[x.type,x.value]));return [Number(o.year),Number(o.month),Number(o.day)];
}
export function studentAge(dob,today=todayParts()){
const b=dayParts(dob);if(!b)return '—';
let months=(today[0]-b[0])*12+today[1]-b[1]-(today[2]<b[2]?1:0);
if(months<0)return '—';
return Math.floor(months/12)+'y '+months%12+'m';
}
function dateLabel(value){const p=dayParts(value);return p?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(p[0],p[1]-1,p[2]))):'—'}
const t=v=>typeof v==='string'?v.trim():'';
const name=s=>t(s.name)||t(s.preferred_name)||'Student #'+s.id;
const status=s=>s.is_active===true?'Active':s.is_active===false?'Inactive':'Status unknown';
function scheduleFor(s,map){
const id=Number(s.session_enrolled);if(!Number.isInteger(id)||id<=0)return {type:'missing',label:'No schedule assigned'};
const r=map.get(id);if(!r)return {type:'missing',label:'Schedule not found in branch'};
const days=Array.isArray(r.scheduled_days)?r.scheduled_days.filter(x=>typeof x==='string').map(x=>x.slice(0,3)).join(', '):'';
const time=[t(r.start_time_slot),t(r.end_time_slot)].filter(Boolean).join('–');
return {type:r.is_active===true?'active':'inactive',label:[days,time].filter(Boolean).join(' · ')||t(r.name)||'Schedule #'+id,status:r.is_active===true?'':'Inactive schedule',id};
}
export function validStudentDetail(data,id){
return data?.student?.id===id&&Array.isArray(data?.attendance?.records)&&data.learning&&typeof data.learning==='object'&&data.media&&typeof data.media==='object'&&data.tuition&&typeof data.tuition==='object';
}
const numberLabel=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('en-PH',{maximumFractionDigits:2}).format(v):'—';
const peso=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:2}).format(v):'—';
const contact=v=>{const a=t(v);return !a||/^(none|n\/a|null|not provided|0+|none@gmail\.com)$/i.test(a)?'—':a};
function detailSchedule(s){
if(!s)return 'No valid schedule assigned';
const days=Array.isArray(s.scheduled_days)?s.scheduled_days.filter(x=>typeof x==='string').join(', '):'';
const time=[t(s.start_time_slot),t(s.end_time_slot)].filter(Boolean).join('–');
return [days,time].filter(Boolean).join(' · ')||t(s.name)||'—';
}
export function renderStudentDirectory(target,state,data,track=()=>{},loadDetail=null){
if(!target)return;
target.replaceChildren();
const node=(tag,content='',cls='')=>{const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading students…':'Students unavailable. Reopen Students to retry.','nh-empty'));return}
const sessions=new Map(data.sessions.map(s=>[s.id,s]));
const all=data.students.map(s=>({s,schedule:scheduleFor(s,sessions)})).sort((a,b)=>name(a.s).localeCompare(name(b.s),'en',{sensitivity:'base'}));
const active=all.filter(x=>x.s.is_active===true).length;
const inactive=all.filter(x=>x.s.is_active===false).length;
const warnings=all.filter(x=>x.s.is_active===true&&x.schedule.type!=='active').length;
const summary=node('p',active+' active · '+inactive+' inactive'+(all.length>active+inactive?' · '+(all.length-active-inactive)+' unknown':''),'nh-student-summary');
target.append(summary);
if(warnings)target.append(node('p',warnings+' active student'+(warnings===1?' has':'s have')+' a missing or inactive schedule. Contact Head Office to review.','nh-student-warning'));
const filters=node('div','','nh-student-filters');
const labeled=(label,control)=>{const wrapper=node('label','','nh-student-filter');wrapper.append(node('span',label),control);filters.append(wrapper)};
const search=node('input');search.type='search';search.placeholder='Search students';search.autocomplete='off';search.setAttribute('aria-label','Search students');labeled('Search',search);
function select(options){const e=node('select');for(const [key,label]of options){const opt=node('option',label);opt.value=key;e.append(opt)}return e}
const stateFilter=select([['active','Active'],['inactive','Inactive'],['all','All students']]);labeled('Status',stateFilter);
const scheduleOptions=[['all','All schedules'],['missing','Missing schedule'],['inactive','Inactive schedule'],...Array.from(sessions.values()).sort((a,b)=>t(a.start_time_slot).localeCompare(t(b.start_time_slot))||t(a.name).localeCompare(t(b.name))).map(s=>['id_'+s.id,[t(s.name),t(s.start_time_slot)].filter(Boolean).join(' · ')+(s.is_active===true?'':' (inactive)')])];
const scheduleFilter=select(scheduleOptions);labeled('Schedule',scheduleFilter);target.append(filters);
const count=node('p','','nh-student-result-count');count.setAttribute('aria-live','polite');target.append(count);
const profile=node('section','','nh-student-profile');profile.hidden=true;target.append(profile);
const table=node('div','','nh-students-list');target.append(table);
let limit=30,profileVersion=0,profileController=null;
function clearProfile(){
profileVersion++;profileController?.abort();profileController=null;profile.hidden=true;profile.replaceChildren();
}
function fieldList(container,items){
const fields=node('dl','','nh-student-profile-fields');
for(const [label,val] of items){const group=node('div');group.append(node('dt',label),node('dd',String(val??'—')));fields.append(group)}
container.append(fields);
}
function registration(container,s,schedule){
fieldList(container,[['Preferred name',t(s.preferred_name)||'—'],['Age',studentAge(s.date_of_birth)],['Date of birth',dateLabel(s.date_of_birth)],['Status',status(s)],['Enrollment schedule',schedule],['Enrolled date',dateLabel(s.enrolled_date)],['Start date',dateLabel(s.start_date)],['Gender',t(s.gender)||'—'],['Primary language',t(s.primary_language)||'—'],['Nationality',t(s.nationality)||'—']]);
}
function renderDetail(container,d){
container.replaceChildren();
const tabs=node('div','','nh-tabs');const sections=[['overview','Overview'],['family','Family'],['attendance','Attendance'],['learning','Learning & media'],['tuition','Tuition']];
tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Student profile sections');container.append(tabs);
const body=node('div');container.append(body);
let selected='overview';
const buttons=[];
const show=key=>{
selected=key;
for(const [k,b] of buttons){b.classList.toggle('active',k===key);b.setAttribute('aria-pressed',String(k===key))}
body.replaceChildren();
if(key==='overview'){
registration(body,d.student,detailSchedule(d.session)+(d.session&&d.session.is_active!==true?' · Inactive schedule':''));
}else if(key==='family'){
if(!d.parent){body.append(node('p','No linked family record available for this branch.','nh-empty'));return}
const p=d.parent;
fieldList(body,[['Parent / guardian',contact(p.full_name)],['Phone',contact(p.phone)],['Email',contact(p.email)],['Second parent',contact(p.second_parent_full_name)],['Second phone',contact(p.second_parent_phone_number)],['Second email',contact(p.second_parent_email_address)]]);
}else if(key==='attendance'){
const rows=d.attendance.records.slice().sort((a,b)=>String(b.attendance_date||'').localeCompare(String(a.attendance_date||'')));
body.append(node('p',dateLabel(d.attendance.month_start)+' – '+dateLabel(d.attendance.report_date)));
if(!rows.length){body.append(node('p','No attendance records for this period.','nh-empty'));return}
body.append(node('p',rows.length+' recorded entries'));
for(const r of rows){const row=node('div','','nh-item'),left=node('div'),right=node('div');left.append(node('strong',dateLabel(r.attendance_date)),node('small',t(r.attendance_status)||'Status not recorded'));right.append(node('strong',numberLabel(r.hours_applied)+' hours'),node('small',r.development_applied===true?'Development applied':r.development_applied===false?'Development not applied':'Development status unavailable'));row.append(left,right);body.append(row)}
}else if(key==='learning'){
fieldList(body,[['Recorded learning hours',numberLabel(d.learning.total_hours)],['Achievements',numberLabel(d.learning.badge_count)],['Special moments',numberLabel(d.learning.moment_count)],['Recorded media',numberLabel(d.media.total_media)],['Sharable media',numberLabel(d.media.sharable_media)]]);
}else if(key==='tuition'){
fieldList(body,[['Monthly tuition',peso(d.tuition.monthly_tuition_fee)],['Recorded student balance',peso(d.tuition.student_balance)],['Next bill date (recorded)',dateLabel(d.tuition.next_bill_date)],['Billing cycle start',dateLabel(d.tuition.billing_cycle_start)]]);
}
};
for(const [key,label]of sections){const b=node('button',label,'nh-tab');b.type='button';b.addEventListener('click',()=>{if(selected!==key){track('student_profile_tab',{tab:key});show(key)}});buttons.push([key,b]);tabs.append(b)}
show('overview');
}
async function showProfile(x){
clearProfile();const version=profileVersion;profile.hidden=false;
const top=node('div','','nh-student-profile-top');const title=node('h3',name(x.s));title.tabIndex=-1;const close=node('button','Close','nh-student-action');close.type='button';close.addEventListener('click',clearProfile);top.append(title,close);profile.append(top);
const content=node('div');profile.append(content);
registration(content,x.s,x.schedule.label+(x.schedule.status?' · '+x.schedule.status:''));
track('student_profile_opened');title.focus({preventScroll:true});profile.scrollIntoView({block:'nearest',behavior:'smooth'});
if(!loadDetail)return;
const loading=node('p','Loading student details…','nh-empty');content.append(loading);
const controller=new AbortController();profileController=controller;
const current=()=>version===profileVersion&&!controller.signal.aborted&&profile.isConnected!==false;
try{
const d=await loadDetail(x.s.id,controller.signal);
if(!current())return;
title.textContent=name(d.student);renderDetail(content,d);
}catch(error){if(current()){loading.textContent='Additional student details unavailable. Close and reopen to retry.';}}
}
function render(){
table.replaceChildren();clearProfile();
const q=search.value.trim().toLowerCase();
const filtered=all.filter(x=>{
if(stateFilter.value==='active'&&x.s.is_active!==true||stateFilter.value==='inactive'&&x.s.is_active!==false)return false;
if(q&&!(name(x.s)+' '+t(x.s.preferred_name)).toLowerCase().includes(q))return false;
const f=scheduleFilter.value;if(f==='missing'&&x.schedule.type!=='missing'||f==='inactive'&&x.schedule.type!=='inactive'||f.startsWith('id_')&&x.schedule.id!==Number(f.slice(3)))return false;
return true;
});
count.textContent=filtered.length+' student'+(filtered.length===1?'':'s')+' found';
if(!filtered.length){table.append(node('p','No students match these filters.','nh-empty'));return}
const header=node('div','','nh-student-head');for(const l of ['Student','Age','Schedule','Enrolled','Status',''])header.append(node('span',l));table.append(header);
for(const x of filtered.slice(0,limit)){
const row=node('div','','nh-student-row');
const student=node('div','','nh-student-name');student.append(node('strong',name(x.s)));const preferred=t(x.s.preferred_name);if(preferred&&preferred.toLowerCase()!==name(x.s).toLowerCase())student.append(node('small',preferred));
const age=node('span',studentAge(x.s.date_of_birth),'nh-student-age');const schedule=node('div','','nh-student-schedule');schedule.append(node('span',x.schedule.label));if(x.schedule.status)schedule.append(node('small',x.schedule.status));if(x.schedule.type!=='active'&&x.s.is_active===true)schedule.classList.add('nh-student-invalid');
const enrolled=node('span',dateLabel(x.s.enrolled_date),'nh-student-date');const state=node('span',status(x.s),'nh-student-state '+(x.s.is_active===true?'active':'inactive'));
const open=node('button','View','nh-student-action');open.type='button';open.setAttribute('aria-label','View '+name(x.s));open.addEventListener('click',()=>showProfile(x));row.append(student,age,schedule,enrolled,state,open);table.append(row);
}
if(filtered.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=30;track('student_list_more');render()});table.append(more)}
}
search.addEventListener('input',()=>{limit=30;render()});search.addEventListener('change',()=>track('student_search_used'));
stateFilter.addEventListener('change',()=>{limit=30;track('student_filter_changed',{filter:'status_'+stateFilter.value});render()});
scheduleFilter.addEventListener('change',()=>{limit=30;track('student_filter_changed',{filter:scheduleFilter.value.startsWith('id_')?'specific_schedule':scheduleFilter.value});render()});
render();
}
