/* NestHub presentation shell. No Xano requests; the existing app owns authenticated workflows. */
const paths={overview:'M3 10L12 3l9 7v10H5V10 M9 20v-7h6v7',school:'M3 21V10l9-7 9 7v11 M8 21v-6h8v6 M8 10h1 M15 10h1',learning:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3Z M12 6v15',parents:'M12 20S2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-10 12-10 12Z',growth:'M3 20h18 M4 15l6-6 4 4 7-8 M15 5h6v6',inbox:'M3 4h18v13H8l-5 4Z M7 9h10 M7 13h6',collections:'M3 6h18v14H3Z M3 6l14-3v3 M15 11h6v5h-6Z',franchise:'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2 2 M16.4 16.4l2 2 M5.6 18.4l2-2 M16.4 7.6l2-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',more:'M4 6h16 M4 12h16 M4 18h16',bell:'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4Z M10 20h4',task:'M5 4h14v17H5Z M9 4V2h6v2 M9 12l2 2 5-5',calendar:'M3 6h18v15H3Z M7 3v6 M17 3v6 M3 10h18',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a8 8 0 0 1 16 0v2',camera:'M3 7h5l2-3h4l2 3h5v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',award:'M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12 M8 14l-2 7 6-3 6 3-2-7'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[k]||paths.task)+'"/></svg>';
const nav=[['dashboard','Overview','overview'],['school','My Playschool','school'],['learning','Learning','learning'],['parents','Parent Experience','parents'],['growth','Sales & Marketing','growth'],['messages','Communications','inbox'],['collections','Tuition & Collections','collections'],['franchise','My Franchise','franchise']];
const tabs={school:['Students','Families','Teachers','Sessions','Attendance'],learning:['Curriculum','Classroom experiences','Development'],parents:['Media coverage','Special moments','NestHome engagement','Parent feedback'],growth:['Overview','Pipeline','Trials & visits','Service'],collections:['Overview','Payments','Billing'],franchise:['Branch information','Accounts','Documents','Support','Account']};
const explanation={
'Students':'Student enrollment, student profiles and attendance history will appear here.',
'Families':'Family records and linked NestHome accounts will appear here.',
'Teachers':'Teacher directory and classroom activity will appear here.',
'Attendance':'Recorded attendance and missing submissions will appear here.',
'Curriculum':'Curriculum delivery and session learning objectives will appear here.',
'Classroom experiences':'Additional activities and teacher observations will appear here.',
'Development':'Learning hours and developmental milestones will appear here.',
'Media coverage':'Student media coverage and teacher contributions will appear here.',
'Special moments':'Individual child observations will appear here.',
'NestHome engagement':'Family account adoption and engagement will appear here.',
'Pipeline':'Ads Journey stages and inquiry history will appear here.',
'Service':'Sales and service oversight will appear here.',
'Payments':'Recorded tuition collections, payment methods and receipts will appear here.',
'Billing':'Student balances and upcoming billing dates will appear here.',
'Branch information':'Branch profile reporting will appear here.',
'Accounts':'Authorized franchise accounts will appear here.',
'Documents':'Franchise resources and documents will appear here.'
};
const el=id=>document.getElementById(id);
const item=(key,title,desc,action,p,k='',f='')=>'<div class="nh-item"><span class="nh-icon">'+icon(key)+'</span><div><strong>'+title+'</strong><small>'+desc+'</small></div><button type="button" class="nh-shell-link" data-nh-page="'+p+'" data-nh-kind="'+k+'" data-nh-folder="'+f+'">'+action+' →</button></div>';
const card=(title,html,link='')=>'<section class="nh-shell-card"><div class="nh-card-heading"><h2>'+title+'</h2>'+link+'</div>'+html+'</section>';
const go=(p,t='')=>'data-nh-page="'+p+'" data-nh-tab="'+t+'"';
const metric=(title,key,p,t,id)=>'<button type="button" class="nh-summary-card" '+go(p,t)+'><span class="nh-icon">'+icon(key)+'</span><small>'+title+'</small><strong id="nhMetric-'+id+'">—</strong><small id="nhMetricNote-'+id+'">Loading…</small></button>';
const heading=(title,desc='')=>'<div class="nh-work-title"><div><h1>'+title+'</h1><p>'+desc+'</p></div></div>';
const calendarItems=()=>item('calendar','View calendar','Session availability, trials and makeups','Open','calendar')+item('task','Calendar update','Report a schedule change','Open','roster','update')+item('task','Weekly roster','Submit your class listing','Open','roster','roster');
const requests=()=>item('inbox','Free trials & visits','Scheduled appointments and feedback','Open','messages','','trials')+item('task','Action required','Requests from Head Office','Open','messages','','actions');
const btn=(p,label,k,active,extra='')=>'<button type="button" class="nh-nav-btn '+(active?'active':'')+'" '+go(p)+' '+extra+' title="'+label+'" aria-label="'+label+'" '+(active?'aria-current="page"':'')+'>'+icon(k)+'<span>'+label+'</span></button>';
export function createNestHubShell({openPage,signOut,track=()=>{}}){
let active='dashboard',selected='',person='',branch='';
const root=el('homeView'),dash=el('dashboardPage'),placeholder=el('nhWorkspace');
el('nhSidebar').innerHTML='<div class="nh-brand"><img src="https://thelittlenestplayschool.github.io/TheLittleNest/mainlogo1.png" alt="The Little Nest Playschool"><span>NestHub<small>Franchise management</small></span></div><div class="nh-branch"><span class="nh-avatar" id="nhBranchInitials">LN</span><div><strong id="nhBranch">My playschool</strong><small id="nhOwner"></small></div></div><nav id="nhDesktopNav" aria-label="Main navigation"></nav><div class="nh-sidebar-exit"><button type="button" data-nh-signout>Sign out</button></div>';
el('nhHeader').innerHTML='<div class="nh-mobile-brand">NestHub<small id="nhMobileBranch">My playschool</small></div><div id="nhBreadcrumb">NestHub / Overview</div><div class="nh-header-actions"><button type="button" class="nh-shell-action" data-nh-page="messages" data-nh-folder="actions" aria-label="Action requests">'+icon('bell')+'</button><button type="button" class="nh-avatar" id="nhAccountInitials" '+go('franchise','Account')+' aria-label="Account">LN</button></div>';
dash.innerHTML='<div class="nh-work-title"><div><h1 id="nhGreeting">Welcome to NestHub</h1><p>Your playschool at a glance.</p></div><span class="nh-date" id="nhDate"></span></div><div class="nh-shell-grid">'+card('Needs your attention','<div id="nhDashboardRequests" role="status" class="nh-empty">Loading requests…</div>','<button class="nh-shell-link" type="button" data-nh-page="messages" data-nh-folder="actions">View requests →</button>')+card('Calendar & rosters',calendarItems())+'</div><div class="nh-summary-grid">'+metric('Active students','user','school','Students','students')+metric('Weekly occupancy','school','school','Sessions','occupancy')+metric('New inquiries','growth','growth','Pipeline','inquiries')+metric('New enrollments','award','growth','Overview','enrollments')+'</div><div class="nh-shell-grid">'+card('Learning & parent experience','<p>Learning delivery, media coverage and achievements will be connected to NestGuide and NestHome.</p>'+item('parents','Parent experience','View upcoming reporting sections','Open','parents'))+card('Tuition collections','<p>View recorded receipts, payment methods and billing details.</p>'+item('collections','Collections','View receipts and billing','Open','collections'))+'</div>'+card('Communications',requests()+item('inbox','Messages','Talk with Head Office and your team','Open','messages','','conversations'));
function initial(s,fallback){return (s||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(v=>v[0]).join('').toUpperCase()||fallback}
function context(data={}){
const user=data.user||data.franchise_user||{};
const f=Array.isArray(data.franchise)?data.franchise[0]:(data.franchise||data.branch||{});
person=String(user.name||user.full_name||user.preferred_name||user.first_name||'');
branch=String(f?.branch_name||f?.name||user.branch_name||user.franchise_name||'');
el('nhBranch').textContent=branch||'My playschool';el('nhMobileBranch').textContent=branch||'My playschool';el('nhOwner').textContent=person;el('nhBranchInitials').textContent=initial(branch,'LN');el('nhAccountInitials').textContent=initial(person,'LN');el('nhGreeting').textContent=person?'Welcome, '+person.split(' ')[0]+'.':'Welcome to NestHub';
}
function dashboardMetrics(state,data={}){
const keys=['students','occupancy','inquiries','enrollments'];
const set=(id,value,note)=>{el('nhMetric-'+id).textContent=value;el('nhMetricNote-'+id).textContent=note};
if(state!=='ready'){
const note=state==='loading'?'Loading…':state==='error'?'Unavailable · reopen Home to retry':'—';
for(const key of keys)set(key,'—',note);
return;
}
const number=new Intl.NumberFormat('en-PH');
const fmt=n=>number.format(n);
const month=new Intl.DateTimeFormat('en-PH',{month:'short',year:'numeric',timeZone:'Asia/Manila'}).format(new Date(data.month_start+'T00:00:00+08:00'));
set('students',fmt(data.active_students),'Active enrollment');
set('occupancy','—','Loading class schedules…');
set('inquiries',fmt(data.new_inquiries),month);
set('enrollments',fmt(data.new_enrollments),month+' · '+fmt(data.ad_enrollments)+' in Ads Journey');
}
function dashboardRequests(state,rows=[]){
const target=el('nhDashboardRequests');target.replaceChildren();target.className='nh-empty';
if(state!=='ready'){target.textContent=state==='loading'?'Loading requests…':state==='error'?'Requests unavailable. Open the inbox to retry.':'Open the inbox to view requests.';return}
const activeRows=rows.filter(r=>['scheduled','awaiting_feedback'].includes(String(r.status||'').toLowerCase()));
if(!activeRows.length){target.textContent='No outstanding requests.';return}
target.textContent=activeRows.length+' active request'+(activeRows.length===1?'':'s');
for(const r of activeRows.slice(0,4)){
const div=document.createElement('div');div.className='nh-item';
const holder=document.createElement('span');holder.className='nh-icon';holder.innerHTML=icon('task');
const content=document.createElement('div'),title=document.createElement('strong'),small=document.createElement('small');title.textContent=String(r.title||'Request');const n=Number(r.scheduled_at||r.due_at||0);small.textContent=(String(r.status)==='awaiting_feedback'?'Feedback needed':'Scheduled')+(n>0?' · '+new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(n)):'');content.append(title,small);
const b=document.createElement('button');b.type='button';b.className='nh-shell-link';b.textContent='Open →';b.dataset.nhPage='messages';b.dataset.nhFolder='actions';div.append(holder,content,b);target.append(div);
}
}

function sessionOverview(state,rows=[]){
const target=el('nhSessionOverview');if(!target)return;target.replaceChildren();
const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading classes…':'Classes unavailable. Reopen Sessions to retry.','nh-empty'));return}
const model=buildDisplayedClasses(rows);
const fmt=new Intl.NumberFormat('en-PH',{maximumFractionDigits:1});
const stats=node('div','','nh-attendance-summary nh-session-stats');
for(const [label,value]of [['Displayed classes',String(model.groups.length)],['Active classes',String(model.active.length)],['Assigned students',String(model.mapped)],['Weekly occupancy',model.rate===null?'—':fmt.format(model.rate)+'%']]){const box=node('div');box.append(node('small',label),node('strong',value));stats.append(box)}target.append(stats);
if(model.unmapped>0)target.append(node('p',model.unmapped+' enrolled student(s) are on an inactive displayed class or cannot be mapped to an active displayed class.','nh-student-warning'));
if(model.rate===null&&model.active.length)target.append(node('p','Weekly occupancy unavailable: check class days, capacity or overlapping displayed schedules.','nh-empty'));
const list=node('div','','nh-displayed-classes');target.append(list);
if(!model.groups.length){list.append(node('p','No displayed classes configured.','nh-empty'));return}
const ordered=model.groups.slice().sort((a,b)=>weekdays.indexOf(a.days[0])-weekdays.indexOf(b.days[0])||a.session.start_time_slot.localeCompare(b.session.start_time_slot)||a.session.id-b.session.id);
for(const g of ordered){
 const r=g.session,details=node('details','','nh-displayed-class'),summary=node('summary','','nh-displayed-class-row'),title=node('div','','nh-displayed-class-title');
 title.append(node('strong',g.days.map(d=>d.slice(0,3)).join(', ')+' · '+r.start_time_slot+'–'+r.end_time_slot),node('small',r.name||'Class #'+r.id));
 if(!r.is_active)title.append(node('small','Inactive','nh-attendance-muted'));
 const total=node('div','','nh-displayed-class-total');total.append(node('strong',g.enrolled+' enrolled'),node('small',g.full+' full · '+g.partial+' partial'+(g.unknownDays?' · '+g.unknownDays+' unknown days':'')));
 const daily=node('div','','nh-displayed-class-days');
 for(const day of g.days){const n=g.dayCounts[day]||0,max=r.max_students,valid=Number.isInteger(max)&&max>0;const box=node('div','','nh-displayed-day'+(valid&&n>max?' over':''));box.append(node('small',day.slice(0,3)),node('strong',n+' / '+(valid?max:'—')));daily.append(box)}
 summary.append(title,total,daily,node('span','›','nh-curriculum-chevron'));details.append(summary);
 const body=node('div','','nh-curriculum-detail');body.append(node('h3','Enrollment patterns'));
 if(!g.patterns.length)body.append(node('p','No active students enrolled.','nh-empty'));
 for(const pattern of g.patterns.slice().sort((a,b)=>b.days.length-a.days.length)){const line=node('div','','nh-enrollment-pattern');line.append(node('span',pattern.days.map(d=>d.slice(0,3)).join(', ')||'Days unknown'),node('span',pattern.count+' student'+(pattern.count===1?'':'s')+(!pattern.session.is_active?' · inactive enrollment option':'')));body.append(line)}
 details.append(body);details.addEventListener('toggle',()=>{if(details.open)track('physical_class_opened')});list.append(details);
}
if(model.unmatched.length){const box=node('details','','nh-curriculum-record');box.append(node('summary','Unmapped enrollment options ('+model.unmatched.length+')'));for(const item of model.unmatched){const r=item.session;box.append(node('p',(r.name||'Schedule #'+r.id)+' · '+r.start_time_slot+'–'+r.end_time_slot+' · '+r.enrolled_students+' enrolled · '+item.reason))}box.addEventListener('toggle',()=>{if(box.open)track('unmapped_schedules_opened')});list.append(box)}
}
function dashboardOccupancy(state,rows=[],expectedStudents=null){
const value=el('nhMetric-occupancy'),note=el('nhMetricNote-occupancy'),studentNote=el('nhMetricNote-students');
if(state!=='ready'){value.textContent='—';note.textContent=state==='loading'?'Loading class schedules…':'Class occupancy unavailable';return}
const m=buildDisplayedClasses(rows);
value.textContent=m.rate===null?'—':new Intl.NumberFormat('en-PH',{maximumFractionDigits:1}).format(m.rate)+'%';
note.textContent=m.rate===null?'Check displayed class configuration':m.booked+' / '+m.capacity+' scheduled places per week';
if(Number.isInteger(expectedStudents)){
 const outside=expectedStudents-m.mapped;
 studentNote.textContent=outside>0?outside+' not mapped to active classes':outside<0?'Enrollment counts need review':'Active enrollment';
 if(m.rate!==null&&outside!==0)note.textContent+=' · mapped only';
}
}
function renderWorkspace(page,t){
if(page==='more'){
placeholder.innerHTML=heading('More')+'<div class="nh-menu-grid">'+nav.filter(n=>['learning','parents','collections','franchise'].includes(n[0])).map(n=>'<button class="nh-summary-card" type="button" '+go(n[0])+'><span class="nh-icon">'+icon(n[2])+'</span><strong>'+n[1]+'</strong></button>').join('')+'</div><div class="nh-shell-card" style="margin-top:16px"><button class="nh-cta" type="button" data-nh-signout>Sign out</button></div>';return;}
const title=nav.find(n=>n[0]===page)?.[1]||'NestHub';
const ts=tabs[page]||[];selected=ts.includes(t)?t:ts[0]||'';
const tabHtml=ts.map(v=>'<button type="button" class="nh-tab '+(v===selected?'active':'')+'" '+go(page,v)+' aria-pressed="'+(v===selected)+'">'+v+'</button>').join('');
let content;
if(page==='school'&&selected==='Students')content=card('Student directory','<div id="nhStudentDirectory" aria-live="polite">Loading students…</div>');
else if(page==='school'&&selected==='Families')content=card('Family directory','<div id="nhFamilyDirectory" aria-live="polite">Loading families…</div>');
else if(page==='school'&&selected==='Teachers')content=card('Teacher directory','<div id="nhTeacherDirectory" aria-live="polite">Loading teachers…</div>');
else if(page==='school'&&selected==='Attendance')content=card('Class attendance','<div id="nhAttendanceOverview" aria-live="polite">Loading attendance…</div>');
else if(page==='school'&&selected==='Sessions')content=card('Calendar and rosters',calendarItems())+card('Class enrollment','<p>Daily enrollment includes full- and part-week plans. Schedules are managed by Head Office.</p><div id="nhSessionOverview" aria-live="polite">Loading schedules…</div>');
else if(page==='parents'&&selected==='Parent feedback')content=card('Parent feedback','<div id="nhParentFeedback" aria-live="polite">Loading parent feedback…</div>');
else if(page==='parents'&&selected==='NestHome engagement')content=card('NestHome engagement','<div id="nhParentEngagement" aria-live="polite">Loading parent engagement…</div>');
else if(page==='parents'&&selected==='Special moments')content=card('Special moments','<div id="nhMomentsOverview" aria-live="polite">Loading special moments…</div>');
else if(page==='parents'&&selected==='Media coverage')content=card('Photos & videos','<div id="nhMediaOverview" aria-live="polite">Loading media…</div>');
else if(page==='learning'&&selected==='Development')content=card('Development & achievements','<div id="nhDevelopmentOverview" aria-live="polite">Loading development…</div>');
else if(page==='learning'&&selected==='Classroom experiences')content=card('Classroom experiences','<div id="nhClassroomExperiences" aria-live="polite">Loading classroom experiences…</div>');
else if(page==='learning'&&selected==='Curriculum')content=card('Curriculum delivery','<div id="nhCurriculumOverview" aria-live="polite">Loading curriculum…</div>');
else if(page==='growth'&&selected==='Overview')content=card('Sales overview','<div id="nhSalesOverview" aria-live="polite">Loading sales overview…</div>');
else if(page==='growth'&&selected==='Pipeline')content=card('Sales pipeline','<div id="nhSalesPipeline" aria-live="polite">Loading pipeline…</div>');
else if(page==='growth'&&selected==='Trials & visits')content=card('Trials & visits','<div id="nhTrialList" aria-live="polite">Loading appointments…</div>');
else if(page==='growth'&&selected==='Service')content=card('Service communications','<div id="nhServiceOverview" aria-live="polite">Loading service overview…</div>');
else if(page==='collections')content=card(selected==='Overview'?'Tuition collections':selected==='Payments'?'Recorded receipts':'Student billing','<div id="nhCollections" aria-live="polite">Loading tuition and collections…</div>');
else if(page==='franchise'&&selected==='Support')content=card('Head Office support',item('inbox','Messages','Contact your support team','Open','messages','','conversations'));
else if(page==='franchise'&&selected==='Documents')content=card('Documents & resources','<div id="nhFranchiseDetail" aria-live="polite">Loading documents…</div>');
else if(page==='franchise'&&['Branch information','Accounts','Account'].includes(selected))content=card(selected==='Account'?'Your account':selected,'<div id="nhFranchiseDetail" aria-live="polite">Loading franchise information…</div>'+(selected==='Account'?'<button type="button" class="nh-cta" data-nh-signout>Sign out</button>':''));
else content=card(selected||title,'<p>'+ (explanation[selected]||(page==='growth'?'Sales, conversion and pipeline reporting will appear here.':page==='collections'?'Recorded tuition collection totals will appear here.':'Live data connection pending.'))+'</p><p class="nh-empty">Not connected yet.</p>');
placeholder.innerHTML=heading(title)+'<div class="nh-tabs" role="group" aria-label="'+title+' sections">'+tabHtml+'</div>'+content;
if(el('nhAccountName'))el('nhAccountName').textContent=person||'Signed-in franchise user';
}
function select(page,t=''){
active=page;let group=page==='calendar'||page==='roster'?'school':page;
el('nhDesktopNav').innerHTML=nav.map(n=>btn(n[0],n[1],n[2],group===n[0],n[0]==='messages'?'data-nh-folder="conversations"':'')).join('');
el('nhMobileNav').innerHTML=[['dashboard','Home','overview'],['school','School','school'],['growth','Growth','growth'],['messages','Inbox','inbox'],['more','More','more']].map(n=>btn(n[0],n[1],n[2],group===n[0]||(n[0]==='more'&&['learning','parents','collections','franchise'].includes(group)),n[0]==='messages'?'data-nh-folder="conversations"':'')).join('');
el('nhBreadcrumb').textContent='NestHub / '+(nav.find(n=>n[0]===group)?.[1]||'More');
el('nhDate').textContent=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
if(!['dashboard','roster','calendar','messages'].includes(page)){renderWorkspace(page,t);return page==='more'?'':selected}
return '';
}
root.addEventListener('click',e=>{const b=e.target.closest('[data-nh-page],[data-nh-signout]');if(!b||!root.contains(b))return;if(b.hasAttribute('data-nh-signout')){signOut();return}openPage(b.dataset.nhPage,b.dataset.nhTab||'',b.dataset.nhKind||'',b.dataset.nhFolder||'')});
return {select,context,dashboardRequests,dashboardMetrics,sessionOverview,dashboardOccupancy,show(){document.body.classList.add('nh-signed-in')},hide(){document.body.classList.remove('nh-signed-in');context();dashboardRequests('idle');dashboardMetrics('idle');placeholder.replaceChildren()}};
}

/* Monthly attendance report: one row per recorded class, never inferred absences. */
const attendanceDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'));
const attendanceCount=v=>Number.isInteger(v)&&v>=0;
export function validAttendanceOverview(d){
return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&attendanceDate(d.month_start)&&attendanceDate(d.report_date)&&Array.isArray(d.sessions)&&d.sessions.every(s=>s&&Number.isInteger(s.id))&&Array.isArray(d.attendance)&&d.attendance.every(r=>r&&Number.isInteger(r.id)&&Number.isInteger(r.session_id)&&attendanceDate(r.attendance_date)&&attendanceCount(r.attendance_records)&&Array.isArray(r.attendance_statuses)&&r.attendance_statuses.length===r.attendance_records&&r.attendance_statuses.every(s=>s===null||typeof s==='string')&&(r.total_hours===null||(typeof r.total_hours==='number'&&Number.isFinite(r.total_hours)&&r.total_hours>=0)));
}
export function attendanceTotals(rows){
return rows.reduce((a,r)=>{
 a.classes++;a.records+=r.attendance_records;
 for(const s of r.attendance_statuses){const v=String(s??'').trim().toLowerCase();if(v==='present')a.present++;else if(v==='absent')a.absent++;else a.other++}
 if(typeof r.total_hours==='number')a.hours+=r.total_hours;else a.missingHours++;
 return a;
},{classes:0,records:0,present:0,absent:0,other:0,hours:0,missingHours:0});
}
export function renderAttendanceOverview(target,state,data,track=()=>{}){
if(!target)return;target.replaceChildren();
const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading attendance…':'Attendance unavailable. Reopen Attendance to retry.','nh-empty'));return}
const fmt=new Intl.NumberFormat('en-PH',{maximumFractionDigits:2});
const day=v=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
const sessions=new Map(data.sessions.map(s=>[s.id,s]));
const name=id=>{const s=sessions.get(id);return s?.name||'Schedule #'+id};
const compactName=id=>{const s=sessions.get(id);return Array.isArray(s?.scheduled_days)&&s.scheduled_days.length?s.scheduled_days.map(d=>String(d).slice(0,3)).join(', ')+' · '+(s.start_time_slot||'—')+'–'+(s.end_time_slot||'—'):name(id)};
const rows=data.attendance.slice().sort((a,b)=>b.attendance_date.localeCompare(a.attendance_date)||String(sessions.get(a.session_id)?.start_time_slot||'').localeCompare(String(sessions.get(b.session_id)?.start_time_slot||''))||a.id-b.id);
const period=node('p',day(data.month_start)+' – '+day(data.report_date),'nh-student-summary');target.append(period);
const filters=node('div','','nh-student-filters nh-attendance-filters nh-attendance-local-filters');target.append(filters);
function filter(label,options){const wrap=node('label','','nh-student-filter'),select=node('select');wrap.append(node('span',label),select);for(const [v,t]of options){const o=node('option',t);o.value=v;select.append(o)}filters.append(wrap);return select}
const ids=[...new Set(rows.map(r=>r.session_id))].sort((a,b)=>name(a).localeCompare(name(b)));
const schedule=filter('Schedule',[['all','All recorded schedules'],...ids.map(id=>[String(id),compactName(id)])]);
const status=filter('Class records',[['all','All classes'],['recorded','With attendance records'],['unmatched','No matched records'],['absent','With absences']]);
const summary=node('div','','nh-attendance-summary nh-attendance-metrics');target.append(summary);
const notice=node('p','','nh-empty');target.append(notice);
const scroll=node('div','','nh-attendance-scroll');target.append(scroll);
let limit=60;
function render(){
const visible=rows.filter(r=>(schedule.value==='all'||String(r.session_id)===schedule.value)&&(status.value==='all'||(status.value==='recorded'?r.attendance_records>0:status.value==='unmatched'?r.attendance_records===0:r.attendance_statuses.some(s=>String(s).trim().toLowerCase()==='absent'))));
const totals=attendanceTotals(visible);
const rate=(p,a,o)=>p+a+o>0?fmt.format(p/(p+a+o)*100)+'%':'—';
const markHours=totals.missingHours?' (partial)':'';
summary.replaceChildren();
for(const [label,value]of [['Classes',fmt.format(totals.classes)],['Entries',fmt.format(totals.records)],['Present',fmt.format(totals.present)],['Absent',fmt.format(totals.absent)],['Present rate',rate(totals.present,totals.absent,totals.other)],['Student-hours',fmt.format(totals.hours)+markHours]]){const cell=node('div');cell.append(node('small',label),node('strong',value));summary.append(cell)}
const unknown=visible.filter(r=>r.attendance_records===0).length;
notice.textContent=[unknown?unknown+' class record(s) have no matched student attendance.':'',totals.other?totals.other+' entries have other or missing statuses.':'','Recorded classes only; missing records are not counted as absences.'].filter(Boolean).join(' ');
scroll.replaceChildren();
if(!visible.length){scroll.append(node('p','No class records in this view.','nh-empty'));return}
const table=node('table','','nh-attendance-table');table.setAttribute('aria-label','Recorded class attendance');const thead=node('thead'),head=node('tr');
for(const label of ['Date','Schedule','Entries','Present','Absent','Other','Rate','Hours']){const th=node('th',label);th.scope='col';head.append(th)}thead.append(head);table.append(thead);
const body=node('tbody');
for(const r of visible.slice(0,limit)){const t=attendanceTotals([r]),row=node('tr');
const values=[day(r.attendance_date),compactName(r.session_id),fmt.format(t.records),t.records?fmt.format(t.present):'—',t.records?fmt.format(t.absent):'—',t.records?fmt.format(t.other):'—',rate(t.present,t.absent,t.other),r.total_hours===null?'—':fmt.format(r.total_hours)];
const labels=['Date','Schedule','Entries','Present','Absent','Other','Rate','Student-hours'];
values.forEach((v,i)=>{const cell=node('td',v);cell.dataset.label=labels[i];if(i===1){cell.title=name(r.session_id);if(r.attendance_records===0)cell.append(node('small','No matched records','nh-attendance-muted'));if(r.ambiguous_legacy_candidates>0)cell.append(node('small','Ambiguous legacy matches','nh-attendance-muted'))}row.append(cell)});
body.append(row)}table.append(body);scroll.append(table);
if(visible.length>limit){const more=node('button','Show more ('+Math.min(60,visible.length-limit)+')','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=60;track('attendance_list_more');render()});scroll.append(more)}
}
schedule.addEventListener('change',()=>{limit=60;track('attendance_filter_changed',{filter:schedule.value==='all'?'all_schedules':'single_schedule'});render()});
status.addEventListener('change',()=>{limit=60;track('attendance_filter_changed',{filter:'records_'+status.value});render()});
render();
}

/* Curriculum delivery based on recorded class attendance, grouped by lesson ID. */
export function validCurriculumOverview(d){
return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&attendanceDate(d.month_start)&&attendanceDate(d.report_date)&&Array.isArray(d.sessions)&&d.sessions.every(s=>s&&Number.isInteger(s.id))&&Array.isArray(d.curriculum)&&d.curriculum.every(r=>r&&Number.isInteger(r.id)&&Number.isInteger(r.session_id)&&attendanceDate(r.attendance_date)&&(r.total_hours===null||(typeof r.total_hours==='number'&&Number.isFinite(r.total_hours)&&r.total_hours>=0))&&(r.curriculum===null||(Number.isInteger(r.curriculum?.id)&&Number.isInteger(r.curriculum.session_num))));
}
export function groupCurriculum(rows){
const groups=new Map();
for(const row of rows){
 const key=row.curriculum?'lesson:'+row.curriculum.id:'missing:'+String(row.session_details_id??'none');
 if(!groups.has(key))groups.set(key,{lesson:row.curriculum,rows:[],hours:0,missingHours:0,dates:new Set()});
 const g=groups.get(key);g.rows.push(row);g.dates.add(row.attendance_date);
 if(typeof row.total_hours==='number')g.hours+=row.total_hours;else g.missingHours++;
}
return [...groups.values()].map(g=>({...g,dates:[...g.dates].sort(),rows:g.rows.slice().sort((a,b)=>b.attendance_date.localeCompare(a.attendance_date)||a.session_id-b.session_id)})).sort((a,b)=>b.dates.at(-1).localeCompare(a.dates.at(-1))||(b.lesson?.session_num??0)-(a.lesson?.session_num??0));
}
export function renderCurriculumOverview(target,state,data,track=()=>{}){
if(!target)return;target.replaceChildren();
const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading curriculum…':'Curriculum unavailable. Reopen Curriculum to retry.','nh-empty'));return}
const fmt=new Intl.NumberFormat('en-PH',{maximumFractionDigits:2});
const day=(v,year=false)=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
const clean=v=>typeof v==='string'?v.trim():'';
const sessions=new Map(data.sessions.map(s=>[s.id,s]));
const scheduleLabel=id=>{const s=sessions.get(id);return Array.isArray(s?.scheduled_days)&&s.scheduled_days.length?s.scheduled_days.map(d=>String(d).slice(0,3)).join(', ')+' · '+(s.start_time_slot||'—')+'–'+(s.end_time_slot||'—'):clean(s?.name)||'Schedule #'+id};
target.append(node('p',day(data.month_start,true)+' – '+day(data.report_date,true),'nh-student-summary'));
const filters=node('div','','nh-student-filters nh-attendance-filters');
const label=node('label','','nh-student-filter'),select=node('select');label.append(node('span','Schedule'),select);filters.append(label);target.append(filters);
const ids=[...new Set(data.curriculum.map(r=>r.session_id))].sort((a,b)=>scheduleLabel(a).localeCompare(scheduleLabel(b)));
for(const [v,title]of [['all','All recorded schedules'],...ids.map(id=>[String(id),scheduleLabel(id)])]){const opt=node('option',title);opt.value=v;select.append(opt)}
const stats=node('div','','nh-attendance-summary nh-curriculum-stats');target.append(stats);const list=node('div','','nh-curriculum-list');target.append(list);
function render(){
const rows=data.curriculum.filter(r=>select.value==='all'||String(r.session_id)===select.value);
const groups=groupCurriculum(rows),known=groups.filter(g=>g.lesson),hours=groups.reduce((n,g)=>n+g.hours,0),missing=groups.reduce((n,g)=>n+g.missingHours,0),unknown=rows.filter(r=>!r.curriculum).length;
stats.replaceChildren();list.replaceChildren();
for(const [title,value]of [['Curriculum sessions',fmt.format(known.length)],['Class records',fmt.format(rows.length)],['Recorded student-hours',fmt.format(hours)+(missing?' (partial)':'')]]){const box=node('div');box.append(node('small',title),node('strong',value));stats.append(box)}
if(unknown)list.append(node('p',unknown+' class record(s) have no linked curriculum details.','nh-student-warning'));
if(!groups.length){list.append(node('p','No curriculum class records in this view.','nh-empty'));return}
for(const g of groups){
const lesson=g.lesson,details=node('details','','nh-curriculum-record'),summary=node('summary','','nh-curriculum-row');
const title=node('div','','nh-curriculum-title');title.append(node('strong',lesson?'Session '+lesson.session_num:'Unlinked curriculum'),node('small',lesson?(clean(lesson.session_theme)||clean(lesson.lesson_1_title)||'Curriculum lesson'):'Curriculum details unavailable'));
const date=g.dates.length===1?day(g.dates[0]):day(g.dates[0])+' – '+day(g.dates.at(-1));
summary.append(title,node('span',date,'nh-curriculum-date'),node('span',g.rows.length+' class'+(g.rows.length===1?'':'es'),'nh-curriculum-count'),node('span',fmt.format(g.hours)+' h'+(g.missingHours?' (partial)':''),'nh-curriculum-hours'),node('span','›','nh-curriculum-chevron'));
details.append(summary);
const body=node('div','','nh-curriculum-detail');
if(lesson){
const lessons=[clean(lesson.lesson_1_title),clean(lesson.lesson_2_title)].filter(Boolean);
if(lessons.length){body.append(node('h3','Lessons'));const ul=node('ul');lessons.forEach(v=>ul.append(node('li',v)));body.append(ul)}
const objectives=[clean(lesson.obj_text_1),clean(lesson.obj_text_2),clean(lesson.obj_text_3)].filter(Boolean);
if(objectives.length){body.append(node('h3','Learning objectives'));const ul=node('ul');objectives.forEach(v=>ul.append(node('li',v)));body.append(ul)}
for(const [title,value] of [['Session description',lesson.session_description],['Manners',lesson.manner_topic],['Physical activity',lesson.physical_activity]])if(clean(value))body.append(node('h3',title),node('p',clean(value)));
}
body.append(node('h3','Recorded classes'));
for(const r of g.rows){const row=node('div','','nh-curriculum-class');row.append(node('span',day(r.attendance_date)),node('span',scheduleLabel(r.session_id)),node('span',r.total_hours===null?'—':fmt.format(r.total_hours)+' h'));body.append(row)}
details.append(body);details.addEventListener('toggle',()=>{if(details.open)track('curriculum_session_opened')});list.append(details);
}
}
select.addEventListener('change',()=>{track('curriculum_filter_changed',{filter:select.value==='all'?'all_schedules':'single_schedule'});render()});render();
}

/* Displayed records define physical classes; other records are enrollment patterns. */
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const sessionDays=r=>[...new Set((r.scheduled_days||[]).map(v=>weekdays.find(d=>d.toLowerCase()===String(v).trim().toLowerCase())).filter(Boolean))].sort((a,b)=>weekdays.indexOf(a)-weekdays.indexOf(b));
export function buildDisplayedClasses(rows){
const displayed=rows.filter(r=>r.display===true);
const groups=displayed.map(r=>({session:r,days:sessionDays(r),patterns:[],enrolled:0,dayCounts:{},full:0,partial:0,unknownDays:0}));
const byId=new Map(groups.map(g=>[g.session.id,g]));
const unmatched=[];
for(const r of rows){
 if(!r.enrolled_students)continue;
 const days=sessionDays(r);
 let matches=r.display===true?[byId.get(r.id)]:groups.filter(g=>g.session.is_active===true&&g.session.start_time_slot===r.start_time_slot&&g.session.end_time_slot===r.end_time_slot&&days.length>0&&days.every(d=>g.days.includes(d)));
 if(matches.length!==1||!matches[0]){unmatched.push({session:r,reason:matches.length>1?'Multiple matching classes':'No matching class'});continue}
 const g=matches[0],n=r.enrolled_students;
 g.patterns.push({session:r,days,count:n});g.enrolled+=n;
 if(!days.length){g.unknownDays+=n;continue}
 if(days.length===g.days.length)g.full+=n;else g.partial+=n;
 for(const d of days)g.dayCounts[d]=(g.dayCounts[d]||0)+n;
}
const active=groups.filter(g=>g.session.is_active===true);
const mapped=active.reduce((n,g)=>n+g.enrolled,0);
const total=rows.reduce((n,r)=>n+r.enrolled_students,0);
let capacity=0,booked=0,valid=active.length>0;const usedSlots=new Set();
for(const g of active){
 const max=g.session.max_students;
 if(!Number.isInteger(max)||max<1||!g.days.length||g.unknownDays||!g.session.start_time_slot||!g.session.end_time_slot)valid=false;
 for(const d of g.days){
  const key=d+'|'+g.session.start_time_slot+'|'+g.session.end_time_slot;
  if(usedSlots.has(key))valid=false;usedSlots.add(key);
  if(Number.isInteger(max)&&max>0)capacity+=max;
  booked+=g.dayCounts[d]||0;
 }
}
return {groups,active,mapped,total,unmatched,unmapped:total-mapped,capacity,booked,rate:valid&&capacity>0?100*booked/capacity:null};
}

/* NestGuide experiences: actual creator is user.id, joined via user.teacher_id. */
export function validClassroomExperiences(d){
return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&attendanceDate(d.month_start)&&attendanceDate(d.report_date)&&Array.isArray(d.teachers)&&d.teachers.every(t=>t&&Number.isInteger(t.id)&&Number.isInteger(t.user_id)&&t.user_id>0)&&Array.isArray(d.experiences)&&d.experiences.every(r=>r&&Number.isInteger(r.id)&&typeof r.ai_processed==='boolean');
}
export function renderClassroomExperiences(target,state,data,track=()=>{}){
if(!target)return;target.replaceChildren();
const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading classroom experiences…':'Classroom experiences unavailable. Reopen to retry.','nh-empty'));return}
const clean=v=>typeof v==='string'?v.trim():'';
const day=v=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
const localDate=v=>{if(v===null||v===''||v===0||v===undefined)return '—';const d=new Date(typeof v==='number'?v:/^\d+$/.test(String(v))?Number(v):v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'Asia/Manila'}).format(d):'—'};
const users=new Map(data.teachers.map(t=>[t.user_id,t]));
const name=t=>[clean(t?.first_name),clean(t?.last_name)].filter(Boolean).join(' ')||'Staff member';
const creator=r=>users.get(r.user_id);
const staffKey=r=>creator(r)?String(creator(r).id):'unknown';
const scheduled=r=>attendanceDate(r.session_date);
const dateLabel=r=>scheduled(r)?day(r.session_date):localDate(r.created_at)+' (recorded)';
const sortDate=r=>scheduled(r)?Date.parse(r.session_date+'T00:00:00+08:00'):Number(r.created_at)||0;
const rows=data.experiences.slice().sort((a,b)=>sortDate(b)-sortDate(a)||Number(b.created_at||0)-Number(a.created_at||0)||b.id-a.id);
target.append(node('p',day(data.month_start)+' – '+day(data.report_date),'nh-student-summary'));
const filters=node('div','','nh-student-filters nh-attendance-filters');target.append(filters);
function filter(label,opts){const wrap=node('label','','nh-student-filter'),select=node('select');wrap.append(node('span',label),select);opts.forEach(([v,t])=>{const o=node('option',t);o.value=v;select.append(o)});filters.append(wrap);return select}
const staff=new Map();for(const r of rows)if(creator(r))staff.set(staffKey(r),name(creator(r)));
const options=[['all','All staff'],...[...staff.entries()].sort((a,b)=>a[1].localeCompare(b[1]))];if(rows.some(r=>!creator(r)))options.push(['unknown','Unlinked staff']);
const staffFilter=filter('Recorded by',options);
const processing=filter('AI processing',[['all','All experiences'],['processed','Processed'],['pending','Not processed']]);
const stats=node('div','','nh-attendance-summary nh-curriculum-stats');target.append(stats);const list=node('div','','nh-experience-list');target.append(list);
const areas=[['literacy_weight','Literacy'],['oral_lang_weight','Oral language'],['numeracy_weight','Numeracy'],['gross_motor_weight','Gross motor'],['fine_motor_weight','Fine motor'],['creative_arts_weight','Creative arts'],['personal_weight','Personal development'],['receptive_lang_weight','Receptive language'],['my_world_weight','My world']];
const displayList=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()).join(' · '):clean(v);
function render(){
const visible=rows.filter(r=>(staffFilter.value==='all'||staffKey(r)===staffFilter.value)&&(processing.value==='all'||(processing.value==='processed'?r.ai_processed:!r.ai_processed)));
const done=visible.filter(r=>r.ai_processed).length;
stats.replaceChildren();list.replaceChildren();for(const [label,value]of [['Recorded experiences',visible.length],['AI processed',done],['Staff contributors',new Set(visible.filter(r=>creator(r)).map(staffKey)).size]]){const b=node('div');b.append(node('small',label),node('strong',String(value)));stats.append(b)}
if(visible.some(r=>!creator(r)))list.append(node('p','Some records have no linked staff account.','nh-student-warning'));
if(!visible.length){list.append(node('p','No classroom experiences in this view.','nh-empty'));return}
for(const r of visible){
const details=node('details','','nh-curriculum-record'),summary=node('summary','','nh-experience-row'),title=node('div','','nh-experience-title');
title.append(node('strong',clean(r.experience_name)||'Classroom experience'),node('small',clean(r.experience_type)||'Type not recorded'));
const person=creator(r),status=node('span',r.ai_processed?'Processed':'Not processed','nh-student-state '+(r.ai_processed?'active':''));
const dev=areas.filter(([k])=>typeof r[k]==='number'&&r[k]>0).map(([,label])=>label);
summary.append(title,node('span',dateLabel(r),'nh-experience-date'),node('span',person?name(person):'Unlinked staff','nh-experience-staff'),status,node('span','›','nh-curriculum-chevron'));details.append(summary);
const body=node('div','','nh-curriculum-detail');
for(const [label,value]of [['Original observation',r.experience_raw],['Learning summary',r.experience_summary],['Parent-facing description',r.parent_description],['Ask me about',r.ask_me_about],['Class context',r.class_context],['Class actions',displayList(r.class_actions)],['Observed behaviors',displayList(r.observed_class_behaviors)],['Materials',displayList(r.explicit_materials)],['Learning tags',displayList(r.learning_tags)]])if(clean(value))body.append(node('h3',label),node('p',clean(value)));
if(r.ai_processed&&dev.length){body.append(node('h3','AI-estimated developmental exposure'),node('p',dev.join(' · ')))}else if(r.ai_processed){body.append(node('h3','AI-estimated developmental exposure'),node('p','No nonzero developmental weights recorded.'))}
if(!scheduled(r))body.append(node('p','Date shown is the recorded date; classroom date is unavailable.','nh-empty'));
details.append(body);details.addEventListener('toggle',()=>{if(details.open)track('classroom_experience_opened')});list.append(details)
}
}
staffFilter.addEventListener('change',()=>{track('experience_filter_changed',{filter:staffFilter.value==='all'?'all_staff':staffFilter.value==='unknown'?'unlinked_staff':'single_staff'});render()});
processing.addEventListener('change',()=>{track('experience_filter_changed',{filter:'processing_'+processing.value});render()});render();
}

/* Reusable calendar period controls; dates are ISO calendar dates, independent of device timezone. */
const reportISO=d=>d.toISOString().slice(0,10);
const reportDate=v=>{if(!attendanceDate(v))throw new Error('Choose a valid date.');const d=new Date(v+'T00:00:00Z');if(reportISO(d)!==v)throw new Error('Choose a valid date.');return d};
const reportYMD=(y,m,d)=>reportISO(new Date(Date.UTC(y,m-1,d)));
export function manilaReportToday(now=new Date()){
const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
return p.year+'-'+p.month+'-'+p.day;
}
export function resolveReportRange(kind,values,today){
reportDate(today);let start,end;
if(kind==='custom'){start=values.start;end=values.end;reportDate(start);reportDate(end)}
else if(kind==='day'||kind==='week'){
 const d=reportDate(values.date);start=values.date;end=start;
 if(kind==='week'){d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);start=reportISO(d);d.setUTCDate(d.getUTCDate()+6);end=reportISO(d)}
}else if(kind==='month'){
 const m=/^(\d{4})-(\d{2})$/.exec(values.month||'');if(!m||+m[2]<1||+m[2]>12)throw new Error('Choose a valid month.');
 const y=+m[1],n=+m[2];start=reportYMD(y,n,1);end=reportYMD(y,n+1,0);
}else if(kind==='quarter'||kind==='year'){
 const y=Number(values.year),q=kind==='year'?1:Number(values.quarter);if(!Number.isInteger(y)||y<1900||y>9999||!Number.isInteger(q)||q<1||q>4)throw new Error('Choose a valid year or quarter.');
 const m=(q-1)*3+1;start=reportYMD(y,m,1);end=reportYMD(y,kind==='year'?13:m+3,0);
}else throw new Error('Choose a period.');
reportDate(start);reportDate(end);
if(start>today)throw new Error('Choose a period that has already started.');
if(end>today)end=today;
if(start>end)throw new Error('Start date must not be after end date.');
return {start,end};
}
export function splitReportRange(start,end){
reportDate(start);reportDate(end);if(start>end)throw new Error('Invalid date range.');
const ranges=[];let cursor=start;
while(cursor<=end){
 const d=reportDate(cursor),last=reportYMD(d.getUTCFullYear(),d.getUTCMonth()+2,0),stop=last<end?last:end;
 ranges.push({start:cursor,end:stop});
 if(ranges.length>24)throw new Error('Choose a range of 24 calendar months or less.');
 const next=reportDate(stop);next.setUTCDate(next.getUTCDate()+1);cursor=reportISO(next);
}
return ranges;
}
export function renderReportPeriodSelector(target,{today=manilaReportToday(),onApply,onCancel=()=>{},track=()=>{}}){
const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
target.replaceChildren();const bar=node('form','','nh-report-period'),kind=node('select');const base=node('label','','nh-student-filter');base.append(node('span','Period'),kind);bar.append(base);
for(const [v,t]of [['day','Day'],['week','Week'],['month','Month'],['quarter','Quarter'],['year','Year'],['custom','Custom range']]){const o=node('option',t);o.value=v;kind.append(o)}kind.value='month';
const fields=node('div','','nh-period-fields');bar.append(fields);
const apply=node('button','Apply','nh-student-action nh-period-apply');apply.type='submit';const cancel=node('button','Cancel','nh-student-action nh-period-cancel');cancel.type='button';cancel.hidden=true;bar.append(apply,cancel);target.append(bar);
const error=node('p','','nh-attendance-muted');error.setAttribute('role','alert');target.append(error);
let controls={};
function field(label,key,type,value){const w=node('label','','nh-student-filter'),i=node('input');i.type=type;i.value=value;i.required=true;if(type==='date')i.max=today;if(type==='month')i.max=today.slice(0,7);if(type==='number'){i.min='1900';i.max=today.slice(0,4);i.step='1'}controls[key]=i;w.append(node('span',label),i);fields.append(w);return i}
function draw(){
 fields.replaceChildren();controls={};error.textContent='';
 switch(kind.value){
 case 'day':field('Date','date','date',today);break;
 case 'week':field('Date in week','date','date',today);break;
 case 'month':field('Month','month','month',today.slice(0,7));break;
 case 'quarter':{
 const w=node('label','','nh-student-filter'),q=node('select');for(let n=1;n<=4;n++){const o=node('option','Q'+n);o.value=String(n);q.append(o)}q.value=String(Math.ceil(Number(today.slice(5,7))/3));controls.quarter=q;w.append(node('span','Quarter'),q);fields.append(w);field('Year','year','number',today.slice(0,4));break;}
 case 'year':field('Year','year','number',today.slice(0,4));break;
 case 'custom':field('From','start','date',today.slice(0,7)+'-01');field('To','end','date',today);break;
 }
}
draw();
kind.addEventListener('change',draw);
bar.addEventListener('submit',e=>{e.preventDefault();error.textContent='';try{const values=Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,v.value]));const range=resolveReportRange(kind.value,values,today);splitReportRange(range.start,range.end);track('report_period_applied',{period:kind.value});onApply(range)}catch(e){error.textContent=e.message||'Choose a valid period.'}});
cancel.addEventListener('click',()=>{track('report_period_canceled');onCancel()});
return {busy(v){cancel.hidden=!v},initialRange:resolveReportRange('month',{month:today.slice(0,7)},today)};
}

/* Development: snapshot values and dated achievement records are intentionally separate. */
const developmentFields=[['literacy','Literacy'],['oral_lang','Oral language'],['numeracy','Numeracy'],['gross_motor','Gross motor'],['fine_motor','Fine motor'],['creative_arts','Creative arts'],['personal','Personal development'],['receptive_lang','Receptive language'],['my_world','My world']];
export function validDevelopmentOverview(d){
 return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&attendanceDate(d.range_start)&&attendanceDate(d.range_end)&&d.range_start<=d.range_end&&Array.isArray(d.students)&&d.students.every(s=>s&&Number.isInteger(s.id)&&typeof s.is_active==='boolean')&&Array.isArray(d.achievements)&&d.achievements.every(a=>a&&Number.isInteger(a.id)&&Number.isInteger(a.student_id)&&Number.isInteger(a.badge_id))&&Array.isArray(d.badges)&&d.badges.every(b=>b&&Number.isInteger(b.id))&&Array.isArray(d.development_categories)&&d.development_categories.every(c=>c&&Number.isInteger(c.id));
}
export function developmentSummary(data,filter='active'){
 const students=data.students.filter(s=>filter==='all'||s.is_active===(filter==='active')),ids=new Set(students.map(s=>s.id));
 const awards=data.achievements.filter(a=>filter==='all'||ids.has(a.student_id));
 const badges=new Map(data.badges.map(b=>[b.id,b])),cats=new Set(data.development_categories.map(c=>c.id)),counts=new Map(),byStudent=new Map();
 let uncategorized=0,unlinked=0,hours=0,missingHours=0;
 for(const s of students){if(typeof s.total_hours==='number'&&Number.isFinite(s.total_hours)&&s.total_hours>=0)hours+=s.total_hours;else missingHours++}
 for(const a of awards){const category=badges.get(a.badge_id)?.development_category_id;if(cats.has(category))counts.set(category,(counts.get(category)||0)+1);else uncategorized++;
  if(!ids.has(a.student_id)){unlinked++;continue}if(!byStudent.has(a.student_id))byStudent.set(a.student_id,[]);byStudent.get(a.student_id).push(a);
 }
 return {students,awards,badges,counts,byStudent,uncategorized,unlinked,hours,missingHours};
}
export function renderDevelopmentOverview(target,state,data,track=()=>{}){
 if(!target)return;target.replaceChildren();
 const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e};
 if(state!=='ready'){target.append(node('p',state==='loading'?'Loading development…':'Development unavailable. Select Apply to retry.','nh-empty'));return}
 const fmt=new Intl.NumberFormat('en-PH',{maximumFractionDigits:2});
 const clean=v=>typeof v==='string'?v.trim():'';
 const studentName=s=>clean(s.name)||clean(s.preferred_name)||'Student #'+s.id;
 const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?fmt.format(v):'—';
 const date=v=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
 const stamp=v=>{if(v==null)return '—';const d=new Date(typeof v==='number'?v:/^\d+$/.test(String(v))?Number(v):v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'Asia/Manila'}).format(d):'—'};
 target.append(node('p','Achievements: '+date(data.range_start)+' – '+date(data.range_end),'nh-student-summary'));
 const filters=node('div','','nh-student-filters nh-development-filters');
 const statusWrap=node('label','','nh-student-filter'),status=node('select');for(const [v,t]of [['active','Active students'],['inactive','Inactive students'],['all','All students']]){const o=node('option',t);o.value=v;status.append(o)}statusWrap.append(node('span','Student status'),status);
 const searchWrap=node('label','','nh-student-filter'),search=node('input');search.type='search';search.placeholder='Search students';search.autocomplete='off';searchWrap.append(node('span','Student search'),search);
 filters.append(statusWrap,searchWrap);target.append(filters);
 const summary=node('div','','nh-attendance-summary nh-development-stats');target.append(summary);
 const notes=node('p','','nh-empty');target.append(notes);
 const categories=node('section','','nh-development-categories');target.append(categories);
 const list=node('div','','nh-development-list');target.append(list);let limit=40;
 const sortedCats=data.development_categories.slice().sort((a,b)=>(a.award_display_order??999)-(b.award_display_order??999)||String(a.name||'').localeCompare(String(b.name||'')));
 function renderStudents(m){
  list.replaceChildren();const q=search.value.trim().toLowerCase();
  const rows=m.students.filter(s=>!q||studentName(s).toLowerCase().includes(q)||clean(s.preferred_name).toLowerCase().includes(q)).sort((a,b)=>studentName(a).localeCompare(studentName(b)));
  const head=node('p',rows.length+' student'+(rows.length===1?'':'s')+' found','nh-student-result-count');list.append(head);
  if(!rows.length){list.append(node('p','No matching students.','nh-empty'));return}
  for(const s of rows.slice(0,limit)){
   const awards=m.byStudent.get(s.id)||[],details=node('details','','nh-curriculum-record'),row=node('summary','','nh-development-row');
   const name=node('div');name.append(node('strong',studentName(s)));if(clean(s.preferred_name)&&clean(s.preferred_name)!==studentName(s))name.append(node('small',clean(s.preferred_name),'nh-development-muted'));
   row.append(name,node('span',number(s.total_hours)+' h','nh-development-hours'),node('span',awards.length+' achievement'+(awards.length===1?'':'s'),'nh-development-awards'),node('span',s.is_active?'Active':'Inactive','nh-student-state '+(s.is_active?'active':'inactive')),node('span','›','nh-curriculum-chevron'));details.append(row);
   const body=node('div','','nh-curriculum-detail');body.append(node('h3','Current accumulated developmental points'),node('p','Recorded exposure values, not individual skill assessments.','nh-empty'));
   const grid=node('div','','nh-development-points');for(const [key,label]of developmentFields){const box=node('div');box.append(node('small',label),node('strong',number(s[key])));grid.append(box)}body.append(grid);
   body.append(node('h3','Achievements in selected period'));
   if(!awards.length)body.append(node('p','No achievements recorded for this period.','nh-empty'));
   for(const a of awards.slice().sort((a,b)=>Number(b.earned_at||0)-Number(a.earned_at||0))){const badge=m.badges.get(a.badge_id),line=node('div','','nh-development-achievement');line.append(node('span',clean(badge?.parent_title)||clean(badge?.name)||'Achievement definition unavailable'),node('span',stamp(a.earned_at)));body.append(line)}
   details.append(body);details.addEventListener('toggle',()=>{if(details.open)track('development_student_opened')});list.append(details);
  }
  if(rows.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=40;track('development_list_more');renderStudents(m)});list.append(more)}
 }
 let model;
 function render(){
  model=developmentSummary(data,status.value);summary.replaceChildren();categories.replaceChildren();
  for(const [label,value]of [['Students',fmt.format(model.students.length)],['Accumulated hours',fmt.format(model.hours)+(model.missingHours?' (partial)':'')],['Achievements in period',fmt.format(model.awards.length)],['Students with achievements',fmt.format(model.byStudent.size)]]){const box=node('div');box.append(node('small',label),node('strong',value));summary.append(box)}
  notes.textContent='Hours and developmental points are current accumulated values. Only achievements use the selected date range.'+(model.unlinked?' '+model.unlinked+' achievement records refer to students no longer in the branch directory.':'');
  categories.append(node('h3','Achievements by developmental area'));
  const catgrid=node('div','','nh-development-category-grid'),max=Math.max(1,...sortedCats.map(c=>model.counts.get(c.id)||0),model.uncategorized);
  for(const c of sortedCats){const n=model.counts.get(c.id)||0,box=node('div','','nh-dev-category'),top=node('div');top.append(node('span',clean(c.award_short_name)||clean(c.name)||'Category #'+c.id),node('strong',fmt.format(n)));const bar=node('div','','nh-dev-bar'),fill=node('span');fill.style.width=(n/max*100)+'%';bar.append(fill);box.append(top,bar);catgrid.append(box)}
  if(model.uncategorized){const box=node('div','','nh-dev-category');box.append(node('p','Uncategorized: '+fmt.format(model.uncategorized)));catgrid.append(box)}
  if(!sortedCats.length)categories.append(node('p','No developmental category definitions returned.','nh-empty'));if(sortedCats.length||model.uncategorized)categories.append(catgrid);
  renderStudents(model);
 }
 status.addEventListener('change',()=>{limit=40;track('development_filter_changed',{filter:'status_'+status.value});render()});
 search.addEventListener('input',()=>{limit=40;renderStudents(model)});search.addEventListener('change',()=>track('development_search_used'));
 render();
}
