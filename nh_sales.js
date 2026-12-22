/* Sales overview: period activity, current pipeline and inquiry cohort are different views. */
const pos=v=>Number.isInteger(v)&&v>0;
const clean=v=>typeof v==='string'?v.trim():'';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const ts=v=>{if(v==null||v===0||v===''||typeof v==='boolean')return 0;const d=new Date(typeof v==='string'&&/^\d+$/.test(v)?Number(v):v);return Number.isFinite(d.getTime())&&d.getTime()>0?d.getTime():0};
const manila=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'});
const day=v=>{const t=ts(v);if(!t)return '';const p=Object.fromEntries(manila.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const inside=(d,start,end)=>validDate(d)&&d>=start&&d<=end;
const byId=rows=>new Map(rows.map(r=>[r.id,r]));
const normalized=v=>clean(v).toLowerCase().replace(/[\s-]+/g,'_');
const stages={inquiry:'New inquiry',inquiry_followup:'Inquiry follow-up',inquiry_follow_up:'Inquiry follow-up',inquiry_follow_up_pending:'Re-engagement',scheduled:'Appointment scheduled',awaiting_outcome:'Awaiting franchise outcome',follow_up_decision:'Parent follow-up',follow_up:'Parent follow-up',followup:'Parent follow-up',enrollment:'Enrollment stage'};
const stageOrder=['New inquiry','Inquiry follow-up','Re-engagement','Appointment scheduled','Awaiting franchise outcome','Parent follow-up','Enrollment stage','Other / unknown'];
const booking=new Set(['trial_scheduled','visit_scheduled']),completed=new Set(['trial_completed','visit_completed']);
export function validSalesOverview(d){
 return pos(d?.franchise_id)&&validDate(d.range_start)&&validDate(d.range_end)&&validDate(d.today)&&d.range_start<=d.range_end&&d.range_end<=d.today&&
 ['inquiries','journeys','events','enrollments','pending_requests'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&pos(r.id)))&&
 Array.isArray(d.cohort_inquiry_ids)&&d.cohort_inquiry_ids.every(pos)&&
 d.journeys.every(j=>typeof j.enrolled==='boolean'&&typeof j.is_closed==='boolean'&&typeof j.is_dormant==='boolean')&&
 d.enrollments.every(s=>inside(s.enrolled_date,d.range_start,d.range_end));
}
export function salesOverviewSummary(data,now=Date.now()){
 const start=data.range_start,end=data.range_end,inquiries=byId(data.inquiries),journeys=byId(data.journeys),enrollments=byId(data.enrollments),canonical=new Map();let merged=0;
 function resolve(id){
  const seen=new Set();let row=inquiries.get(id);
  while(row&&pos(row.merged_into_inquiry_id)){if(seen.has(row.id))return null;seen.add(row.id);row=inquiries.get(row.merged_into_inquiry_id)}
  return row?.id??null;
 }
 for(const i of inquiries.values())canonical.set(i.id,resolve(i.id));
 let unlinkedJourneys=0,duplicates=0,unresolvedInquiry=0;
 for(const i of inquiries.values()){if(pos(i.merged_into_inquiry_id))merged++;if(canonical.get(i.id)==null)unresolvedInquiry++}
 const grouped=new Map();
 for(const j of journeys.values()){const k=canonical.get(j.ad_inquiry_id);if(k==null){unlinkedJourneys++;continue}if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(j)}
 const representatives=new Map();
 for(const [k,js]of grouped){const direct=inquiries.get(k),pointer=js.find(j=>j.id===direct.journey_id&&j.ad_inquiry_id===k);const primary=pointer||js.slice().sort((a,b)=>Number(b.ad_inquiry_id===k)-Number(a.ad_inquiry_id===k)||Math.max(ts(b.last_activity_at),ts(b.created_at))-Math.max(ts(a.last_activity_at),ts(a.created_at))||b.id-a.id)[0];representatives.set(k,primary);duplicates+=js.length-1}
 const cohort=new Set(data.cohort_inquiry_ids.map(k=>canonical.get(k)).filter(k=>k!=null));
 const inactiveCanonical=new Set([...inquiries.values()].filter(i=>canonical.get(i.id)===i.id&&i.is_active===false).map(i=>i.id));
 const newInquiries=new Set([...inquiries.values()].filter(i=>canonical.get(i.id)===i.id&&inside(day(ts(i.first_message_at)||ts(i.created_at)),start,end)).map(i=>i.id));
 const cohortMismatch=newInquiries.size!==cohort.size||[...newInquiries].some(k=>!cohort.has(k));
 const openStages=new Map(stageOrder.map(k=>[k,0])),open=new Set(),dormant=new Set(),closed=new Set(),enrolledCurrent=new Set(),inactive=new Set(),noJourney=new Set();
 const periodEnrolled=new Set(),linkedStudents=new Set(),cohortEnrolled=new Set();let missingEnrollDate=0,missingStudentLink=0;
 const trend=new Map();for(let d=new Date(start.slice(0,7)+'-01T00:00:00Z');d.toISOString().slice(0,7)<=end.slice(0,7);d.setUTCMonth(d.getUTCMonth()+1)){trend.set(d.toISOString().slice(0,7),{inquiries:new Set(),booked:new Set(),completed:new Set(),reported:new Set(),students:new Set()})}
 for(const k of newInquiries){const i=inquiries.get(k),date=day(ts(i.first_message_at)||ts(i.created_at));trend.get(date.slice(0,7))?.inquiries.add(k)}
 for(const [k,j] of representatives){
  if(j.enrolled===true){
   enrolledCurrent.add(k);if(cohort.has(k))cohortEnrolled.add(k);
   const d=day(j.enrolled_at);if(!d)missingEnrollDate++;
   if(inside(d,start,end)){periodEnrolled.add(k);trend.get(d.slice(0,7))?.reported.add(k);const studentId=pos(j.student_id)?j.student_id:inquiries.get(k)?.student_id;if(pos(studentId)&&enrollments.has(studentId))linkedStudents.add(studentId);else missingStudentLink++}
  }else if(inactiveCanonical.has(k))inactive.add(k);
  else if(j.is_closed)closed.add(k);
  else if(j.is_dormant)dormant.add(k);
  else{open.add(k);const key=normalized(j.current_stage),label=Object.hasOwn(stages,key)?stages[key]:'Other / unknown';openStages.set(label,(openStages.get(label)||0)+1)}
 }
 for(const i of inquiries.values())if(canonical.get(i.id)===i.id&&!representatives.has(i.id))noJourney.add(i.id);
 for(const s of enrollments.values())trend.get(s.enrolled_date.slice(0,7))?.students.add(s.id);
 const booked=new Set(),attended=new Set(),rescheduled=new Set(),noShows=new Set(),cancelled=new Set(),cohortBooked=new Set(),cohortCompleted=new Set();let skippedEvents=0;
 for(const e of byId(data.events).values()){
  const j=journeys.get(e.ad_journey_id),k=j?canonical.get(j.ad_inquiry_id):null;if(k==null){skippedEvents++;continue}
  const type=normalized(e.event_type),date=day(ts(e.event_at)||ts(e.created_at));
  if(cohort.has(k)&&date&&date<=data.today){if(booking.has(type))cohortBooked.add(k);if(completed.has(type))cohortCompleted.add(k)}
  if(!inside(date,start,end))continue;
  if(booking.has(type)){booked.add(k);trend.get(date.slice(0,7))?.booked.add(k)}
  if(completed.has(type)){attended.add(k);trend.get(date.slice(0,7))?.completed.add(k)}
  if(type==='rescheduled')rescheduled.add(k);if(type==='no_show')noShows.add(k);if(type==='cancelled')cancelled.add(k)
 }
 const pending=data.pending_requests.filter(r=>normalized(r.source_app)==='ads_journey'&&['scheduled','awaiting_feedback'].includes(normalized(r.status)));
 const waiting=pending.filter(r=>normalized(r.status)==='awaiting_feedback'||(ts(r.scheduled_at)>0&&ts(r.scheduled_at)<=now));
 const overdue=waiting.filter(r=>ts(r.due_at)>0&&ts(r.due_at)<=now);
 return {start,end,today:data.today,now,newInquiries,cohort,cohortBooked,cohortCompleted,cohortEnrolled,booked,attended,rescheduled,noShows,cancelled,periodEnrolled,linkedStudents,enrollments,missingStudentLink,missingEnrollDate,openStages,open,dormant,closed,inactive,enrolledCurrent,noJourney,pending,waiting,overdue,trend,merged,duplicates,unresolvedInquiry,unlinkedJourneys,skippedEvents,cohortMismatch};
}
export function renderSalesOverview(target,m,track=()=>{}){
 const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=String(t);if(cls)e.className=cls;return e};
 const count=n=>new Intl.NumberFormat('en-PH').format(n),percent=(a,b)=>b?new Intl.NumberFormat('en-PH',{maximumFractionDigits:1}).format(a/b*100)+'%':'—';
 const fmt=d=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 const heading=t=>node('h3',t,'nh-sales-heading');
 function grid(items){const g=node('div','','nh-attendance-summary nh-sales-stats');for(const [label,v]of items){const c=node('div');c.append(node('small',label),node('strong',typeof v==='number'?count(v):v));g.append(c)}return g}
 target.replaceChildren();target.append(heading('Sales activity in selected period'),node('p',fmt(m.start)+' – '+fmt(m.end),'nh-student-summary'));
 target.append(grid([['New inquiries',m.newInquiries.size],['Inquiries with bookings',m.booked.size],['Inquiries with completed appointments',m.attended.size],['Student enrollments · all sources',m.enrollments.size],['Ads Journey enrollments',m.periodEnrolled.size],['Linked to period student records',m.linkedStudents.size]]));
 target.append(node('p','Booking and completion counts are distinct inquiries with recorded events during the period, not total appointments. Ads Journey enrollments use its currently enrolled journeys and their recorded enrollment dates.','nh-empty'));
 const eventLine=node('div','','nh-sales-tags');for(const [label,v]of [['Rescheduled',m.rescheduled.size],['No show',m.noShows.size],['Cancelled',m.cancelled.size]])eventLine.append(node('span',label+' · '+count(v)));target.append(eventLine);
 if(m.missingStudentLink)target.append(node('p',count(m.missingStudentLink)+' Ads Journey enrollments do not match a student enrollment record in this period. Do not subtract Ads Journey counts from student enrollments to estimate other sources.','nh-empty'));
 target.append(heading('Inquiry cohort conversion'),node('p','Inquiries originating within the selected period, with progress through '+fmt(m.today)+'. These parents may book or enroll after the reporting period.','nh-empty'));
 const cohort=node('div','','nh-sales-cohort');
 for(const [label,value]of [['New inquiries',m.cohort.size],['With booking recorded',m.cohortBooked.size],['With completion recorded',m.cohortCompleted.size],['Currently enrolled',m.cohortEnrolled.size]]){
  const row=node('div','','nh-sales-cohort-row'),bar=node('div','','nh-sales-bar'),fill=node('span');fill.style.width=m.cohort.size?Math.min(100,value/m.cohort.size*100)+'%':'0%';bar.append(fill);row.append(node('span',label),bar,node('strong',count(value)),node('span',percent(value,m.cohort.size),'nh-sales-percent'));cohort.append(row)
 }
 target.append(cohort,node('p',m.cohort.size?'Cohort conversion: '+percent(m.cohortEnrolled.size,m.cohort.size)+'. Direct enrollments may skip trials or visits; the rows are not a mandatory sequence.':'No new inquiry cohort for this period.','nh-empty'));
 target.append(heading('Current pipeline · '+fmt(m.today)),grid([['Open opportunities',m.open.size],['Dormant',m.dormant.size],['Closed without enrollment',m.closed.size],['Currently enrolled journeys',m.enrolledCurrent.size],['Awaiting franchise feedback',m.waiting.length],['Overdue feedback',m.overdue.length]]));
 const open=node('div','','nh-sales-stage-grid');for(const [label,n]of m.openStages){if(label==='Other / unknown'&&n===0)continue;const c=node('div','','nh-sales-stage');c.append(node('span',label),node('strong',count(n)));open.append(c)}target.append(open);
 if(m.pending.length>m.waiting.length)target.append(node('p',count(m.pending.length-m.waiting.length)+' additional feedback requests are scheduled but not yet awaiting an outcome.','nh-empty'));
 const notes=[];if(m.noJourney.size)notes.push(count(m.noJourney.size)+' canonical inquiries have no matched journey.');if(m.inactive.size)notes.push(count(m.inactive.size)+' inactive inquiry journeys excluded from the open pipeline.');if(m.merged)notes.push(count(m.merged)+' merged inquiry records are consolidated.');if(m.duplicates)notes.push(count(m.duplicates)+' additional journey records consolidated by inquiry.');if(m.unresolvedInquiry||m.unlinkedJourneys||m.skippedEvents)notes.push('Unresolved inquiry links: '+count(m.unresolvedInquiry)+' inquiries, '+count(m.unlinkedJourneys)+' journeys, '+count(m.skippedEvents)+' events.');if(m.missingEnrollDate)notes.push(count(m.missingEnrollDate)+' currently enrolled journeys have no recorded enrollment date.');if(m.cohortMismatch)notes.push('The API cohort and inquiry date calculation differ; verify the source dates.');
 if(notes.length)target.append(node('p',notes.join(' '),'nh-empty'));
 const trendHeading=heading('Monthly activity');target.append(trendHeading);
 const scroll=node('div','','nh-attendance-scroll'),table=node('table','','nh-attendance-table nh-sales-table'),thead=node('thead'),hr=node('tr'),labels=['Month','Inquiries','Booked inquiries','Completed inquiries','Ads enrollments','Student enrollments'];for(const label of labels)hr.append(node('th',label));thead.append(hr);table.append(thead);
 const body=node('tbody');for(const [month,r]of [...m.trend.entries()].reverse()){
  const label=new Intl.DateTimeFormat('en-PH',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z')),tr=node('tr');
  [label,count(r.inquiries.size),count(r.booked.size),count(r.completed.size),count(r.reported.size),count(r.students.size)].forEach((v,i)=>{const c=node('td',v);c.dataset.label=labels[i];tr.append(c)});body.append(tr)
 }table.append(body);scroll.append(table);target.append(scroll,node('p','A prospective family may have activity in more than one month. Monthly inquiry-activity counts are not added to calculate period-wide distinct counts.','nh-empty'));
}
