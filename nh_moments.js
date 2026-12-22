/* NestHub: read-only special moments report. Never send observation text or record IDs to usage tracking. */
const positive=v=>Number.isInteger(v)&&v>0;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v?v:'';
const inRange=(v,start,end)=>!!date(v)&&v>=start&&v<=end;
const manila=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'});
const timestampDay=v=>{if(v==null||v===''||v===0)return '';const d=new Date(typeof v==='string'&&/^\d+$/.test(v)?Number(v):v);if(!Number.isFinite(d.getTime()))return '';const p=Object.fromEntries(manila.formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const keys=['students','sessions','class_records','moments','teachers','staff_accounts'];
const byId=rows=>new Map(rows.map(r=>[r.id,r]));
const clean=v=>typeof v==='string'?v.trim():'';
const studentName=s=>clean(s?.name)||clean(s?.preferred_name)||'Unlinked student';
const staffName=t=>[clean(t?.first_name),clean(t?.last_name)].filter(Boolean).join(' ')||'Unnamed staff';
export function validMomentsOverview(d){
 return positive(d?.franchise_id)&&date(d.range_start)&&date(d.range_end)&&d.range_start<=d.range_end&&
 keys.every(k=>Array.isArray(d[k])&&d[k].every(x=>x&&positive(x.id)))&&
 d.class_records.every(c=>positive(c.session_id)&&inRange(c.attendance_date,d.range_start,d.range_end))&&
 d.moments.every(m=>positive(m.student_id)&&m.is_active===true&&(m.moment==null||typeof m.moment==='string'));
}
export function mergeMomentsOverview(parts,start,end){
 if(!parts.length||parts.some(d=>!validMomentsOverview(d)||d.franchise_id!==parts[0].franchise_id))throw Error('Invalid special moments response');
 const result={franchise_id:parts[0].franchise_id,range_start:start,range_end:end};
 for(const k of keys){const map=new Map();for(const d of parts)for(const r of d[k])map.set(r.id,r);result[k]=[...map.values()]}
 return result;
}
export function momentsSummary(data){
 const students=byId(data.students),sessions=byId(data.sessions),classes=byId(data.class_records),teachers=byId(data.teachers),accounts=byId(data.staff_accounts);
 const records=[],children=new Set(),contributors=new Set(),contributions=new Map();let undated=0,unlinked=0,recordedDateCount=0;
 for(const t of teachers.values())if(t.admin_type_id===4&&t.is_active===true)contributions.set(t.id,{id:t.id,name:staffName(t),role:'Teacher',count:0,students:new Set()});
 for(const m of data.moments){
  if(m.is_active!==true||!students.has(m.student_id))continue;
  const linked=classes.get(m.session_attendance_id),sessionDay=date(linked?.attendance_date)||date(m.session_date),created=timestampDay(m.created_at),day=sessionDay||created;
  if(!day){undated++;continue}if(!inRange(day,data.range_start,data.range_end))continue;
  const student=students.get(m.student_id),teacher=teachers.get(accounts.get(m.user_id)?.teacher_id),session=sessions.get(linked?.session_id??m.session_id);
  const teacherId=teacher?.id??0,sessionId=session?.id??0,role=teacher?.admin_type_id===4?'Teacher':teacher?'Other staff':'Unlinked';
  const name=teacher?staffName(teacher):'Unlinked staff',recordedOnly=!sessionDay;
  const r={id:m.id,studentId:student.id,studentName:studentName(student),preferredName:clean(student.preferred_name),active:student.is_active===true,teacherId,teacherName:name,role,sessionId,sessionName:session?(clean(session.name)||'Unnamed schedule'):'Unlinked schedule',day,recordedOnly,created,moment:clean(m.moment)};
  records.push(r);children.add(student.id);if(teacher)contributors.add(teacher.id);else unlinked++;if(recordedOnly)recordedDateCount++;
  if(!contributions.has(teacherId))contributions.set(teacherId,{id:teacherId,name,role,count:0,students:new Set()});
  const c=contributions.get(teacherId);c.count++;c.students.add(student.id);
 }
 records.sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id);
 return {start:data.range_start,end:data.range_end,records,children,contributors,contributions:[...contributions.values()].sort((a,b)=>a.name.localeCompare(b.name)),undated,unlinked,recordedDateCount};
}
export function renderMomentsOverview(target,model,track=()=>{}){
 const node=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=String(t);if(cls)e.className=cls;return e};
 const count=n=>new Intl.NumberFormat('en-PH').format(n);
 const fmt=d=>d?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'—';
 target.replaceChildren();target.append(node('p',fmt(model.start)+' – '+fmt(model.end),'nh-student-summary'));
 const summary=node('div','','nh-attendance-summary nh-moments-stats');
 for(const [label,value]of [['Special moments',model.records.length],['Children with moments',model.children.size],['Staff contributors',model.contributors.size],['Unlinked creators',model.unlinked]]){const box=node('div');box.append(node('small',label),node('strong',count(value)));summary.append(box)}
 target.append(summary,node('p','Individual observations recorded in NestGuide. No minimum number of moments is expected per attendance day.','nh-empty'));
 if(model.recordedDateCount||model.undated)target.append(node('p',count(model.recordedDateCount)+' records use the date entered because the class date is unavailable.'+(model.undated?' '+count(model.undated)+' undated records excluded.':''),'nh-empty'));
 if(model.contributions.length){
  const heading=node('h3','Contributions by staff','nh-moments-subheading'),scroll=node('div','','nh-attendance-scroll'),table=node('table','','nh-attendance-table nh-moments-staff'),head=node('thead'),hr=node('tr');
  const labels=['Staff member','Moments','Children'];for(const label of labels)hr.append(node('th',label));head.append(hr);table.append(head);
  const body=node('tbody');
  for(const c of model.contributions){const tr=node('tr');[c.name+(c.role==='Other staff'?' • Other staff':''),count(c.count),count(c.students.size)].forEach((v,i)=>{const td=node('td',v);td.dataset.label=labels[i];tr.append(td)});body.append(tr)}
  table.append(body);scroll.append(table);target.append(heading,scroll)
 }
 if(!model.records.length){target.append(node('p','No special moments recorded for this period. Choose another date range to view earlier observations.','nh-empty nh-moments-empty'));return}
 const filters=node('div','','nh-student-filters nh-moments-filters'),search=node('input'),day=node('input'),teacher=node('select'),session=node('select');
 const label=(t,el)=>{const l=node('label','','nh-student-filter');l.append(node('span',t),el);return l};
 function choices(el,items){for(const [v,t] of items){const o=node('option',t);o.value=v;el.append(o)}el.value='all'}
 search.type='search';search.placeholder='Search student';search.autocomplete='off';day.type='date';day.min=model.start;day.max=model.end;
 const opts=(key,labelKey)=>[...new Map(model.records.map(r=>[r[key],r[labelKey]])).entries()].sort((a,b)=>a[1].localeCompare(b[1])).map(([v,t])=>[String(v),t]);
 choices(teacher,[['all','All staff'],...opts('teacherId','teacherName')]);choices(session,[['all','All schedules'],...opts('sessionId','sessionName')]);
 filters.append(label('Student',search),label('Date',day),label('Staff',teacher),label('Class',session));target.append(filters);
 const list=node('div','','nh-moments-list');target.append(list);let limit=40;
 function render(){
  list.replaceChildren();const term=search.value.trim().toLowerCase();
  const rows=model.records.filter(r=>(!term||r.studentName.toLowerCase().includes(term)||r.preferredName.toLowerCase().includes(term))&&(!day.value||r.day===day.value)&&(teacher.value==='all'||String(r.teacherId)===teacher.value)&&(session.value==='all'||String(r.sessionId)===session.value));
  list.append(node('p',count(rows.length)+' moment'+(rows.length===1?'':'s')+' found','nh-student-result-count'));
  if(!rows.length){list.append(node('p','No matching special moments.','nh-empty'));return}
  for(const r of rows.slice(0,limit)){
   const details=node('details','','nh-curriculum-record nh-moment-record'),row=node('summary','','nh-moment-row'),name=node('div','','nh-moment-name');
   name.append(node('strong',r.studentName));if(!r.active)name.append(node('small','Inactive student','nh-attendance-muted'));row.append(name,node('span',fmt(r.day)+(r.recordedOnly?' (entered)':''),'nh-moment-date'),node('span',r.teacherName,'nh-moment-staff-name'),node('span','›','nh-curriculum-chevron'));details.append(row);
   const body=node('div','','nh-curriculum-detail nh-moment-detail');
   body.append(node('p',r.sessionName+' · '+r.role,'nh-attendance-muted'),node('p',r.moment||'Observation text unavailable.','nh-moment-text'));
   if(r.created&&r.created!==r.day)body.append(node('small','Entered '+fmt(r.created),'nh-attendance-muted'));details.append(body);
   details.addEventListener('toggle',()=>{if(details.open)track('moment_opened')});list.append(details)
  }
  if(rows.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=40;track('moments_list_more');render()});list.append(more)}
 }
 for(const [el,type]of [[day,'date'],[teacher,'staff'],[session,'schedule']])el.addEventListener('change',()=>{limit=40;track('moments_filter_changed',{filter:type});render()});
 search.addEventListener('input',()=>{limit=40;render()});search.addEventListener('change',()=>track('moments_search_used'));render();
}
