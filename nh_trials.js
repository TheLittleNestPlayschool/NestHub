// Branch appointment reporting. Writes remain in the shared Communications workflow.
const id=x=>Number(x)||0,ts=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
const kindFrom=x=>/visit/.test(x||'')?'School visit':/trial/.test(x||'')?'Free trial':'Appointment';
const day=x=>{if(!ts(x))return '';const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ts(x))).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const fmt=x=>ts(x)?new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(ts(x))):'—';
const words=x=>String(x||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())||'—';
const active=r=>['scheduled','awaiting_feedback'].includes(r.status);
const outcomeLabel={attended:'Attended',no_show:'No-show',cancelled:'Cancelled',rescheduled:'Rescheduled',reschedule:'Reschedule requested',enrolled:'Parent enrolled',interested:'Interested / deciding',not_interested:'Not interested'};
const eventOutcome={trial_completed:'attended',visit_completed:'attended',no_show:'no_show',trial_no_show:'no_show',visit_no_show:'no_show',cancelled:'cancelled',trial_cancelled:'cancelled',visit_cancelled:'cancelled',appointment_cancelled:'cancelled'};
export function validTrialList(d){return !!d&&id(d.franchise_id)>0&&/^\d{4}-\d{2}-\d{2}$/.test(d.today)&&['inquiries','journeys','events','requests','parent_forms','confirmations'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&typeof r==='object'&&id(r.id)>0))}
export function buildTrialList(d,now=Date.now()){
 const inquiries=new Map(d.inquiries.map(x=>[id(x.id),x])),journeys=new Map(d.journeys.map(x=>[id(x.id),x]));
 const canonical=new Map();
 for(const [key] of inquiries){let cur=key;const seen=new Set();while(inquiries.has(cur)&&!seen.has(cur)){seen.add(cur);const next=id(inquiries.get(cur).merged_into_inquiry_id);if(!next){canonical.set(key,cur);break}cur=next}}
 const all=new Map(),byJourney=new Map(),eventLinks=new Map();
 function make(j,date,kind,source){const key=j+':'+date;let row=all.get(key);if(!row){row={key,journeyId:j,date,kind,source,events:[],requests:[],confirmedAt:0,outcome:'',outcomeAt:0,superseded:false};all.set(key,row);const list=byJourney.get(j)||[];list.push(row);byJourney.set(j,list)}else {if(kind!=='Appointment')row.kind=kind;if(source==='Booking event')row.source=source}return row}
 function setOutcome(row,value,at){if(value==='attended')row.attendedEvidence=true;if(at>=row.outcomeAt){row.outcome=value;row.outcomeAt=at}}
 const eventTime=e=>ts(e.event_at)||ts(e.created_at);
 const events=[...d.events].sort((a,b)=>eventTime(a)-eventTime(b)||id(a.id)-id(b.id));
 let unmatchedOutcomes=0,unmatchedConfirmations=0,unmatchedEvents=0;
 for(const e of events){const j=id(e.ad_journey_id),date=ts(e.scheduled_for),t=e.event_type,at=eventTime(e);if(!j)continue;
 const existing=byJourney.get(j)||[];
 if(['trial_scheduled','visit_scheduled','rescheduled'].includes(t)&&date){
 let kind=kindFrom(t);if(t==='rescheduled'){const candidates=existing.filter(r=>!r.superseded&&!r.outcome);if(candidates.length===1&&candidates[0].date!==date){const previous=candidates[0];previous.superseded=true;previous.events.push(e);kind=previous.kind}else if(candidates.length>1){unmatchedEvents++}}
 const row=make(j,date,kind,'Booking event');if(t==='rescheduled'&&row.superseded){row.superseded=false;row.outcome='';row.outcomeAt=0}row.events.push(e);eventLinks.set(id(e.id),row);continue;
 }
 if(t==='franchise_notified'&&date){const row=make(j,date,'Appointment','Franchise notification');row.events.push(e);eventLinks.set(id(e.id),row);continue}
 if(date&&all.has(j+':'+date)){const row=all.get(j+':'+date);if(eventOutcome[t])setOutcome(row,eventOutcome[t],at);row.events.push(e);eventLinks.set(id(e.id),row);continue}
 if(eventOutcome[t]){const candidates=existing.filter(r=>!r.superseded&&!r.outcome);if(!date&&candidates.length===1){setOutcome(candidates[0],eventOutcome[t],at);candidates[0].events.push(e)}else unmatchedOutcomes++}
 }
 const requests=d.requests.filter(r=>/^(free_trial|visit)(_|$)/.test(r.request_type||''));
 for(const req of requests){const j=id(req.source_journey_id),date=ts(req.scheduled_at),linked=eventLinks.get(id(req.source_event_id));let row=date?all.get(j+':'+date):null;if(!row&&linked?.journeyId===j&&(!date||linked.date===date))row=linked;
 if(!row&&j&&date)row=make(j,date,kindFrom(req.request_type),'Feedback request');
 if(!row)continue;row.requests.push(req);if(row.kind==='Appointment')row.kind=kindFrom(req.request_type);
 if(['submitted','completed'].includes(req.status)&&req.response_outcome)setOutcome(row,req.response_outcome,ts(req.responded_at)||ts(req.processed_at));
 }
 for(const c of d.confirmations){const row=all.get(id(c.ad_journey_id)+':'+ts(c.scheduled_at));if(row)row.confirmedAt=Math.max(row.confirmedAt,ts(c.confirmed_at));else unmatchedConfirmations++}
 const forms=new Map();for(const f of d.parent_forms){const j=id(f.ad_journey_id),arr=forms.get(j)||[];arr.push(f);forms.set(j,arr)}
 const rows=[...all.values()];for(const r of rows){const j=journeys.get(r.journeyId),inquiry=inquiries.get(id(j?.ad_inquiry_id)),canonicalInquiry=inquiries.get(canonical.get(id(inquiry?.id)))||inquiry;
 const matching=(forms.get(r.journeyId)||[]).filter(f=>f.preferred_date===day(r.date)).sort((a,b)=>ts(b.submitted_at)-ts(a.submitted_at)||id(b.id)-id(a.id));
 const form=matching[0]||null;const latestRequest=[...r.requests].sort((a,b)=>id(b.id)-id(a.id))[0];r.child=form?.child_name||String(latestRequest?.title||'').replace(/^(free trial|school visit|visit|trial)\s*[—–:-]\s*/i,'');if(r.child===latestRequest?.title)r.child='';
 r.parent=form?.parent_name||canonicalInquiry?.facebook_name||inquiry?.facebook_name||'Unknown parent';r.age=form&&Number.isFinite(Number(form.age_years))?Number(form.age_years)+'y '+(Number(form.age_months)||0)+'m':'';
 r.reportedEnrollment=!!j?.enrolled;r.enrolledAt=ts(j?.enrolled_at);r.journeyStatus=j?.current_status||'';r.current=!!j&&!j.is_closed&&!j.is_dormant&&!j.enrolled&&inquiry?.is_active!==false;
 r.pending=r.requests.filter(active);r.overdue=r.pending.filter(q=>ts(q.due_at)>0&&ts(q.due_at)<now);r.feedback=r.overdue.length?'overdue':r.pending.length?'pending':r.requests.some(q=>['submitted','completed'].includes(q.status))?'submitted':r.requests.some(q=>q.status==='cancelled')?'cancelled':'none';
 r.state=r.superseded?'rescheduled':r.outcome?r.outcome:r.date>=now?(r.current?'upcoming':'unverified'):'unknown';
 }
 const requestRows=requests.filter(active).map(q=>{const row=all.get(id(q.source_journey_id)+':'+ts(q.scheduled_at));return {q,row,overdue:ts(q.due_at)>0&&ts(q.due_at)<now}});
 return {rows,requestRows,today:d.today,now,unmatchedOutcomes,unmatchedConfirmations,unmatchedEvents};
}
const node=(tag,cls,val)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(val!==undefined)e.textContent=val;return e};
const stateLabels={upcoming:'Upcoming',unknown:'Outcome not recorded',unverified:'Future booking — verify',...outcomeLabel};
const feedbackLabels={overdue:'Overdue',pending:'Pending',submitted:'Submitted',cancelled:'Cancelled',none:'No request'};
const isoOffset=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function bounds(today,preset){
 const year=Number(today.slice(0,4)),m=Number(today.slice(5,7)),monthStart=year+'-'+String(m).padStart(2,'0')+'-01';
 const date=(y,m,d)=>new Date(Date.UTC(y,m-1,d,12)).toISOString().slice(0,10);
 const q=Math.floor((m-1)/3)*3+1;
 if(preset==='today')return [today,today];if(preset==='next7')return [today,isoOffset(today,6)];if(preset==='month')return [monthStart,date(year,m+1,0)];if(preset==='lastmonth')return [date(year,m-1,1),date(year,m,0)];if(preset==='quarter')return [date(year,q,1),date(year,q+3,0)];if(preset==='year')return [year+'-01-01',year+'-12-31'];return ['',''];
}
export function renderTrialList(root,model,track=()=>{},openFeedback=()=>{}){
 root.replaceChildren();const queue=node('div','nh-trial-queue'),filters=node('div','nh-pipeline-filters nh-trial-filters'),stats=node('div','nh-attendance-summary nh-trial-stats'),count=node('p','nh-empty'),results=node('div','nh-trial-results'),pager=node('div','nh-pipeline-pager');
 const overdue=model.requestRows.filter(r=>r.overdue).length;const queueText=node('div');queueText.append(node('strong','',model.requestRows.length+' pending feedback request'+(model.requestRows.length===1?'':'s')),node('small','',overdue+' overdue · all dates'));
 const open=node('button','nh-trial-action','Open feedback requests');open.type='button';open.addEventListener('click',()=>{track('trial_feedback_queue_opened',{operation:'trial_list'});openFeedback()});queue.append(queueText,open);root.append(queue,filters,stats,count,results,pager);
 const field=(label,control)=>{const l=node('label');l.append(node('span','',label),control);filters.append(l);return control};
 const select=(label,opts,value)=>{const s=node('select');for(const [v,t]of opts){const o=node('option','',t);o.value=v;s.append(o)}s.value=value;return field(label,s)};
 const search=node('input');search.type='search';search.placeholder='Parent or child';field('Search',search);
 const period=select('Appointment period',[['all','All dates'],['today','Today'],['next7','Next 7 days'],['month','This month'],['lastmonth','Last month'],['quarter','This quarter'],['year','This year'],['custom','Custom range']],'all');
 const from=node('input');from.type='date';field('From',from);const to=node('input');to.type='date';field('Through',to);from.disabled=to.disabled=true;
 const type=select('Type',[['','All appointments'],['Free trial','Free trial'],['School visit','School visit'],['Appointment','Unspecified']],'');
 const state=select('Appointment status',[['','All statuses'],...Object.entries(stateLabels)],'');
 const feedback=select('Feedback',[['','All feedback'],...Object.entries(feedbackLabels)],'');
 const sort=select('Sort',[['priority','Needs attention first'],['date','Newest appointment'],['asc','Earliest appointment']],'priority');
 let page=0;const size=40;
 const detail=(label,value)=>{const d=node('div');d.append(node('span','',label),node('strong','',value));return d};
 function draw(){
 const matching=from.value&&to.value&&from.value>to.value?[]:model.rows.filter(r=>(!from.value||day(r.date)>=from.value)&&(!to.value||day(r.date)<=to.value));
 const q=search.value.trim().toLowerCase();
 const rows=matching.filter(r=>(!type.value||r.kind===type.value)&&(!state.value||r.state===state.value)&&(!feedback.value||r.feedback===feedback.value)&&(!q||(r.parent+' '+r.child).toLowerCase().includes(q)));
 const urgency=r=>r.overdue.length?0:r.pending.length?1:r.state==='upcoming'?2:3;
 rows.sort((a,b)=>sort.value==='asc'?a.date-b.date:sort.value==='date'?b.date-a.date:urgency(a)-urgency(b)||(urgency(a)<3?a.date-b.date:b.date-a.date));
 stats.replaceChildren();for(const [label,n]of [['Appointments',rows.length],['Upcoming',rows.filter(r=>r.state==='upcoming').length],['Confirmed',rows.filter(r=>r.confirmedAt&&!r.superseded).length],['Attended (recorded)',rows.filter(r=>r.attendedEvidence&&!r.superseded).length],['No-show',rows.filter(r=>r.state==='no_show').length],['Overdue requests',rows.reduce((n,r)=>n+r.overdue.length,0)]]){const b=node('div');b.append(node('span','',label),node('strong','',String(n)));stats.append(b)}
 const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);count.textContent=from.value&&to.value&&from.value>to.value?'Invalid date range.':rows.length+' appointment records'+(pages>1?' · Page '+(page+1)+' of '+pages:'');results.replaceChildren();pager.replaceChildren();
 if(!rows.length){results.append(node('p','nh-empty','No matching appointments.'));return}
 const head=node('div','nh-trial-row nh-pipeline-header');for(const h of ['Appointment','Family','Status','Feedback',''])head.append(node('span','',h));results.append(head);
 for(const r of rows.slice(page*size,(page+1)*size)){
 const item=node('details','nh-pipeline-item'),summary=node('summary','nh-trial-row'),date=node('div'),family=node('div'),stateCell=node('div'),feedbackCell=node('div');date.append(node('strong','',fmt(r.date)),node('small','',r.kind));family.append(node('strong','',r.child||r.parent));if(r.child)family.append(node('small','',r.parent));stateCell.append(node('strong','',stateLabels[r.state]||words(r.state)),node('small','',r.confirmedAt?'Parent confirmed':'Not confirmed'));feedbackCell.append(node('strong',r.feedback==='overdue'?'nh-trial-overdue':'',feedbackLabels[r.feedback]));if(r.pending.length)feedbackCell.append(node('small','',r.overdue.length?r.overdue.length+' overdue':'Awaiting response'));summary.append(date,family,stateCell,feedbackCell,node('span','nh-pipeline-chevron','›'));item.append(summary);
 const body=node('div','nh-pipeline-detail');body.append(detail('Booking source',r.source),detail('Parent confirmation',fmt(r.confirmedAt)),detail('Recorded outcome',outcomeLabel[r.outcome]||words(r.outcome)),detail('Attendance evidence',r.attendedEvidence?'Completion recorded':'No completion recorded'),detail('Journey status',words(r.journeyStatus)),detail('Enrollment reported in journey',r.reportedEnrollment?('Yes · '+fmt(r.enrolledAt)):'Not reported'));if(r.age)body.append(detail('Age on parent form',r.age));
 if(r.requests.length){const history=node('div','nh-pipeline-history');history.append(node('strong','','Feedback requests'));for(const req of r.requests){const line=node('div');line.append(node('span','',words(req.status)+' · '+(outcomeLabel[req.response_outcome]||words(req.response_outcome))),node('span','','Due: '+fmt(req.due_at)));history.append(line);if(req.response_notes){const notes=node('p','nh-trial-notes',req.response_notes);history.append(notes)}}body.append(history)}
 if(r.events.length){const history=node('div','nh-pipeline-history');history.append(node('strong','','Appointment history'));for(const e of [...r.events].reverse()){const line=node('div');line.append(node('span','',words(e.event_type)),node('span','',fmt(e.event_at||e.created_at)));history.append(line)}body.append(history)}
 item.append(body);item.addEventListener('toggle',()=>{if(item.open)track('trial_detail_opened',{operation:'trial_list'})});results.append(item);
 }
 if(pages>1){const p=node('button','','Previous'),n=node('button','','Next');p.type=n.type='button';p.disabled=page===0;n.disabled=page===pages-1;p.addEventListener('click',()=>{page--;draw()});n.addEventListener('click',()=>{page++;draw()});pager.append(p,n)}
 }
 period.addEventListener('change',()=>{const [f,t]=bounds(model.today,period.value);from.disabled=to.disabled=period.value!=='custom';from.value=f;to.value=t;page=0;track('report_period_changed',{operation:'trial_list',period:period.value});draw()});
 for(const [k,e]of [['from',from],['to',to],['type',type],['state',state],['feedback',feedback],['sort',sort]])e.addEventListener('change',()=>{page=0;track('report_filter_changed',{operation:'trial_list',filter:k});draw()});search.addEventListener('input',()=>{page=0;draw()});
 if(model.unmatchedConfirmations||model.unmatchedOutcomes||model.unmatchedEvents)root.append(node('p','nh-empty','Unmatched records: '+model.unmatchedConfirmations+' confirmations, '+model.unmatchedOutcomes+' outcomes, '+model.unmatchedEvents+' ambiguous reschedules. Not assumed to match an appointment.'));
 root.append(node('p','nh-empty','Only recorded attendance outcomes count as attended. Enrollment refers to the journey, not proof of attendance.'));
 draw();
}
