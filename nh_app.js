import{LOGIN_ENDPOINT,signInNestHub,readNestHubSession,clearNestHubSession}from'./nh_auth.js';
import {createNestHubShell,validAttendanceOverview,renderAttendanceOverview,validCurriculumOverview,renderCurriculumOverview,validClassroomExperiences,renderClassroomExperiences,renderReportPeriodSelector,manilaReportToday,splitReportRange,validDevelopmentOverview,renderDevelopmentOverview} from './nh_shell.js?v=27';
import {validStudentList,validStudentDetail,renderStudentDirectory} from './nh_students.js?v=2';
import {validFamilyList,renderFamilyDirectory} from './nh_families.js?v=1';
import {validTeacherList,validTeacherDetail,renderTeacherDirectory} from './nh_teachers.js?v=3';
import {startUsage,usageEvent,endUsage} from './nh_usage.js?v=1';
import {validMediaOverview,mergeMediaOverview,mediaSummary,renderMediaOverview} from './nh_media.js?v=1';
import {validMomentsOverview,mergeMomentsOverview,momentsSummary,renderMomentsOverview} from './nh_moments.js?v=1';
import {validParentFeedback,feedbackModel,renderParentFeedback} from './nh_feedback.js?v=1';
import {validParentEngagement,mergeParentEngagement,parentEngagementSummary,renderParentEngagement} from './nh_engagement.js?v=1';
import {validFranchiseDetail,franchiseDetailModel,renderFranchiseDetail,validFranchiseDocuments,franchiseDocumentUrl,renderFranchiseDocuments} from './nh_franchise.js?v=2';
import {validCollectionsOverview,buildCollectionsOverview,renderCollections} from './nh_collections.js?v=1';
import {validServiceOverview,buildServiceOverview,renderServiceOverview} from './nh_service.js?v=1';
import {validTrialList,buildTrialList,renderTrialList} from './nh_trials.js?v=1';
import {validSalesPipeline,buildSalesPipeline,renderSalesPipeline} from './nh_pipeline.js?v=1';
import {validSalesOverview,salesOverviewSummary,renderSalesOverview} from './nh_sales.js?v=1';
/*   NestHub login and mobile franchise workspace*/
const $=id=>document.getElementById(id);
const loginView=$('loginView'),homeView=$('homeView'),form=$('loginForm'),button=$('signInButton'),message=$('loginMessage');
const drafts={roster:'',update:''};let kind='update',submitting=false;
const ROSTER_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_roster_submit';
const CONTEXT_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_get_context';
const SESSION_OVERVIEW_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_session_overview';
const DASHBOARD_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_dashboard';
const CALENDAR_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_session_calendar';
let calendarRequest=0,calendarData=null;
const dayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const calTodayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const calTodayFields=Object.fromEntries(calTodayParts.map(p=>[p.type,p.value]));
const calToday=new Date(Number(calTodayFields.year),Number(calTodayFields.month)-1,Number(calTodayFields.day),12);
function calendarKey(date){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
function calendarAnchor(){const d=new Date(calToday);d.setDate(d.getDate()-d.getDay());return d}
function calendarDate(offset){const d=calendarAnchor();d.setDate(d.getDate()+offset);return d}
function calendarDateKey(value){if(typeof value==='number'){const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toISOString().slice(0,10)}return String(value||'').slice(0,10)}
function calendarSessionsOn(date){const eligible=(calendarData?.sessions||[]).filter(s=>s.is_active===true&&s.display===true&&Array.isArray(s.scheduled_days)&&s.scheduled_days.some(day=>String(day).toLowerCase()===dayNames[date.getDay()].toLowerCase()));
eligible.sort((a,b)=>(String(b.description||'').toLowerCase()==='full session')-(String(a.description||'').toLowerCase()==='full session')||(b.scheduled_days?.length||0)-(a.scheduled_days?.length||0));
const unique=new Map();for(const s of eligible){const slot=String(s.start_time_slot)+'|'+String(s.end_time_slot);if(!unique.has(slot))unique.set(slot,s)}
return [...unique.values()].sort((a,b)=>String(a.start_time_slot).localeCompare(String(b.start_time_slot)))}
function renderCalendar(){
if(!calendarData)return;
const first=calendarDate(0),last=calendarDate(20);
$('nhCalendarRange').textContent=first.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' – '+last.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const records=new Map();for(const r of calendarData.calendar_records){records.set(calendarDateKey(r.calendar_date)+'|'+r.session_id,r)}
const grid=$('nhCalendarGrid');grid.replaceChildren();
for(let w=0;w<3;w++){const row=document.createElement('div');row.className='nh-cal-row';
for(let i=0;i<7;i++){const d=calendarDate(w*7+i),dateKey=calendarKey(d),ss=calendarSessionsOn(d),isToday=dateKey===calendarKey(calToday),cell=document.createElement('div');
const allClosed=ss.length&&ss.every(s=>records.get(dateKey+'|'+s.id)?.is_closed===true);
cell.className='nh-cal-day'+(isToday?' today':'')+(!ss.length||allClosed?' closed':'');
const num=document.createElement('div');num.className='nh-cal-day-num';num.textContent=d.getDate()===1?d.toLocaleDateString('en-US',{month:'short',day:'numeric'}):String(d.getDate());cell.append(num);
if(!ss.length){const closed=document.createElement('div');closed.className='nh-cal-closed';closed.textContent='Closed';cell.append(closed)}
else{
const headings=document.createElement('div');headings.className='nh-cal-headings';for(const value of ['Time','E','M','T','O']){const label=document.createElement('span');label.textContent=value;headings.append(label)}cell.append(headings);
for(const s of ss){const r=records.get(dateKey+'|'+s.id),closed=r?.is_closed===true,regular=r?.regular_count==null?null:Number(r.regular_count),makeup=r?.makeup_count==null?null:Number(r.makeup_count),trial=r?.trial_count==null?null:Number(r.trial_count),capacity=Number(s.max_students);
const known=regular!==null&&Number.isFinite(regular),total=known?regular+(makeup??0)+(trial??0):null;
const open=closed?'×':total===null||!Number.isFinite(capacity)?'—':Math.max(0,capacity-total);
const values=[String(s.start_time_slot||'').slice(0,5),known?regular:'—',r?(makeup??'—'):'—',r?(trial??'—'):'—',open];
const line=document.createElement('div');line.className='nh-cal-line';line.title=(s.name||'Class')+' · '+values[0]+'–'+String(s.end_time_slot||'').slice(0,5)+' · Enrolled '+values[1]+' · Makeup '+values[2]+' · Free trial '+values[3]+' · Open '+values[4];
values.forEach((value,idx)=>{const part=document.createElement('span');part.textContent=String(value);if(idx>0)part.className='nh-number';if(idx===4)part.className+=' nh-open '+(value==='—'?'unknown':value==='×'||value===0?'full':'ok');line.append(part)});cell.append(line)}
}row.append(cell)}
grid.append(row)}
}
async function loadCalendar(){
const session=readNestHubSession();if(!session?.token)return;
const request=++calendarRequest;calendarData=null;$('nhCalendarGrid').replaceChildren();$('nhCalendarStatus').textContent='Loading calendar…';
const params=new URLSearchParams({start_date:calendarKey(calendarDate(0)),end_date:calendarKey(calendarDate(20))});
try{const res=await fetch(CALENDAR_ENDPOINT+'?'+params,{headers:{Accept:'application/json',Authorization:'Bearer '+session.token}});const data=await res.json().catch(()=>({}));
if(!res.ok)throw new Error(data.message||data.error||'Calendar request failed');if(!Array.isArray(data.sessions)||!Array.isArray(data.calendar_records))throw new Error('Unexpected calendar response');if(request!==calendarRequest||!readNestHubSession()?.token)return;
usageEvent('report_loaded',{operation:'calendar'});calendarData=data;$('nhCalendarStatus').textContent=data.calendar_records.length?'':'Counts not yet updated for this period. Missing values are marked —.';renderCalendar();
const scroll=$('nhCalendarScroll');if(scroll.scrollWidth>scroll.clientWidth){const todayColumn=calToday.getDay(),dayWidth=scroll.scrollWidth/7;scroll.scrollLeft=Math.max(0,(todayColumn-1)*dayWidth)}else scroll.scrollLeft=0;
}catch(error){if(request===calendarRequest){usageEvent('api_failed',{operation:'calendar'});$('nhCalendarStatus').textContent='Unable to load calendar: '+(error?.message||'Unknown error')}}}
let teacherListRequest=0;
const TEACHER_LIST_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_teacher_list';
async function loadTeacherList(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++teacherListRequest;
const current=()=>seq===teacherListRequest&&readNestHubSession()?.token===token;
renderTeacherDirectory($('nhTeacherDirectory'),'loading');
try{
const res=await fetch(TEACHER_LIST_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validTeacherList(data))throw new Error('Invalid teacher directory response');
if(current()){usageEvent('report_loaded',{operation:'teacher_list'});renderTeacherDirectory($('nhTeacherDirectory'),'ready',data,usageEvent,async(id,signal)=>{
try{
const url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_teacher_detail');url.searchParams.set('teacher_id',String(id));
const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal});
const detail=await res.json().catch(()=>null);
if(!current()||signal.aborted)throw new Error('Profile closed');
if(!res.ok||!validTeacherDetail(detail,id))throw new Error('Invalid teacher detail');
usageEvent('report_loaded',{operation:'teacher_detail'});return detail;
}catch(error){if(current()&&!signal.aborted)usageEvent('api_failed',{operation:'teacher_detail'});throw error}
})}
}catch(error){if(current()){usageEvent('api_failed',{operation:'teacher_list'});renderTeacherDirectory($('nhTeacherDirectory'),'error');console.warn('NestHub teachers unavailable')}}
}
let familyListRequest=0;
const FAMILY_LIST_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_family_list';
async function loadFamilyList(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++familyListRequest;
const current=()=>seq===familyListRequest&&readNestHubSession()?.token===token;
renderFamilyDirectory($('nhFamilyDirectory'),'loading');
try{
const res=await fetch(FAMILY_LIST_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validFamilyList(data))throw new Error('Invalid family directory response');
if(current()){usageEvent('report_loaded',{operation:'family_list'});renderFamilyDirectory($('nhFamilyDirectory'),'ready',data,usageEvent)}
}catch(error){if(current()){usageEvent('api_failed',{operation:'family_list'});renderFamilyDirectory($('nhFamilyDirectory'),'error');console.warn('NestHub families unavailable')}}
}
let studentListRequest=0;
const STUDENT_LIST_ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_student_list';
async function loadStudentList(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++studentListRequest;
const current=()=>seq===studentListRequest&&readNestHubSession()?.token===token;
renderStudentDirectory($('nhStudentDirectory'),'loading');
try{
const res=await fetch(STUDENT_LIST_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validStudentList(data))throw new Error('Invalid student directory response');
if(current()){usageEvent('report_loaded',{operation:'student_list'});renderStudentDirectory($('nhStudentDirectory'),'ready',data,usageEvent,async(id,signal)=>{
try{
const url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_student_detail');url.searchParams.set('student_id',String(id));
const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal});
const detail=await res.json().catch(()=>null);
if(!current()||signal.aborted)throw new Error('Profile closed');
if(!res.ok||!validStudentDetail(detail,id))throw new Error('Invalid profile response');
usageEvent('report_loaded',{operation:'student_detail'});return detail;
}catch(error){if(current()&&!signal.aborted)usageEvent('api_failed',{operation:'student_detail'});throw error}
})}
}catch(error){if(current()){usageEvent('api_failed',{operation:'student_list'});renderStudentDirectory($('nhStudentDirectory'),'error');console.warn('NestHub students unavailable')}}
}
let franchiseRequest=0,franchiseController=null;
function cancelFranchiseRequest(){franchiseRequest++;franchiseController?.abort();franchiseController=null}
async function loadFranchiseDetail(tab){
 const session=readNestHubSession(),token=session?.token,target=$('nhFranchiseDetail');if(!token||!target)return;
 cancelFranchiseRequest();const seq=franchiseRequest,controller=new AbortController();franchiseController=controller;
 const current=()=>seq===franchiseRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 const documents=tab==='Documents',operation='franchise_'+tab.toLowerCase().replace(/ /g,'_');
 const base='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/';
 const get=async path=>{const res=await fetch(base+path,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});const d=await res.json().catch(()=>null);if(!res.ok)throw Error('Request failed');return d};
 target.textContent=documents?'Loading documents…':'Loading franchise information…';
 try{
  const d=await get(documents?'nh_franchise_documents':'nh_franchise_detail');if(!current())return;
  const expected=Number(session?.user?.franchise_id)||0;
  if(!(documents?validFranchiseDocuments(d):validFranchiseDetail(d))||(expected>0&&Number(d.franchise_id)!==expected))throw Error('Invalid franchise response');
  if(documents){
   renderFranchiseDocuments(target,d,async(source,formId,filename)=>{
    if(!current())throw Error('Screen closed');
    const params=new URLSearchParams({source,form_id:String(formId)});
    const result=await get('nh_franchise_document_download?'+params);
    if(!current())throw Error('Screen closed');
    return franchiseDocumentUrl(result,filename);
   },usageEvent,current);
  }else renderFranchiseDetail(target,franchiseDetailModel(d),tab,usageEvent);
  usageEvent('report_loaded',{operation});
 }catch(error){if(current()){usageEvent('api_failed',{operation});target.textContent=documents?'Unable to load documents. ':'Unable to load franchise information. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.addEventListener('click',()=>loadFranchiseDetail(tab));target.append(retry)}}
}

let collectionsRequest=0,collectionsController=null;
function cancelCollectionsRequest(){collectionsRequest++;collectionsController?.abort();collectionsController=null}
async function loadCollections(tab){
 const token=readNestHubSession()?.token,target=$('nhCollections');if(!token||!target)return;
 cancelCollectionsRequest();const seq=collectionsRequest,controller=new AbortController();collectionsController=controller;
 const current=()=>seq===collectionsRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 target.textContent='Loading tuition and collections…';
 try{
  const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_collections_overview',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
  const d=await res.json().catch(()=>null);if(!current())return;
  if(!res.ok||!validCollectionsOverview(d))throw Error('Invalid collections response');
  renderCollections(target,buildCollectionsOverview(d),tab,renderReportPeriodSelector,usageEvent);usageEvent('report_loaded',{operation:'collections_'+tab.toLowerCase()});
 }catch(error){if(current()){usageEvent('api_failed',{operation:'collections_'+tab.toLowerCase()});target.textContent='Unable to load collections. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.addEventListener('click',()=>loadCollections(tab));target.append(retry)}}finally{if(current())collectionsController=null}
}
let serviceRequest=0,serviceController=null;
function cancelServiceRequest(){serviceRequest++;serviceController?.abort();serviceController=null}
async function loadServiceOverview(){
 const token=readNestHubSession()?.token,target=$('nhServiceOverview');if(!token||!target)return;
 cancelServiceRequest();const seq=serviceRequest,controller=new AbortController();serviceController=controller;
 const current=()=>seq===serviceRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 target.textContent='Loading service overview…';
 try{
  const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_service_overview',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
  const d=await res.json().catch(()=>null);if(!current())return;
  if(!res.ok||!validServiceOverview(d))throw Error('Invalid service response');
  renderServiceOverview(target,buildServiceOverview(d),renderReportPeriodSelector,usageEvent);usageEvent('report_loaded',{operation:'service_overview'});
 }catch(error){if(current()){usageEvent('api_failed',{operation:'service_overview'});target.textContent='Unable to load service overview. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.addEventListener('click',loadServiceOverview);target.append(retry)}}finally{if(current())serviceController=null}
}
let trialRequest=0,trialController=null;
function cancelTrialRequest(){trialRequest++;trialController?.abort();trialController=null}
async function loadTrialList(){
 const token=readNestHubSession()?.token,target=$('nhTrialList');if(!token||!target)return;
 cancelTrialRequest();const seq=trialRequest,controller=new AbortController();trialController=controller;
 const current=()=>seq===trialRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 target.textContent='Loading appointments…';
 try{
  const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_trial_list',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
  const d=await res.json().catch(()=>null);if(!current())return;
  if(!res.ok||!validTrialList(d))throw Error('Invalid appointment response');
  renderTrialList(target,buildTrialList(d),usageEvent,()=>{showPage('messages');talkSetFolder('trials')});usageEvent('report_loaded',{operation:'trial_list'});
 }catch(error){if(current()){usageEvent('api_failed',{operation:'trial_list'});target.textContent='Unable to load appointments. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.addEventListener('click',loadTrialList);target.append(retry)}}finally{if(current())trialController=null}
}
let pipelineRequest=0,pipelineController=null;
function cancelPipelineRequest(){pipelineRequest++;pipelineController?.abort();pipelineController=null}
async function loadSalesPipeline(){
 const token=readNestHubSession()?.token,target=$('nhSalesPipeline');if(!token||!target)return;
 cancelPipelineRequest();const seq=pipelineRequest,controller=new AbortController();pipelineController=controller;
 const current=()=>seq===pipelineRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 target.textContent='Loading pipeline…';
 try{
  const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_sales_pipeline',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
  const d=await res.json().catch(()=>null);if(!current())return;
  if(!res.ok||!validSalesPipeline(d))throw Error('Invalid sales pipeline response');
  renderSalesPipeline(target,buildSalesPipeline(d),usageEvent);usageEvent('report_loaded',{operation:'sales_pipeline'});
 }catch(error){if(current()){usageEvent('api_failed',{operation:'sales_pipeline'});target.textContent='Unable to load pipeline. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.addEventListener('click',loadSalesPipeline);target.append(retry)}}finally{if(current())pipelineController=null}
}
let salesRequest=0,salesController=null;
function cancelSalesRequest(){salesRequest++;salesController?.abort();salesController=null}
function loadSalesOverview(){
 const token=readNestHubSession()?.token,target=$('nhSalesOverview');if(!token||!target)return;
 target.replaceChildren();
 const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
 const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
 let selector;
 async function run(range){
  cancelSalesRequest();const seq=salesRequest,controller=new AbortController();salesController=controller;selector.busy(true);
  const current=()=>seq===salesRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
  progress('Loading sales overview…');
  try{
   const url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_sales_overview');
   url.searchParams.set('range_start',range.start);url.searchParams.set('range_end',range.end);
   const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
   const d=await res.json().catch(()=>null);if(!current())return;
   if(!res.ok||!validSalesOverview(d)||d.range_start!==range.start||d.range_end!==range.end)throw Error('Invalid sales overview response');
   if(current()){const model=salesOverviewSummary(d);usageEvent('report_loaded',{operation:'sales_overview'});renderSalesOverview(report,model,usageEvent)}
  }catch(error){if(current()){usageEvent('api_failed',{operation:'sales_overview'});progress('Unable to load the complete period. Select Apply to retry.')}}finally{if(current()){salesController=null;selector.busy(false)}}
 }
 selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelSalesRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
 run(selector.initialRange);
}
let feedbackRequest=0,feedbackController=null;
function cancelFeedbackRequest(){feedbackRequest++;feedbackController?.abort();feedbackController=null}
function loadParentFeedback(){
 const session=readNestHubSession(),token=session?.token,target=$('nhParentFeedback');if(!token||!target)return;
 target.replaceChildren();
 const controls=document.createElement('div'),report=document.createElement('div');target.append(controls,report);report.setAttribute('aria-live','polite');
 const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
 let selector,snapshot=null,range;
 function draw(){if(snapshot&&range&&target.isConnected&&readNestHubSession()?.token===token)renderParentFeedback(report,feedbackModel(snapshot,range.start,range.end),usageEvent)}
 async function run(next){
  range=next;if(snapshot){draw();return}
  cancelFeedbackRequest();const seq=feedbackRequest,controller=new AbortController();feedbackController=controller;selector.busy(true);
  const current=()=>seq===feedbackRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
  progress('Loading parent feedback…');
  try{
   const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_parent_feedback',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
   const d=await res.json().catch(()=>null);if(!current())return;
   const expected=Number(session?.user?.franchise_id)||0;
   if(!res.ok||!validParentFeedback(d)||(expected>0&&d.franchise_id!==expected))throw Error('Invalid feedback response');
   snapshot=d;usageEvent('report_loaded',{operation:'parent_feedback'});draw();
  }catch(error){if(current()){snapshot=null;usageEvent('api_failed',{operation:'parent_feedback'});progress('Unable to load feedback. Select Apply to retry.')}}
  finally{if(current()){feedbackController=null;selector.busy(false)}}
 }
 selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelFeedbackRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
 run(selector.initialRange);
}
let engagementRequest=0,engagementController=null;
function cancelEngagementRequest(){engagementRequest++;engagementController?.abort();engagementController=null}
function loadParentEngagement(){
 const token=readNestHubSession()?.token,target=$('nhParentEngagement');if(!token||!target)return;
 target.replaceChildren();
 const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
 const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
 let selector;
 async function run(range){
  cancelEngagementRequest();const seq=engagementRequest,controller=new AbortController();engagementController=controller;selector.busy(true);
  const current=()=>seq===engagementRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
  try{
   const batches=splitReportRange(range.start,range.end),parts=[];let franchiseId=null;
   for(let i=0;i<batches.length;i++){
    if(!current())return;
    progress(batches.length>1?'Loading engagement ('+(i+1)+' of '+batches.length+' months)…':'Loading engagement…');
    const b=batches[i],url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_parent_engagement');
    url.searchParams.set('range_start',b.start);url.searchParams.set('range_end',b.end);
    const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
    const d=await res.json().catch(()=>null);if(!current())return;
    if(!res.ok||!validParentEngagement(d)||d.range_start!==b.start||d.range_end!==b.end||(franchiseId!==null&&d.franchise_id!==franchiseId))throw Error('Invalid engagement response');
    franchiseId=d.franchise_id;parts.push(d);
   }
   if(current()){const model=parentEngagementSummary(mergeParentEngagement(parts,range.start,range.end));usageEvent('report_loaded',{operation:'parent_engagement'});renderParentEngagement(report,model,usageEvent)}
  }catch(error){if(current()){usageEvent('api_failed',{operation:'parent_engagement'});progress('Unable to load the complete period. Select Apply to retry.')}}finally{if(current()){engagementController=null;selector.busy(false)}}
 }
 selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelEngagementRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
 run(selector.initialRange);
}
let momentsRequest=0,momentsController=null;
function cancelMomentsRequest(){momentsRequest++;momentsController?.abort();momentsController=null}
function loadMomentsOverview(){
 const token=readNestHubSession()?.token,target=$('nhMomentsOverview');if(!token||!target)return;
 target.replaceChildren();
 const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
 const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
 let selector;
 async function run(range){
  cancelMomentsRequest();const seq=momentsRequest,controller=new AbortController();momentsController=controller;selector.busy(true);
  const current=()=>seq===momentsRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
  try{
   const batches=splitReportRange(range.start,range.end),parts=[];let franchiseId=null;
   for(let i=0;i<batches.length;i++){
    if(!current())return;
    progress(batches.length>1?'Loading special moments ('+(i+1)+' of '+batches.length+' months)…':'Loading special moments…');
    const b=batches[i],url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_student_moments');
    url.searchParams.set('range_start',b.start);url.searchParams.set('range_end',b.end);
    const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
    const d=await res.json().catch(()=>null);if(!current())return;
    if(!res.ok||!validMomentsOverview(d)||d.range_start!==b.start||d.range_end!==b.end||(franchiseId!==null&&d.franchise_id!==franchiseId))throw Error('Invalid special moments response');
    franchiseId=d.franchise_id;parts.push(d);
   }
   if(current()){const model=momentsSummary(mergeMomentsOverview(parts,range.start,range.end));usageEvent('report_loaded',{operation:'student_moments'});renderMomentsOverview(report,model,usageEvent)}
  }catch(error){if(current()){usageEvent('api_failed',{operation:'student_moments'});progress('Unable to load the complete period. Select Apply to retry.')}}finally{if(current()){momentsController=null;selector.busy(false)}}
 }
 selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelMomentsRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
 run(selector.initialRange);
}
let mediaRequest=0,mediaController=null;
function cancelMediaRequest(){mediaRequest++;mediaController?.abort();mediaController=null}
function loadMediaOverview(){
 const token=readNestHubSession()?.token,target=$('nhMediaOverview');if(!token||!target)return;
 target.replaceChildren();
 const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
 const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
 let selector;
 async function run(range){
  cancelMediaRequest();const seq=mediaRequest,controller=new AbortController();mediaController=controller;selector.busy(true);
  const current=()=>seq===mediaRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
  try{
   const batches=splitReportRange(range.start,range.end),parts=[];let franchiseId=null;
   for(let i=0;i<batches.length;i++){
    if(!current())return;
    progress(batches.length>1?'Loading media ('+(i+1)+' of '+batches.length+' months)…':'Loading media…');
    const b=batches[i],url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_media_overview');
    url.searchParams.set('range_start',b.start);url.searchParams.set('range_end',b.end);
    const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
    const d=await res.json().catch(()=>null);if(!current())return;
    if(!res.ok||!validMediaOverview(d)||d.range_start!==b.start||d.range_end!==b.end||(franchiseId!==null&&d.franchise_id!==franchiseId))throw Error('Invalid media response');
    franchiseId=d.franchise_id;parts.push(d);
   }
   if(current()){const model=mediaSummary(mergeMediaOverview(parts,range.start,range.end));usageEvent('report_loaded',{operation:'media_overview'});renderMediaOverview(report,model,usageEvent)}
  }catch(error){if(current()){usageEvent('api_failed',{operation:'media_overview'});progress('Unable to load the complete period. Select Apply to retry.')}}finally{if(current()){mediaController=null;selector.busy(false)}}
 }
 selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelMediaRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
 run(selector.initialRange);
}
let developmentRequest=0,developmentController=null;
function cancelDevelopmentRequest(){developmentRequest++;developmentController?.abort();developmentController=null}
function loadDevelopmentOverview(){
const token=readNestHubSession()?.token,target=$('nhDevelopmentOverview');if(!token||!target)return;
target.replaceChildren();
const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
let selector;
async function run(range){
 cancelDevelopmentRequest();const seq=developmentRequest,controller=new AbortController();developmentController=controller;selector.busy(true);
 const current=()=>seq===developmentRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 progress('Loading development…');
 try{
  const url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_development_overview');url.searchParams.set('start_date',range.start);url.searchParams.set('end_date',range.end);
  const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
  const d=await res.json().catch(()=>null);if(!current())return;
  if(!res.ok||!validDevelopmentOverview(d)||d.range_start!==range.start||d.range_end!==range.end)throw new Error('Invalid development response');
  if(current()){usageEvent('report_loaded',{operation:'development_overview'});renderDevelopmentOverview(report,'ready',d,usageEvent)}
 }catch(error){if(current()){usageEvent('api_failed',{operation:'development_overview'});renderDevelopmentOverview(report,'error')}}finally{if(current()){developmentController=null;selector.busy(false)}}
}
selector=renderReportPeriodSelector(controls,{today:manilaReportToday(),track:usageEvent,onApply:run,onCancel(){cancelDevelopmentRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
run(selector.initialRange);
}
let experiencesRequest=0;
async function loadClassroomExperiences(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++experiencesRequest,target=$('nhClassroomExperiences');
const current=()=>seq===experiencesRequest&&readNestHubSession()?.token===token&&target?.isConnected;
renderClassroomExperiences(target,'loading');
try{
const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_classroom_experiences',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validClassroomExperiences(data))throw new Error('Invalid classroom experiences report');
if(current()){usageEvent('report_loaded',{operation:'classroom_experiences'});renderClassroomExperiences(target,'ready',data,usageEvent)}
}catch(error){if(current()){usageEvent('api_failed',{operation:'classroom_experiences'});renderClassroomExperiences(target,'error')}}
}
let curriculumRequest=0;
async function loadCurriculumOverview(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++curriculumRequest,target=$('nhCurriculumOverview');
const current=()=>seq===curriculumRequest&&readNestHubSession()?.token===token&&target?.isConnected;
renderCurriculumOverview(target,'loading');
try{
const res=await fetch('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_curriculum_overview',{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validCurriculumOverview(data))throw new Error('Invalid curriculum report');
if(current()){usageEvent('report_loaded',{operation:'curriculum_overview'});renderCurriculumOverview(target,'ready',data,usageEvent)}
}catch(error){if(current()){usageEvent('api_failed',{operation:'curriculum_overview'});renderCurriculumOverview(target,'error')}}
}
let attendanceRequest=0,attendanceController=null;
function cancelAttendanceRequest(){attendanceRequest++;attendanceController?.abort();attendanceController=null}
function loadAttendanceOverview(){
const token=readNestHubSession()?.token,target=$('nhAttendanceOverview');if(!token||!target)return;
target.replaceChildren();
const controls=document.createElement('div'),report=document.createElement('div');report.setAttribute('aria-live','polite');target.append(controls,report);
const today=manilaReportToday();
const progress=message=>{report.replaceChildren();const p=document.createElement('p');p.className='nh-empty';p.textContent=message;report.append(p)};
let selector;
async function run(range){
 cancelAttendanceRequest();const seq=attendanceRequest,controller=new AbortController();attendanceController=controller;selector.busy(true);
 const current=()=>seq===attendanceRequest&&!controller.signal.aborted&&readNestHubSession()?.token===token&&target.isConnected;
 try{
  const batches=splitReportRange(range.start,range.end),classes=new Map(),sessions=new Map();let franchiseId=null;
  for(let i=0;i<batches.length;i++){
   if(!current())return;
   progress(batches.length>1?'Loading attendance ('+(i+1)+' of '+batches.length+' months)…':'Loading attendance…');
   const b=batches[i],url=new URL('https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_attendance_overview');
   url.searchParams.set('start_date',b.start);url.searchParams.set('end_date',b.end);
   const res=await fetch(url.toString(),{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal});
   const d=await res.json().catch(()=>null);if(!current())return;
   if(!res.ok||!validAttendanceOverview(d)||d.range_start!==b.start||d.range_end!==b.end||(franchiseId!==null&&d.franchise_id!==franchiseId)||d.attendance.some(r=>r.attendance_date<b.start||r.attendance_date>b.end))throw new Error('Invalid attendance range response');
   franchiseId=d.franchise_id;for(const r of d.attendance){if(classes.has(r.id))throw new Error('Duplicate class across batches');classes.set(r.id,r)}for(const s of d.sessions)sessions.set(s.id,s);
  }
  if(current()){usageEvent('report_loaded',{operation:'attendance_overview'});renderAttendanceOverview(report,'ready',{franchise_id:franchiseId,month_start:range.start,report_date:range.end,attendance:[...classes.values()],sessions:[...sessions.values()]},usageEvent)}
 }catch(error){if(current()){usageEvent('api_failed',{operation:'attendance_overview'});progress('Unable to load the complete period. Select Apply to retry.')}}finally{if(current()){attendanceController=null;selector.busy(false)}}
}
selector=renderReportPeriodSelector(controls,{today,track:usageEvent,onApply:run,onCancel(){cancelAttendanceRequest();selector.busy(false);progress('Loading canceled. Select Apply to retry.')}});
run(selector.initialRange);
}
let sessionOverviewRequest=0;
function validSessionOverview(data){
return Number.isInteger(data?.franchise_id)&&data.franchise_id>0&&Array.isArray(data.sessions)&&data.sessions.every(r=>Number.isInteger(r.id)&&Array.isArray(r.scheduled_days)&&r.scheduled_days.every(d=>typeof d==='string')&&typeof r.start_time_slot==='string'&&typeof r.end_time_slot==='string'&&typeof r.is_active==='boolean'&&typeof r.display==='boolean'&&Number.isInteger(r.enrolled_students)&&r.enrolled_students>=0&&(r.max_students===null||Number.isInteger(r.max_students)));
}
async function loadSessionOverview(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++sessionOverviewRequest;
const current=()=>seq===sessionOverviewRequest&&readNestHubSession()?.token===token;
shell.sessionOverview('loading');
try{
const res=await fetch(SESSION_OVERVIEW_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validSessionOverview(data))throw new Error('Invalid session overview response');
if(current()){usageEvent('report_loaded',{operation:'session_overview'});shell.sessionOverview('ready',data.sessions)}
}catch(error){if(current()){usageEvent('api_failed',{operation:'session_overview'});shell.sessionOverview('error');console.warn('NestHub schedules unavailable:',error?.message||error)}}
}
let dashboardRequest=0;
function validDashboard(data){
if(!data||!Number.isInteger(data.franchise_id)||data.franchise_id<=0)return false;
const counts=['active_students','capacity','assigned_students','available_spaces','new_inquiries','new_enrollments','ad_enrollments'];
if(!counts.every(k=>Number.isInteger(data[k])&&data[k]>=0))return false;
if(!(data.occupancy_percent===null||(typeof data.occupancy_percent==='number'&&Number.isFinite(data.occupancy_percent)&&data.occupancy_percent>=0)))return false;
return typeof data.month_start==='string'&&/^\d{4}-\d{2}-01$/.test(data.month_start)&&Number.isFinite(Date.parse(data.month_start+'T00:00:00+08:00'));
}
async function loadDashboard(){
const token=readNestHubSession()?.token;if(!token)return;
const seq=++dashboardRequest;
const current=()=>seq===dashboardRequest&&readNestHubSession()?.token===token;
shell.dashboardMetrics('loading');
try{
const res=await fetch(DASHBOARD_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>null);
if(!res.ok||!validDashboard(data))throw new Error('Dashboard response unavailable or invalid');
if(current()){
usageEvent('report_loaded',{operation:'dashboard'});shell.dashboardMetrics('ready',data);
try{
 const sessionsRes=await fetch(SESSION_OVERVIEW_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
 const sessionsData=await sessionsRes.json().catch(()=>null);
 if(!sessionsRes.ok||!validSessionOverview(sessionsData)||sessionsData.franchise_id!==data.franchise_id)throw new Error('Invalid class report');
 if(current()){usageEvent('report_loaded',{operation:'dashboard_occupancy'});shell.dashboardOccupancy('ready',sessionsData.sessions,data.active_students)}
}catch(error){if(current()){usageEvent('api_failed',{operation:'dashboard_occupancy'});shell.dashboardOccupancy('error')}}
}
}catch(error){if(current()){usageEvent('api_failed',{operation:'dashboard'});shell.dashboardMetrics('error');console.warn('NestHub dashboard unavailable:',error?.message||error)}}
}
let contextRequest=0;
function resetHubHeader(){$('hubWelcome').replaceChildren();const first=document.createElement('span');first.textContent='Welcome';const second=document.createElement('span');second.textContent='NestHub';$('hubWelcome').append(first,second);$('hubSaying').replaceChildren()}
async function loadHubHeader(){
const session=readNestHubSession();if(!session?.token)return;
const request=++contextRequest;
try{
const res=await fetch(CONTEXT_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+session.token}});
const data=await res.json().catch(()=>({}));
if(!res.ok)throw new Error(data?.message||'Unable to load franchisee context.');
if(request!==contextRequest||!readNestHubSession()?.token)return;
shell.context(data);
const user=data?.user||{};
hubOwnerId=Number(user.id)||hubOwnerId;
const name=user.name||user.full_name||user.preferred_name||user.first_name||'';
$('hubWelcome').replaceChildren();for(const part of ['Welcome',name||'NestHub']){const line=document.createElement('span');line.textContent=part;$('hubWelcome').append(line)}
const quote=Array.isArray(data?.teacher_quotes)?data.teacher_quotes[0]:data?.teacher_quotes;
const lines=[quote?.quote_line_1,quote?.quote_line_2].filter(Boolean);
const emojis=Array.isArray(data?.emojis)?data.emojis.slice(0,2).map(item=>item?.emoji).filter(Boolean):[];
const target=$('hubSaying');target.replaceChildren();
if(lines.length){const words=document.createElement('span');words.className='hub-quote-text';lines.forEach((line,i)=>{const part=document.createElement('span');part.className='hub-quote-line';part.textContent=(i===0?'“':'')+line+(i===lines.length-1?'”':'');words.append(part)});target.append(words)}
if(lines.length&&emojis.length){const icons=document.createElement('span');icons.className='hub-quote-emojis';icons.textContent=emojis.join('  ');target.append(icons)}
}catch(error){if(request===contextRequest){usageEvent('api_failed',{operation:'context'});console.warn('NestHub context unavailable:',error?.message||error)}}
}
function showHome(){startUsage(readNestHubSession()?.token);loginView.classList.add('hidden');homeView.classList.remove('hidden');shell.show();shell.context({user:readNestHubSession()?.user});showPage('dashboard');resetHubHeader();loadHubHeader()}
function showLogin(){homeView.classList.add('hidden');loginView.classList.remove('hidden');shell.hide()}
function showPage(page,tab=''){
teacherListRequest++;familyListRequest++;studentListRequest++;sessionOverviewRequest++;cancelAttendanceRequest();cancelDevelopmentRequest();cancelMediaRequest();cancelMomentsRequest();cancelEngagementRequest();cancelFeedbackRequest();cancelSalesRequest();cancelPipelineRequest();cancelTrialRequest();cancelServiceRequest();cancelCollectionsRequest();cancelFranchiseRequest();curriculumRequest++;experiencesRequest++;
$('nhStudentDirectory')?.replaceChildren();$('nhFamilyDirectory')?.replaceChildren();$('nhTeacherDirectory')?.replaceChildren();
const primary=['dashboard','roster','calendar','messages'];
$('dashboardPage').classList.toggle('hidden',page!=='dashboard');
$('rosterPage').classList.toggle('hidden',page!=='roster');
$('calendarPage').classList.toggle('hidden',page!=='calendar');
$('messagesPage').classList.toggle('hidden',page!=='messages');
if(page==='calendar')loadCalendar();
if(page==='messages'){loadHubMessages();loadHubActionRequests()}
$('placeholderPage').classList.toggle('hidden',primary.includes(page));

$('hubSignOutFooter').classList.toggle('hidden',page!=='dashboard');
const actualTab=shell.select(page,tab);
usageEvent('page_view',{page,tab:actualTab||tab});
if(page==='school'&&actualTab==='Sessions')loadSessionOverview();
if(page==='school'&&actualTab==='Students')loadStudentList();
if(page==='school'&&actualTab==='Families')loadFamilyList();
if(page==='school'&&actualTab==='Teachers')loadTeacherList();
if(page==='school'&&actualTab==='Attendance')loadAttendanceOverview();
if(page==='learning'&&actualTab==='Curriculum')loadCurriculumOverview();
if(page==='learning'&&actualTab==='Classroom experiences')loadClassroomExperiences();
if(page==='learning'&&actualTab==='Development')loadDevelopmentOverview();
if(page==='parents'&&actualTab==='Media coverage')loadMediaOverview();
if(page==='parents'&&actualTab==='Special moments')loadMomentsOverview();
if(page==='parents'&&actualTab==='NestHome engagement')loadParentEngagement();
if(page==='parents'&&actualTab==='Parent feedback')loadParentFeedback();
if(page==='growth'&&actualTab==='Overview')loadSalesOverview();
if(page==='growth'&&actualTab==='Pipeline')loadSalesPipeline();
if(page==='growth'&&actualTab==='Trials & visits')loadTrialList();
if(page==='growth'&&actualTab==='Service')loadServiceOverview();
if(page==='collections'&&['Overview','Payments','Billing'].includes(actualTab))loadCollections(actualTab);
if(page==='franchise'&&['Branch information','Accounts','Documents','Account'].includes(actualTab))loadFranchiseDetail(actualTab);
if(page==='dashboard'){loadDashboard();loadHubActionRequests()}
window.scrollTo({top:0,behavior:'smooth'});
}
function showKind(next){
if(submitting)return;
drafts[kind]=$('hubText').value;kind=next;usageEvent('roster_form_view',{kind});
document.querySelectorAll('[data-kind]').forEach(b=>b.classList.toggle('chosen',b.dataset.kind===kind));
const roster=kind==='roster';
$('hubTitle').textContent=roster?'Submit Weekly Roster':'Report Calendar Update';
$('hubHelp').textContent=roster?'Paste your full week class listing. It’s OK to send a partial listing too.':'Tell head office what changed. Include the date and session time.';
$('hubLabel').textContent=roster?'Paste class roster':'What has changed?';
$('hubText').placeholder=roster?'Paste your full week class listing here…':'Example: Tuesday, Nov 5, 8:30 session — add 1 makeup session.';
$('hubText').value=drafts[kind];$('hubSubmit').disabled=!$('hubText').value.trim();
}
document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.selectKind)showKind(b.dataset.selectKind);showPage(b.dataset.open)}));

document.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',()=>showKind(b.dataset.kind)));
$('hubText').addEventListener('input',()=>{drafts[kind]=$('hubText').value;$('hubSubmit').disabled=!drafts[kind].trim()});
function showSubmitPopup(title,text,icon,showOk){$('hubSubmissionPopup').classList.remove('hidden');$('hubPopupTitle').textContent=title;$('hubPopupText').textContent=text;$('hubPopupIcon').textContent=icon;$('hubPopupOk').hidden=!showOk}
$('hubPopupOk').addEventListener('click',()=>{const saved=$('hubPopupTitle').textContent==='Record Saved';$('hubSubmissionPopup').classList.add('hidden');if(saved){$('hubText').value='';$('hubSubmit').disabled=true;showPage('dashboard')}});
$('hubSubmit').addEventListener('click',async()=>{
if(submitting)return;
const text=$('hubText').value.trim(),session=readNestHubSession();if(!text||!session?.token)return;
const usageKind=kind;usageEvent('roster_submit_clicked',{kind:usageKind});drafts[kind]=text;submitting=true;$('hubSubmit').disabled=true;showSubmitPopup('Submitting…','Saving your submission.','⏳',false);
try{const res=await fetch(ROSTER_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',Authorization:'Bearer '+session.token},body:JSON.stringify({roster_text:text})});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||data.error||'Unable to save submission.');if(!data?.weekly_roster?.id)throw new Error('Xano did not confirm a saved record. Check before resubmitting.');if(readNestHubSession()?.token===session.token)usageEvent('roster_submit_succeeded',{kind:usageKind});drafts[kind]='';showSubmitPopup('Record Saved','Your submission has been saved.','✓',true)}
catch(error){if(readNestHubSession()?.token===session.token)usageEvent('roster_submit_failed',{kind:usageKind});showSubmitPopup('Unable to submit',error instanceof Error?error.message:'Unable to save submission.','!',true)}
finally{submitting=false;$('hubSubmit').disabled=!$('hubText').value.trim()}
});
$('signOut').addEventListener('click',()=>{endUsage('logout');cancelAttendanceRequest();cancelDevelopmentRequest();cancelMediaRequest();cancelMomentsRequest();cancelEngagementRequest();cancelFeedbackRequest();cancelSalesRequest();cancelPipelineRequest();cancelTrialRequest();cancelServiceRequest();cancelCollectionsRequest();cancelFranchiseRequest();curriculumRequest++;contextRequest++;dashboardRequest++;studentListRequest++;sessionOverviewRequest++;calendarRequest++;calendarData=null;hubOwnerId=0;talkCurrent=null;talkCanSend=false;talkConversations=[];talkMessageSeq++;talkLoadSeq++;talkActionSeq++;talkActionRequests=[];talkActionLoading=false;talkActionError='';talkActionUserId=0;talkCloseOutcome(true);$('messagesPage').querySelector('.nh-talk-grid').classList.remove('has-active');clearNestHubSession();resetHubHeader();showLogin()});

/*   NestHub messaging — franchise oversight and participant replies*/
const TALK_API='https://x58r-xped-p4y6.n7e.xano.io/api:o_oYSIFY/';
let talkConversations=[],talkCurrent=null,talkLoadSeq=0,talkMessageSeq=0,talkCanSend=false,talkSending=false,hubOwnerId=0;
let talkOwnerLookup=null;
async function talkResolveOwnerId(){
const saved=Number(readNestHubSession()?.user?.id)||0;
if(saved>0)return saved;
if(hubOwnerId>0)return hubOwnerId;
if(!talkOwnerLookup)talkOwnerLookup=(async()=>{
const token=readNestHubSession()?.token;if(!token)throw new Error('Please sign in again.');
const res=await fetch(CONTEXT_ENDPOINT,{headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store'});
const data=await res.json().catch(()=>({}));
if(!res.ok)throw new Error(data.message||'Could not identify the signed-in owner.');
const id=Number(data?.user?.id??data?.franchise_user?.id)||0;
if(id>0)hubOwnerId=id;
return id;
})().finally(()=>{talkOwnerLookup=null});
return talkOwnerLookup;
}
function talkList(data,keys){
if(Array.isArray(data))return data;
if(!data||typeof data!=='object')return [];
for(const key of keys)if(Array.isArray(data[key]))return data[key];
if(data.result)return talkList(data.result,keys);
if(data.data)return talkList(data.data,keys);
return [];
}
function talkEl(tag,cls,content){
const el=document.createElement(tag);if(cls)el.className=cls;
el.textContent=String(content??'');return el;
}
function talkDate(stamp){
const time=Number(stamp);if(!Number.isFinite(time)||time<=0)return '';
return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(time));
}
function talkName(row){return String(row.subject||'Conversation #'+row.id)}
async function talkRequest(endpoint,params={},method='GET'){
const token=readNestHubSession()?.token;if(!token)throw new Error('Please sign in again.');
const url=new URL(endpoint,TALK_API);
const headers={Authorization:'Bearer '+token,Accept:'application/json'};
let body;
if(method==='GET')for(const [key,value]of Object.entries(params))url.searchParams.set(key,String(value));
else{headers['Content-Type']='application/json';body=JSON.stringify(params)}
try{
const res=await fetch(url.toString(),{method,headers,body,cache:'no-store'});
const data=await res.json().catch(()=>({}));
if(!res.ok){if(readNestHubSession()?.token===token)usageEvent('api_http_error',{operation:endpoint,status:res.status});throw new Error(data.message||data.error||'Messaging request failed ('+res.status+').')}
if(readNestHubSession()?.token===token)usageEvent('api_succeeded',{operation:endpoint});return data;
}catch(error){if(readNestHubSession()?.token===token)usageEvent('api_failed',{operation:endpoint});throw error}
}
function talkComposer(){
const enabled=Boolean(talkCurrent&&talkCanSend&&!talkSending);
$('nhTalkText').disabled=!enabled;
$('nhTalkSend').disabled=!enabled||!$('nhTalkText').value.trim();
$('nhTalkSend').textContent=talkSending?'Sending…':'Send';
$('nhTalkHint').textContent=talkSending?'Sending…':!talkCurrent?'Select a conversation first.':talkCanSend?'Reply as franchise owner.':'Read only — not a participant.';
$('nhTalkText').placeholder=enabled?'Write a message…':'Select a conversation…';
}
let talkFolder='conversations';
const talkFolderConfig={
conversations:{title:'Conversations',description:''},
actions:{title:'Action Required',description:'Requests from Head Office and connected systems that need a response.'},
trials:{title:'Free Trials & Visits',description:'Scheduled visits and trials awaiting franchise feedback.'},
requests:{title:'Other Requests',description:'Other requests sent to your playschool.'},
completed:{title:'Completed',description:'Requests already answered by your playschool.'}
};
let talkActionRequests=[],talkActionLoading=false,talkActionError='',talkActionSeq=0,talkActionUserId=0,talkOutcomeId=null,talkOutcomeSaving=false;
const talkActiveStatuses=new Set(['scheduled','awaiting_feedback']);
function talkActionIsTrial(row){return /^(free_trial|visit)(_|$)/.test(String(row.request_type||''))}
function talkActionStatusLabel(status){return ({scheduled:'Scheduled',awaiting_feedback:'Feedback needed',submitted:'Response submitted',completed:'Completed',cancelled:'Cancelled'})[status]||status||'Unknown'}
function talkActionDate(stamp){
const n=Number(stamp);if(!Number.isFinite(n)||n<=0)return '';
return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(n));
}
function talkActionRows(){
return talkActionRequests.filter(row=>{
const status=String(row.status||'').toLowerCase();
const active=talkActiveStatuses.has(status);
if(talkFolder==='actions')return active;
if(talkFolder==='trials')return active&&talkActionIsTrial(row);
if(talkFolder==='requests')return active&&!talkActionIsTrial(row);
if(talkFolder==='completed')return ['submitted','completed','cancelled'].includes(status);
return false;
});
}
function talkActionShortDate(stamp){
const n=Number(stamp);if(!Number.isFinite(n)||n<=0)return '';
return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(n));
}
function talkRenderActionFolder(){
const config=talkFolderConfig[talkFolder]||talkFolderConfig.actions;
$('nhTalkActionTitle').textContent=config.title;
$('nhTalkActionDescription').textContent=config.description;
const list=$('nhTalkActionList');list.replaceChildren();
if(talkActionLoading){list.append(talkEl('p','nh-talk-action-feedback','Loading franchise requests…'));return}
if(talkActionError){list.append(talkEl('p','nh-talk-action-feedback error','Unable to load requests: '+talkActionError));return}
const rows=talkActionRows();
if(!rows.length){
const box=talkEl('div','nh-talk-action-empty','');
box.append(talkEl('div','nh-talk-action-empty-icon',talkFolder==='completed'?'✓':'▣'));
box.append(talkEl('strong','',talkFolder==='completed'?'No submitted or completed requests':'No requests in this folder'));
box.append(talkEl('p','',talkFolder==='completed'?'Requests will appear here after their responses are submitted or processed.':'Requests assigned to your franchise will appear here automatically.'));
list.append(box);return;
}
for(const row of rows){
const status=String(row.status||'').toLowerCase();
const data=row.request_data&&typeof row.request_data==='object'&&!Array.isArray(row.request_data)?row.request_data:{};
const card=talkEl('article','nh-talk-action-card nh-talk-action-mini','');
const type=talkActionIsTrial(row)?(/visit/.test(String(row.request_type))?'Visit':'Free Trial'):'Request';
const heading=talkEl('div','nh-talk-action-mini-content','');
const top=talkEl('div','nh-talk-action-card-top','');
top.append(talkEl('span','nh-talk-action-type',type),talkEl('span','nh-talk-action-status '+status.replace(/[^a-z_]/g,''),data.rescheduled&&status==='scheduled'?'Rescheduled':talkActionStatusLabel(status)));
heading.append(top);
const info=talkEl('div','nh-talk-action-mini-info','');
info.append(talkEl('strong','nh-talk-action-mini-name',String(data.child_name||data.student_name||row.title||'Request #'+row.id)));
const time=talkActionShortDate(row.scheduled_at);
if(time)info.append(talkEl('span','nh-talk-action-mini-date',time));
heading.append(info);
const deadline=talkActionShortDate(row.due_at);
if(deadline&&talkActiveStatuses.has(status))heading.append(talkEl('div','nh-talk-action-mini-due','Response due: '+deadline));
if(['submitted','completed','cancelled'].includes(status)&&row.response_outcome)heading.append(talkEl('div','nh-talk-action-mini-outcome','Outcome: '+String(row.response_outcome).replace(/_/g,' ')));
card.append(heading);
const controls=talkEl('div','nh-talk-action-mini-controls','');
if(talkActiveStatuses.has(status)){
const recipient=Number(row.recipient_user_id)||0;
const isAssigned=recipient>0&&recipient===Number(talkActionUserId);
const scheduled=Number(row.scheduled_at)||0;
const canRespond=status==='awaiting_feedback'||(scheduled>0&&Date.now()>=scheduled);
if(isAssigned&&canRespond&&talkActionIsTrial(row)){
const submit=talkEl('button','nh-talk-action-submit','Submit outcome');submit.type='button';
submit.addEventListener('click',()=>talkOpenOutcome(row));
controls.append(submit);
}
}
if(controls.childElementCount)card.append(controls);
const extra=document.createElement('details');extra.className='nh-talk-action-mini-extra';
const expander=document.createElement('summary');expander.textContent='Details';extra.append(expander);
const detailBox=talkEl('div','nh-talk-action-mini-detailbox','');
const fields=[
['Request',row.title||'Request #'+row.id],
['Child',data.child_name||data.student_name],
['Parent',data.parent_name||data.parent_full_name],
['Appointment',talkActionDate(row.scheduled_at)],
['Response due',talkActionDate(row.due_at)],
['Previous appointment',data.rescheduled?talkActionDate(data.previous_scheduled_at):'']
];
for(const [label,value] of fields){if(value===null||value===undefined||String(value).trim()==='')continue;const line=talkEl('div','nh-talk-action-detail','');line.append(talkEl('span','',label),talkEl('strong','',value));detailBox.append(line)}
const description=status==='scheduled'?(data.rescheduled?'The appointment has been moved. This is the updated schedule. Feedback is available after the new appointment begins.':'Awaiting the scheduled appointment. The assigned Main account can submit the outcome after the appointment begins.'):status==='awaiting_feedback'?'Franchise feedback is needed.':status==='submitted'?'Feedback submitted for Head Office processing.':status==='completed'?'Head Office has processed the response.':status==='cancelled'?'This request was cancelled.':'';
if(description)detailBox.append(talkEl('p','nh-talk-action-description',description));
if(row.response_outcome)detailBox.append(talkEl('div','nh-talk-action-outcome','Outcome: '+String(row.response_outcome).replace(/_/g,' ')));
if(row.response_notes)detailBox.append(talkEl('div','nh-talk-action-outcome','Notes: '+String(row.response_notes)));
const footer=talkEl('div','nh-talk-action-card-footer','');
footer.append(talkEl('span','',String(row.source_app||'Head Office').replace(/_/g,' ')+' · Request #'+row.id));
if(talkActiveStatuses.has(status)){
const recipient=Number(row.recipient_user_id)||0;
const isAssigned=recipient>0&&recipient===Number(talkActionUserId);
const scheduled=Number(row.scheduled_at)||0;
if(!isAssigned)footer.append(talkEl('span','nh-talk-action-wait','Main account submits outcomes'));
else if(status==='scheduled'&&(!scheduled||Date.now()<scheduled))footer.append(talkEl('span','nh-talk-action-wait','Available after appointment'));
}
detailBox.append(footer);extra.append(detailBox);card.append(extra);list.append(card);
}
}
async function loadHubActionRequests(){
const seq=++talkActionSeq;
talkActionLoading=true;talkActionError='';shell.dashboardRequests('loading');
if(talkFolder!=='conversations')talkRenderActionFolder();
try{
const response=await talkRequest('comm_franchise_action_request_list');
if(seq!==talkActionSeq)return;
talkActionRequests=talkList(response,['action_requests','requests','items','results']);
talkActionRequests.sort((a,b)=>Number(b.scheduled_at||b.created_at||0)-Number(a.scheduled_at||a.created_at||0));
try{talkActionUserId=Number(await talkResolveOwnerId())||0}catch(_){talkActionUserId=Number(readNestHubSession()?.user?.id)||0}
if(seq!==talkActionSeq)return;
}catch(error){if(seq!==talkActionSeq)return;talkActionError=error?.message||'Connection unavailable';talkActionRequests=[]}
finally{
if(seq===talkActionSeq){
talkActionLoading=false;
shell.dashboardRequests(talkActionError?'error':'ready',talkActionRequests);
const count=talkActionRequests.filter(row=>talkActiveStatuses.has(String(row.status||'').toLowerCase())).length;
$('nhTalkActionCount').textContent=String(count);
$('nhTalkActionCount').classList.toggle('hidden',count===0);
if(talkFolder!=='conversations')talkRenderActionFolder();
}
}
}
function talkSetFolder(folder){
usageEvent('inbox_folder_view',{folder});
if(!talkFolderConfig[folder])return;
talkFolder=folder;
document.querySelectorAll('[data-talk-folder]').forEach(button=>{const active=button.dataset.talkFolder===folder;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});
const isConversation=folder==='conversations';
$('nhTalkConversationsView').classList.toggle('hidden',!isConversation);
$('nhTalkActionView').classList.toggle('hidden',isConversation);
if(!isConversation)talkRenderActionFolder();
}
document.querySelectorAll('[data-talk-folder]').forEach(button=>button.addEventListener('click',()=>talkSetFolder(button.dataset.talkFolder)));
$('nhTalkSearch').addEventListener('input',talkRenderList);
function talkRenderList(){
const list=$('nhTalkConversations');list.replaceChildren();
if(!talkConversations.length){list.append(talkEl('p','nh-talk-empty','No branch conversations yet.'));return}
const term=$('nhTalkSearch').value.trim().toLowerCase();
if(term&&!talkConversations.some(row=>[talkName(row),row.franchise_id,row.conversation_type,row.id].join(' ').toLowerCase().includes(term))){list.append(talkEl('p','nh-talk-empty','No conversations match your search.'));return}
for(const row of talkConversations.filter(row=>{const term=$('nhTalkSearch').value.trim().toLowerCase();return !term||[talkName(row),row.franchise_id,row.conversation_type,row.id].join(' ').toLowerCase().includes(term)})){
const btn=talkEl('button','nh-talk-conversation'+(String(talkCurrent)===String(row.id)?' active':''),'');btn.type='button';
const head=talkEl('div','nh-talk-item-top','');
head.append(talkEl('strong','',talkName(row)),talkEl('span','',talkDate(row.last_message_at||row.updated_at)));
btn.append(head,talkEl('div','nh-talk-item-meta','Conversation #'+row.id+' · '+(row.conversation_type||'direct')));
btn.addEventListener('click',()=>talkSelect(row));
list.append(btn);
}
}
async function loadHubMessages(){
const seq=++talkLoadSeq;
$('nhTalkListStatus').classList.remove('error');
$('nhTalkListStatus').textContent='Loading conversations…';
try{
const data=await talkRequest('comm_franchise_conversation_list');
if(seq!==talkLoadSeq)return;
talkConversations=talkList(data,['conversation_list','conversations','franchise_conversations','results','items']).map(x=>x.conversation||x.comm_conversation||x).filter(x=>x?.id!=null);
talkConversations.sort((a,b)=>Number(b.last_message_at||b.updated_at||0)-Number(a.last_message_at||a.updated_at||0));
$('nhTalkListStatus').textContent=talkConversations.length+' conversation'+(talkConversations.length===1?'':'s');
talkRenderList();
const active=talkConversations.find(row=>String(row.id)===String(talkCurrent));
if(active)talkSelect(active);
}catch(error){if(seq!==talkLoadSeq)return;$('nhTalkListStatus').textContent=error.message;$('nhTalkListStatus').classList.add('error')}
}
function talkRenderMessages(messages,ownerId){
const list=$('nhTalkMessages');list.replaceChildren();
if(!messages.length){list.append(talkEl('p','nh-talk-empty','No messages in this conversation.'));return}
const myId=Number(ownerId)||0;
for(const msg of messages){
const mine=myId>0&&msg.sender_type==='owner'&&Number(msg.sender_id)===myId;
const bubble=talkEl('article','nh-talk-bubble-wrap'+(mine?' mine':''),'');
const type=String(msg.sender_type||'participant');
const senderName=String(msg.sender_name||'').trim();
const sender=type==='admin'?'Head Office · '+(senderName||'Admin #'+msg.sender_id):(senderName||(mine?'You':type.charAt(0).toUpperCase()+type.slice(1)+' #'+msg.sender_id));
bubble.append(talkEl('div','nh-talk-bubble',Number(msg.deleted_at)>0?'[Message deleted]':msg.message_text||''));
bubble.append(talkEl('div','nh-talk-time',sender+' · '+talkDate(msg.created_at)));
list.append(bubble);
}
list.scrollTop=list.scrollHeight;
}
async function talkSelect(row){
usageEvent('conversation_opened');talkCurrent=row.id;
$('messagesPage').querySelector('.nh-talk-grid').classList.add('has-active');
talkCanSend=false;
talkComposer();talkRenderList();
const seq=++talkMessageSeq;
$('nhTalkSubject').textContent=talkName(row);
$('nhTalkDetails').textContent='Conversation #'+row.id;
$('nhTalkStatus').classList.remove('error');$('nhTalkStatus').textContent='Loading messages…';
$('nhTalkMessages').replaceChildren();
const results=await Promise.allSettled([
talkRequest('comm_franchise_message_list',{conversation_id:row.id}),
talkRequest('comm_franchise_participant_list',{conversation_id:row.id}),
talkResolveOwnerId()
]);
if(seq!==talkMessageSeq)return;
if(results[0].status==='fulfilled'){
const messages=talkList(results[0].value,['messages','message_list','results','items']);
messages.sort((a,b)=>Number(a.created_at||0)-Number(b.created_at||0));
const ownerId=results[2].status==='fulfilled'?Number(results[2].value)||0:0;
talkRenderMessages(messages,ownerId);
$('nhTalkStatus').textContent=messages.length+' message'+(messages.length===1?'':'s');
}else{$('nhTalkStatus').textContent=results[0].reason.message;$('nhTalkStatus').classList.add('error')}
if(results[1].status==='fulfilled'){
const participants=talkList(results[1].value,['participants','participant_list','conversation_participants','participant_records','records','results','items']);
const ownerId=results[2].status==='fulfilled'?Number(results[2].value)||0:0;
talkCanSend=ownerId>0&&participants.some(p=>p.participant_type==='owner'&&Number(p.participant_id)===ownerId&&p.is_active!==false);
if(!ownerId){$('nhTalkStatus').textContent='Unable to identify this owner account. Please refresh and try again.';$('nhTalkStatus').classList.add('error')}
}else{$('nhTalkStatus').textContent='Unable to verify reply permissions.';$('nhTalkStatus').classList.add('error')}
talkComposer();
}
$('nhTalkBack').addEventListener('click',()=>{$('messagesPage').querySelector('.nh-talk-grid').classList.remove('has-active')});
$('nhTalkRefresh').addEventListener('click',()=>{loadHubMessages();loadHubActionRequests()});
$('nhTalkText').addEventListener('input',talkComposer);
$('nhTalkForm').addEventListener('submit',async event=>{
event.preventDefault();
if(!talkCurrent||!talkCanSend||talkSending)return;
const text=$('nhTalkText').value.trim();if(!text)return;
const conversationId=talkCurrent;const usageToken=readNestHubSession()?.token;usageEvent('message_send_clicked');talkSending=true;talkComposer();
try{
await talkRequest('comm_franchise_message_send',{conversation_id:conversationId,message_text:text,reply_to_message_id:0},'POST');
if(readNestHubSession()?.token===usageToken)usageEvent('message_send_succeeded');
$('nhTalkText').value='';
const row=talkConversations.find(x=>String(x.id)===String(conversationId));
if(row)await talkSelect(row);
await loadHubMessages();
}catch(error){if(readNestHubSession()?.token===usageToken)usageEvent('message_send_failed');$('nhTalkStatus').textContent=error.message;$('nhTalkStatus').classList.add('error')}
finally{talkSending=false;talkComposer()}
});

/*   NestHub action responses — assigned Main account*/
function talkOpenOutcome(row){
if(talkOutcomeSaving)return;
if(!talkActiveStatuses.has(String(row.status||'')))return;
if(Number(row.recipient_user_id)!==Number(talkActionUserId)||!talkActionUserId)return;
if(row.status==='scheduled'&&Number(row.scheduled_at)>Date.now())return;
if(!talkActionIsTrial(row))return;
usageEvent('trial_feedback_opened',{kind:/visit/.test(String(row.request_type))?'visit':'trial'});talkOutcomeId=Number(row.id);
const data=row.request_data&&typeof row.request_data==='object'?row.request_data:{};
$('nhTalkOutcomeTitle').textContent=/visit/.test(String(row.request_type))?'Submit visit outcome':'Submit free-trial outcome';
const child=String(data.child_name||data.student_name||'').trim();
const parent=String(data.parent_name||data.parent_full_name||data.guardian_name||'').trim();
const details=$('nhTalkOutcomeDetails');details.replaceChildren();
for(const [label,value] of [['Child',child||'Not provided'],['Parent',parent||'Not provided'],['Appointment',talkActionDate(row.scheduled_at)||'Not scheduled']]){
const line=talkEl('div','nh-talk-outcome-detail','');
line.append(talkEl('span','',label),talkEl('strong','',value));
details.append(line);
}
$('nhTalkOutcomeSelect').value='';
$('nhTalkOutcomeNotes').value='';
$('nhTalkOutcomeError').classList.add('hidden');
$('nhTalkOutcomeError').textContent='';
$('nhTalkOutcomeModal').classList.remove('hidden');
$('nhTalkOutcomeSelect').focus();
}
function talkCloseOutcome(force=false){
if(talkOutcomeSaving&&!force)return;
talkOutcomeId=null;
$('nhTalkOutcomeModal').classList.add('hidden');
}
$('nhTalkOutcomeCancel').addEventListener('click',()=>talkCloseOutcome());
$('nhTalkOutcomeClose').addEventListener('click',()=>talkCloseOutcome());
$('nhTalkOutcomeModal').addEventListener('click',event=>{if(event.target===$('nhTalkOutcomeModal'))talkCloseOutcome()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('nhTalkOutcomeModal').classList.contains('hidden'))talkCloseOutcome()});
$('nhTalkOutcomeForm').addEventListener('submit',async event=>{
event.preventDefault();
if(talkOutcomeSaving||!talkOutcomeId)return;
const outcome=$('nhTalkOutcomeSelect').value;
if(!outcome){$('nhTalkOutcomeSelect').focus();return}
const row=talkActionRequests.find(item=>Number(item.id)===talkOutcomeId);
if(!row||Number(row.recipient_user_id)!==Number(talkActionUserId)||!talkActionUserId)return;
const id=talkOutcomeId;
const feedbackToken=readNestHubSession()?.token;usageEvent('trial_feedback_submit_clicked');
talkOutcomeSaving=true;
$('nhTalkOutcomeSubmit').disabled=true;
$('nhTalkOutcomeCancel').disabled=true;
$('nhTalkOutcomeClose').disabled=true;
$('nhTalkOutcomeSubmit').textContent='Submitting…';
$('nhTalkOutcomeError').classList.add('hidden');
try{
const result=await talkRequest('comm_franchise_action_request_respond',{action_request_id:id,response_outcome:outcome,response_notes:$('nhTalkOutcomeNotes').value.trim(),response_data:{}},'POST');
const updated=result.action_request||result.data?.action_request||{};
if(Number(updated.id)!==id||String(updated.status)!=='submitted'||Number(updated.responded_at)<=0)throw new Error('Submission was not confirmed. Refresh the request status before resubmitting.');
if(readNestHubSession()?.token===feedbackToken)usageEvent('trial_feedback_submit_succeeded');
talkOutcomeSaving=false;talkCloseOutcome(true);
talkSetFolder('completed');
await loadHubActionRequests();
}catch(error){
if(readNestHubSession()?.token===feedbackToken)usageEvent('trial_feedback_submit_failed');
$('nhTalkOutcomeError').textContent=error?.message||'Could not submit feedback. Check the request status before trying again.';
$('nhTalkOutcomeError').classList.remove('hidden');
}finally{
talkOutcomeSaving=false;
$('nhTalkOutcomeSubmit').disabled=false;
$('nhTalkOutcomeCancel').disabled=false;
$('nhTalkOutcomeClose').disabled=false;
$('nhTalkOutcomeSubmit').textContent='Submit Feedback';
}
});

const shell=createNestHubShell({track:usageEvent,openPage(page,tab,kind,folder){if(kind)showKind(kind);if(folder)talkSetFolder(folder);showPage(page,tab)},signOut(){ $('signOut').click() }});
talkSetFolder('conversations');
if(readNestHubSession())showHome();
button.disabled=!LOGIN_ENDPOINT;
if(LOGIN_ENDPOINT)message.textContent='';
form.addEventListener('submit',async event=>{event.preventDefault();if(!LOGIN_ENDPOINT)return;button.disabled=true;button.textContent='Signing in…';message.textContent='';try{await signInNestHub($('email').value.trim(),$('password').value);form.reset();showHome()}catch(error){message.textContent=error instanceof Error?error.message:'Unable to sign in.'}finally{button.disabled=false;button.textContent='Sign in'}});