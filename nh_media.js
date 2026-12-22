/* NestHub parent experience: metadata only, no original photo or video URLs. */
const dateKey=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))?v:'';
const inside=(d,start,end)=>!!d&&d>=start&&d<=end;
const id=v=>Number.isInteger(v)&&v>0;
const stampDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'});
const uploadedOn=v=>{const d=new Date(typeof v==='string'&&/^\d+$/.test(v)?Number(v):v);if(v==null||v===0||v===''||!Number.isFinite(d.getTime()))return '';const p=Object.fromEntries(stampDate.formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const asMap=rows=>new Map(rows.map(r=>[r.id,r]));
const rowKey=(student,date)=>student+'|'+date;
const mediaKind=m=>m.media_kind==='image'?'image':m.media_kind==='video'?'video':'other';
const groupKey=m=>typeof m.media_group_id==='string'&&m.media_group_id.trim()?m.media_group_id.trim():null;
const add=(map,k,v)=>{if(!map.has(k))map.set(k,new Set());map.get(k).add(v)};
export function validMediaOverview(d){
 return id(d?.franchise_id)&&dateKey(d.range_start)&&dateKey(d.range_end)&&d.range_start<=d.range_end&&
 ['students','sessions','class_records','attendance','media','teachers'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&id(r.id)))&&
 d.class_records.every(r=>id(r.session_id)&&inside(dateKey(r.attendance_date),d.range_start,d.range_end))&&
 d.attendance.every(r=>id(r.student_id)&&r.attendance_status==='present'&&inside(dateKey(r.attendance_date),d.range_start,d.range_end))&&
 d.media.every(m=>typeof m.sharable==='boolean'||m.sharable==null);
}
export function mergeMediaOverview(parts,start,end){
 if(!parts.length||parts.some(d=>!validMediaOverview(d)||d.franchise_id!==parts[0].franchise_id))throw Error('Invalid media response');
 const keys=['students','sessions','class_records','attendance','media','teachers'],result={franchise_id:parts[0].franchise_id,range_start:start,range_end:end};
 for(const k of keys){const map=new Map();for(const part of parts)for(const r of part[k])map.set(r.id,r);result[k]=[...map.values()]}
 return result;
}
export function mediaSummary(data){
 const start=data.range_start,end=data.range_end,students=asMap(data.students),sessions=asMap(data.sessions),classes=asMap(data.class_records),teachers=asMap(data.teachers);
 const dateClasses=new Map();
 for(const c of classes.values()){if(!dateClasses.has(c.attendance_date))dateClasses.set(c.attendance_date,[]);dateClasses.get(c.attendance_date).push(c)}
 function resolveClass(ref,date,session){
  if(id(ref)){const c=classes.get(ref);return c&&(!date||date===c.attendance_date)?c:null}
  if(!date||!id(session))return null;const candidates=dateClasses.get(date)||[],exact=candidates.filter(c=>c.session_id===session);
  if(exact.length===1)return exact[0];if(exact.length>1)return null;
  const s=sessions.get(session);if(!s||!s.start_time_slot||!s.end_time_slot||!Array.isArray(s.scheduled_days)||!s.scheduled_days.length)return null;
  const same=candidates.filter(c=>{const t=sessions.get(c.session_id);return t&&t.start_time_slot===s.start_time_slot&&t.end_time_slot===s.end_time_slot&&Array.isArray(t.scheduled_days)&&s.scheduled_days.every(day=>t.scheduled_days.includes(day))});
  return same.length===1?same[0]:null;
 }
 const days=new Map(),classStats=new Map(),studentStats=new Map(),teacherStats=new Map();
 const stat=(map,k,label)=>{if(!map.has(k))map.set(k,{label,present:new Set(),covered:new Set(),associations:0,shared:0,groups:new Set(),imageGroups:new Set(),videoGroups:new Set(),ungrouped:0});return map.get(k)};
 const studentName=s=>String(s?.name||s?.preferred_name||'Unknown student');
 const className=c=>String(sessions.get(c?.session_id)?.name||'Recorded class #'+c.id);
 for(const c of classes.values())stat(classStats,c.id,className(c));
 for(const t of teachers.values())if(t.admin_type_id===4&&t.is_active)stat(teacherStats,t.id,[t.first_name,t.last_name].filter(Boolean).join(' '));
 const visits=new Set(),coveredVisits=new Set(),attending=new Set(),coveredStudents=new Set(),mediaOnly=new Set(),classPresent=new Map(),classCovered=new Map();
 let unresolvedAttendance=0;
 for(const a of data.attendance){
  if(!students.has(a.student_id)||!inside(a.attendance_date,start,end))continue;
  const k=rowKey(a.student_id,a.attendance_date);visits.add(k);attending.add(a.student_id);
  stat(days,a.attendance_date,a.attendance_date).present.add(k);
  stat(studentStats,a.student_id,studentName(students.get(a.student_id))).present.add(k);
  const c=resolveClass(a.session_attendance_id,a.attendance_date,a.scheduled_session_id);
  if(c){stat(classStats,c.id,className(c)).present.add(a.student_id);add(classPresent,c.id,a.student_id)}else unresolvedAttendance++;
 }
 const uploads=new Map(),uploadGroups=new Set(),imageGroups=new Set(),videoGroups=new Set(),otherGroups=new Set();let associations=0,shared=0,notShared=0,unknownShare=0,ungrouped=0,unmatchedMedia=0;
 const uploadRows=data.media.filter(m=>inside(uploadedOn(m.created_at),start,end));
 for(const m of uploadRows){associations++;if(m.sharable===true)shared++;else if(m.sharable===false)notShared++;else unknownShare++;
  const g=groupKey(m),kind=mediaKind(m);
  const staff=teachers.get(m.teacher),label=staff?([staff.first_name,staff.last_name].filter(Boolean).join(' ')||'Staff #'+staff.id)+(staff.admin_type_id===4?'':' (other staff)'):'Unlinked staff';
  const t=stat(teacherStats,staff?staff.id:0,label);t.associations++;if(m.sharable===true)t.shared++;
  if(!g){ungrouped++;t.ungrouped++;continue}
  uploadGroups.add(g);if(!uploads.has(g))uploads.set(g,new Set());uploads.get(g).add(kind);
  t.groups.add(g);if(kind==='image')t.imageGroups.add(g);if(kind==='video')t.videoGroups.add(g);
 }
 for(const [g,kinds] of uploads){if(kinds.size===1&&kinds.has('image'))imageGroups.add(g);else if(kinds.size===1&&kinds.has('video'))videoGroups.add(g);else otherGroups.add(g)}
 for(const m of data.media){
  // Linked class date takes precedence when present. A missing/invalid explicit link cannot be assigned to a class by guesswork.
  const linked=id(m.session_attendance_id)?classes.get(m.session_attendance_id):null;
  const day=linked?.attendance_date||dateKey(m.session_date);
  if(!inside(day,start,end)||!students.has(m.student))continue;
  const st=stat(studentStats,m.student,studentName(students.get(m.student)));
  st.associations++;if(m.sharable!==true)continue;st.shared++;
  if(!attending.has(m.student))mediaOnly.add(m.student);
  const k=rowKey(m.student,day);
  if(visits.has(k)){
   coveredVisits.add(k);coveredStudents.add(m.student);st.covered.add(k);stat(days,day,day).covered.add(k);
   const c=resolveClass(m.session_attendance_id,day,m.session);
   if(c&&classPresent.get(c.id)?.has(m.student)){stat(classStats,c.id,className(c)).covered.add(m.student);add(classCovered,c.id,m.student)}
   else unmatchedMedia++;
  }
 }
 return {start,end,visits,coveredVisits,attending,coveredStudents,mediaOnly,days,classStats,studentStats,teacherStats,classes,sessions,students,associations,shared,notShared,unknownShare,ungrouped,uploadGroups,imageGroups,videoGroups,otherGroups,unresolvedAttendance,unmatchedMedia};
}
export function renderMediaOverview(target,model,track=()=>{}){
 const m=model,node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=String(t);if(cls)e.className=cls;return e};
 const count=n=>new Intl.NumberFormat('en-PH').format(n),pct=(a,b)=>b?Math.round(100*a/b)+'%':'—',fmt=d=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 target.replaceChildren();target.append(node('p',fmt(m.start)+' – '+fmt(m.end),'nh-student-summary'));
 const summary=node('div','','nh-attendance-summary nh-media-stats');
 for(const [label,value] of [['Attending children',count(m.attending.size)],['Children with media',count(m.coveredStudents.size)+' / '+count(m.attending.size)],['Attendance-day coverage',pct(m.coveredVisits.size,m.visits.size)],['Attended days without media',count(m.visits.size-m.coveredVisits.size)],['Photo upload groups',count(m.imageGroups.size)],['Video upload groups',count(m.videoGroups.size)],['Media associations uploaded',count(m.associations)],['Shareable associations uploaded',count(m.shared)]]){
  const box=node('div');box.append(node('small',label),node('strong',value));summary.append(box);
 }
 target.append(summary,node('p','Coverage counts recorded student attendance days with at least one shareable classroom media record dated that day. Uploads use upload date, not class date. Shareable does not mean viewed by a parent.','nh-empty'));
 const notes=[];if(m.notShared||m.unknownShare)notes.push(count(m.notShared)+' not shareable; '+count(m.unknownShare)+' unknown sharing status.');if(m.ungrouped)notes.push(count(m.ungrouped)+' associations have no upload group and are excluded from group totals.');if(m.otherGroups.size)notes.push(count(m.otherGroups.size)+' upload groups have an unknown or mixed media kind.');if(m.mediaOnly.size)notes.push(count(m.mediaOnly.size)+' children have dated media but no recorded present attendance in this period.');if(m.unresolvedAttendance||m.unmatchedMedia)notes.push('Class breakdown has '+count(m.unresolvedAttendance)+' unmatched present records and '+count(m.unmatchedMedia)+' shared media associations without a matching attended class. Day coverage is reported separately.');
 if(notes.length)target.append(node('p',notes.join(' '),'nh-empty'));
 const filters=node('div','','nh-student-filters nh-media-filters'),view=node('select'),filter=node('select'),search=node('input');
 function label(t,el){const l=node('label','','nh-student-filter');l.append(node('span',t),el);return l}
 for(const [v,t]of [['student','By student'],['day','By date'],['class','By recorded class'],['teacher','By teacher / staff']]){const o=node('option',t);o.value=v;view.append(o)}view.value='student';
 for(const [v,t]of [['all','All recorded'],['missing','Missing media'],['full','Fully covered']]){const o=node('option',t);o.value=v;filter.append(o)}filter.value='all';
 search.type='search';search.placeholder='Search students';search.autocomplete='off';
 const filterLabel=label('Coverage',filter),searchLabel=label('Student search',search);filters.append(label('Breakdown',view),filterLabel,searchLabel);target.append(filters);
 const list=node('div','','nh-media-list');target.append(list);let limit=40;
 function render(){
  list.replaceChildren();const isTeacher=view.value==='teacher',isStudent=view.value==='student',isClass=view.value==='class';
  filterLabel.hidden=isTeacher;searchLabel.hidden=!isStudent;
  let rows,labels,values;
  if(isTeacher){rows=[...m.teacherStats.values()].sort((a,b)=>a.label.localeCompare(b.label));labels=['Teacher / staff','Upload groups','Photo groups','Video groups','Associations','Shareable'];values=r=>[r.label,count(r.groups.size),count(r.imageGroups.size),count(r.videoGroups.size),count(r.associations),count(r.shared)]}
  else {
   if(isStudent){rows=[...m.studentStats.entries()].filter(([,r])=>r.present.size>0).map(([key,r])=>({...r,key})).sort((a,b)=>a.label.localeCompare(b.label));const q=search.value.trim().toLowerCase();rows=rows.filter(r=>!q||r.label.toLowerCase().includes(q)||String(m.students.get(r.key)?.preferred_name||'').toLowerCase().includes(q));labels=['Student','Attended days','With media','Without media','Coverage','Dated shareable'];values=r=>[r.label,count(r.present.size),count(r.covered.size),count(r.present.size-r.covered.size),pct(r.covered.size,r.present.size),count(r.shared)]}
   else if(isClass){rows=[...m.classStats.entries()].map(([key,r])=>({...r,key,date:m.classes.get(key).attendance_date})).sort((a,b)=>b.date.localeCompare(a.date)||a.label.localeCompare(b.label));labels=['Date','Class','Present','With media','Without media','Coverage'];values=r=>[fmt(r.date),r.label,count(r.present.size),count(r.covered.size),count(r.present.size-r.covered.size),pct(r.covered.size,r.present.size)]}
   else{rows=[...m.days.values()].sort((a,b)=>b.label.localeCompare(a.label));labels=['Date','Attended','With media','Without media','Coverage'];values=r=>[fmt(r.label),count(r.present.size),count(r.covered.size),count(r.present.size-r.covered.size),pct(r.covered.size,r.present.size)]}
   rows=rows.filter(r=>filter.value==='all'||(filter.value==='missing'?r.present.size>r.covered.size:r.present.size>0&&r.present.size===r.covered.size));
  }
  list.append(node('p',count(rows.length)+' records','nh-student-result-count'));
  if(!rows.length){list.append(node('p','No matching recorded data for this period.','nh-empty'));return}
  const scroll=node('div','','nh-attendance-scroll'),table=node('table','','nh-attendance-table nh-media-table'),head=node('thead'),headRow=node('tr');table.setAttribute('aria-label','Media coverage by '+view.value);for(const v of labels)headRow.append(node('th',v));head.append(headRow);table.append(head);
  const body=node('tbody');for(const r of rows.slice(0,limit)){const tr=node('tr');values(r).forEach((v,i)=>{const td=node('td',v);td.dataset.label=labels[i];tr.append(td)});body.append(tr)}table.append(body);scroll.append(table);list.append(scroll);
  if(rows.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=40;track('media_list_more');render()});list.append(more)}
 }
 view.addEventListener('change',()=>{limit=40;track('media_view_changed',{filter:view.value});render()});filter.addEventListener('change',()=>{limit=40;track('media_coverage_filter',{filter:filter.value});render()});search.addEventListener('input',()=>{limit=40;render()});search.addEventListener('change',()=>track('media_search_used'));render();
}
