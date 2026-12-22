/* NestHub usage analytics; dedicated nh_usage_session table. No content or input values recorded. */
const ENDPOINT='https://x58r-xped-p4y6.n7e.xano.io/api:nKhpVe8d/nh_usage_session';
const IDLE_MS=60000,CHECKPOINT_MS=30000,MAX_EVENTS=400,MAX_BODY=58000;
let current=null,timer=null;
const now=()=>Date.now();
const uuid=()=>crypto.randomUUID();
function tick(s,t=now()){
 if(!s||s.data.is_complete)return;
 t=Math.max(t,s.lastTick);
 if(s.visible)s.data.active_duration_ms+=Math.max(0,Math.min(t,s.lastInput+IDLE_MS)-s.lastTick);
 s.lastTick=t;
 s.data.total_duration_ms=Math.max(0,t-s.data.started_at);
 s.data.active_duration_ms=Math.min(s.data.active_duration_ms,s.data.total_duration_ms);
}
function append(s,name,details={}){
 const t=Math.max(now(),s.data.last_event_at);
 tick(s,t);
 s.data.events.push({event:name,timestamp:t,...details});
 s.data.event_count=s.data.events.length;
 s.data.last_event_at=t;
}
function safeDetails(details){
 const clean={};
 for(const k of ['page','tab','folder','kind','filter','operation','reason','outcome']){
  if(typeof details[k]==='string'&&/^[a-zA-Z0-9_ &-]{1,64}$/.test(details[k]))clean[k]=details[k];
 }
 if(Number.isInteger(details.status)&&details.status>=100&&details.status<=599)clean.status=details.status;
 return clean;
}
function payload(s){
 tick(s);
 s.data.viewport_width=window.innerWidth;
 s.data.viewport_height=window.innerHeight;
 return JSON.stringify(s.data);
}
function transmit(s,body,keepalive=false){
 return fetch(ENDPOINT,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+s.token},body,keepalive:keepalive&&new Blob([body]).size<=MAX_BODY,cache:'no-store'}).then(async response=>{
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  if(data?.success!==true)throw new Error('Unconfirmed save');
 }).catch(()=>{/* Analytics is best effort; never interrupt the franchise workflow. */});
}
function drain(s){
 if(s.sending||!s.pending)return;
 const next=s.pending;s.pending=null;
 s.sending=true;
 transmit(s,next.body,next.final).finally(()=>{s.sending=false;drain(s)});
}
function checkpoint(s=current,{final=false,unloading=false}={}){
 if(!s)return;
 const body=payload(s);
 // Regular checkpoints serialize; only the newest pending snapshot is needed.
 if(unloading){s.pending=null;void transmit(s,body,true);return}
 s.pending={body,final};drain(s);
}
function finish(reason,unloading=false){
 const s=current;if(!s)return;
 append(s,'session_end',{reason});
 s.data.ended_at=s.data.last_event_at;s.data.end_reason=reason;s.data.is_complete=true;
 clearInterval(timer);timer=null;current=null;
 checkpoint(s,{final:true,unloading});
}
export function startUsage(token,reason='app_open'){
 if(!token||current?.token===token)return;
 if(current)finish('account_change');
 const t=now(),ua=navigator.userAgent||'';
 const tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const mobile=!tablet&&/Mobile|Android|iPhone|iPod/i.test(ua);
 const device=tablet?'tablet':mobile?'mobile':'desktop';
 const platform=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)||tablet&&navigator.platform==='MacIntel'?'iOS':/Windows/i.test(ua)?'Windows':/Mac/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'other';
 const browser=/Edg|EdgiOS|EdgA/i.test(ua)?'Edge':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'other';
 try{
  current={token,lastTick:t,lastInput:t,visible:!document.hidden,pending:null,sending:false,data:{session_uuid:uuid(),schema_version:1,started_at:t,ended_at:null,last_event_at:t,total_duration_ms:0,active_duration_ms:0,event_count:0,end_reason:'',is_complete:false,app_version:'1.6',device_type:device,platform,browser,screen_width:screen.width,screen_height:screen.height,viewport_width:window.innerWidth,viewport_height:window.innerHeight,language:navigator.language||'',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'',online_at_start:navigator.onLine,session_context:{entry_reason:reason},events:[]}};
  append(current,'session_start',{reason});checkpoint();
  timer=setInterval(()=>checkpoint(),CHECKPOINT_MS);
 }catch{current=null;}
}
export function usageEvent(name,details={}){
 if(!current||typeof name!=='string'||!/^[a-z0-9_]{1,64}$/.test(name))return;
 if(current.data.events.length>=MAX_EVENTS-1){const token=current.token;finish('event_limit');startUsage(token,'event_limit')}
 if(current)append(current,name,safeDetails(details));
}
export function endUsage(reason='logout'){finish(reason)}
function activity(){if(!current)return;tick(current);current.lastInput=now()}
for(const name of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(name,activity,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{
 if(!current)return;tick(current);current.visible=!document.hidden;if(current.visible)current.lastInput=now();
 usageEvent(current.visible?'app_foreground':'app_background');checkpoint();
});
window.addEventListener('pagehide',e=>{if(e.persisted)checkpoint(current,{unloading:true});else finish('page_exit',true)});
window.addEventListener('pageshow',e=>{if(e.persisted&&current){tick(current);current.visible=!document.hidden;current.lastInput=now()}});
window.addEventListener('online',()=>checkpoint());
