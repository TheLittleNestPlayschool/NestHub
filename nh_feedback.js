/* Parent feedback: combine question codes without identities or comments. */
const clean=v=>typeof v==='string'?v.trim():'';
const key=v=>typeof v==='number'&&Number.isFinite(v)?String(v):typeof v==='string'&&v.trim()?v.trim():null;
const positiveInt=v=>Number.isInteger(v)&&v>0;
const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'});
function dateKey(v){
 if(typeof v!=='number'||!Number.isFinite(v)||v<=0)return '';
 try{const p=Object.fromEntries(dateFmt.formatToParts(new Date(v)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}catch{return ''}
}
function options(q){return new Map((Array.isArray(q.response_options)?q.response_options:[]).filter(o=>o&&key(o.value)!==null&&clean(o.label)).map(o=>[key(o.value),o.label]))}
const langs={en:'English',tl:'Tagalog',ceb:'Bisaya'};
const pretty=s=>clean(s).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())||'Uncategorized';
const textQuestion=q=>clean(q.question).replaceAll('{child_name}',q.language==='en'?'your child':'[child]');
export function validParentFeedback(d){
 return positiveInt(d?.franchise_id)&&Array.isArray(d.questions)&&Array.isArray(d.responses)&&d.questions.every(q=>q&&positiveInt(q.id)&&clean(q.question_code)&&clean(q.language)&&clean(q.question)&&Array.isArray(q.response_options))&&new Set(d.questions.map(q=>q.id)).size===d.questions.length&&d.responses.every(r=>r&&positiveInt(r.id)&&positiveInt(r.question_id))&&new Set(d.responses.map(r=>r.id)).size===d.responses.length;
}
const newStats=()=>({presented:0,answered:0,dismissed:0,pending:0,other:0});
const add=(s,status)=>{s.presented++;s[status]++};
const mapStats=(map,k)=>{if(!map.has(k))map.set(k,newStats());return map.get(k)};
const ratio=(a,b)=>b?Math.round(1000*a/b)/10+'%':'—';
export function feedbackModel(d,start,end){
 if(!validParentFeedback(d)||start>end)throw Error('Invalid feedback report');
 const byId=new Map(d.questions.map(q=>[q.id,q])),groups=new Map(),categories=new Map(),months=new Map(),languages=new Map(),summary=newStats();
 for(const q of d.questions){
  const code=q.question_code.trim();
  if(!groups.has(code))groups.set(code,{code,variants:[],stats:newStats(),choices:new Map(),unmapped:0,ratings:new Map(),ratingSum:0,ratingCount:0});
  groups.get(code).variants.push(q);
 }
 for(const g of groups.values()){
  g.question=g.variants.find(q=>q.language==='en')||g.variants[0];g.category=clean(g.question.category)||'uncategorized';g.options=options(g.question);
  g.isRating=['1','2','3','4','5'].every(v=>g.options.has(v))&&[...g.options.keys()].every(v=>['1','2','3','4','5','98','99'].includes(v));
 }
 let unlinked=0,undated=0;
 for(const r of d.responses){
  const day=dateKey(r.presented_at);if(!day){undated++;continue}if(day<start||day>end)continue;
  const q=byId.get(r.question_id);if(!q||(clean(r.question_code)&&clean(r.question_code)!==clean(q.question_code))){unlinked++;continue}
  const g=groups.get(q.question_code.trim()),month=day.slice(0,7);
  const status=r.status==='answered'?'answered':r.status==='dismissed'?'dismissed':r.status==='presented'?'pending':'other';
  add(summary,status);add(g.stats,status);add(mapStats(categories,g.category),status);add(mapStats(months,month),status);
  const language=clean(r.presented_language)||q.language;add(mapStats(languages,Object.hasOwn(langs,language)?language:'other'),status);
  if(status==='answered'){
   const v=key(r.response?.value);
   if(v===null||!options(q).has(v)||!g.options.has(v)){g.unmapped++;continue}
   g.choices.set(v,(g.choices.get(v)||0)+1);
   if(g.isRating&&['1','2','3','4','5'].includes(v)){
    const n=Number(v),m=g.ratings.get(month)||{sum:0,count:0};m.sum+=n;m.count++;g.ratings.set(month,m);g.ratingSum+=n;g.ratingCount++;
   }
  }
 }
 return {start,end,summary,groups:[...groups.values()].filter(g=>g.stats.presented).sort((a,b)=>b.stats.answered-a.stats.answered||b.stats.presented-a.stats.presented||a.code.localeCompare(b.code)),categories,months,languages,unlinked,undated,catalogCount:groups.size};
}
const el=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=String(t);if(cls)x.className=cls;return x};
const formatDate=v=>new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z'));
const formatMonth=v=>new Intl.DateTimeFormat('en-PH',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(v+'-01T00:00:00Z'));
const num=v=>new Intl.NumberFormat('en-PH').format(v);
function statsGrid(items){const box=el('div','','nh-attendance-summary nh-feedback-stats');for(const [label,value]of items){const c=el('div');c.append(el('small',label),el('strong',value));box.append(c)}return box}
function statsTable(items,title,labelFn){
 const section=el('section','','nh-feedback-section');section.append(el('h3',title));
 const table=el('table','','nh-feedback-table'),head=el('thead'),hr=el('tr');
 for(const label of ['Group','Presented','Answered','Rate'])hr.append(el('th',label));head.append(hr);table.append(head);const body=el('tbody');
 for(const [k,s]of items){const r=el('tr');for(const v of [labelFn(k),num(s.presented),num(s.answered),ratio(s.answered,s.presented)])r.append(el('td',v));body.append(r)}table.append(body);section.append(table);return section;
}
function questionCard(g){
 const card=el('details','','nh-feedback-question'),head=el('summary','','nh-feedback-question-head'),label=el('div');
 label.append(el('strong',textQuestion(g.question)),el('small',pretty(g.category)+(g.question.language!=='en'?' · '+(langs[g.question.language]||g.question.language):'')));
 head.append(label,el('span',num(g.stats.answered)+' / '+num(g.stats.presented)+' answered'),el('span','›','nh-curriculum-chevron'));card.append(head);
 const body=el('div','','nh-feedback-question-body');
 if(!g.stats.answered){body.append(el('p','No answers recorded for this question.','nh-empty'));card.append(body);return card}
 if(g.ratingCount)body.append(el('p','Average rating: '+(g.ratingSum/g.ratingCount).toFixed(2)+' / 5 ('+num(g.ratingCount)+' scored answers)','nh-student-summary'));
 for(const [v,label]of g.options){
  const n=g.choices.get(v)||0,pct=g.stats.answered?100*n/g.stats.answered:0;
  const row=el('div','','nh-feedback-option'),bar=el('progress');bar.max=100;bar.value=pct;bar.setAttribute('aria-label',label);
  row.append(el('span',label),bar,el('strong',num(n)+' · '+ratio(n,g.stats.answered)));body.append(row)
 }
 if(g.unmapped)body.append(el('p',num(g.unmapped)+' answers do not match the current option catalogue.','nh-empty'));
 if(g.ratingCount&&g.ratings.size>1){
  const trend=el('div','','nh-feedback-rating-trend');trend.append(el('strong','Monthly average rating'));
  for(const [month,r]of [...g.ratings].sort((a,b)=>a[0].localeCompare(b[0]))){const m=el('div');m.append(el('span',formatMonth(month)),el('span',(r.sum/r.count).toFixed(2)+' / 5 · '+num(r.count)+' answers'));trend.append(m)}body.append(trend)
 }
 card.append(body);return card;
}
export function renderParentFeedback(root,m,track=()=>{}){
 root.replaceChildren();const s=m.summary;
 root.append(el('p',formatDate(m.start)+' – '+formatDate(m.end),'nh-student-summary'),statsGrid([['Questions presented',num(s.presented)],['Answered',num(s.answered)],['Response rate',ratio(s.answered,s.presented)],['Awaiting answer',num(s.pending)],['Dismissed',num(s.dismissed)]]));
 root.append(el('p','Counts are question presentations, not unique parents. Answers are current outcomes of questions presented in the selected period.','nh-empty'));
 if(s.other)root.append(el('p',num(s.other)+' presentations have another status.','nh-empty'));
 if(m.unlinked||m.undated)root.append(el('p',[m.unlinked?num(m.unlinked)+' unlinked records excluded in this period.':'',m.undated?num(m.undated)+' records have no valid presentation date.':''].filter(Boolean).join(' '),'nh-empty'));
 if(!s.presented){root.append(el('p','No feedback has been presented in this period. '+num(m.catalogCount)+' question topics are available in the catalogue.','nh-empty'));return}
 root.append(statsTable([...m.categories].sort((a,b)=>b[1].presented-a[1].presented),'By category',pretty));
 if(m.months.size>1)root.append(statsTable([...m.months].sort((a,b)=>a[0].localeCompare(b[0])),'Monthly feedback activity',formatMonth));
 const languageSection=el('section','','nh-feedback-section');languageSection.append(el('h3','Question languages'));const chips=el('div','','nh-engagement-tags');for(const [k,v]of m.languages)chips.append(el('span',(langs[k]||'Other')+' · '+num(v.presented)));languageSection.append(chips);root.append(languageSection);
 const section=el('section','','nh-feedback-section');section.append(el('h3','Question results'));
 const filter=el('div','','nh-pipeline-filters nh-feedback-filters'),wrap=el('label'),select=el('select');wrap.append(el('span','Category'),select);filter.append(wrap);
 const all=el('option','All categories');all.value='';select.append(all);
 for(const k of [...m.categories.keys()].sort()){const o=el('option',pretty(k));o.value=k;select.append(o)}
 const searchWrap=el('label'),search=el('input');search.type='search';search.placeholder='Search questions';search.autocomplete='off';searchWrap.append(el('span','Question'),search);filter.append(searchWrap);section.append(filter);
 const list=el('div');section.append(list);root.append(section);
 const draw=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase();const rows=m.groups.filter(g=>(!select.value||g.category===select.value)&&(!q||textQuestion(g.question).toLowerCase().includes(q)));if(!rows.length){list.append(el('p','No matching questions.','nh-empty'));return}for(const g of rows){const card=questionCard(g);card.addEventListener('toggle',()=>{if(card.open)track('feedback_question_expanded',{operation:'parent_feedback'})});list.append(card)}};
 select.addEventListener('change',()=>{track('report_filter_changed',{operation:'parent_feedback',filter:'category'});draw()});search.addEventListener('input',draw);draw();
 root.append(el('p','Language versions are combined by question code and matching option value. Choice codes are not ratings. Uncertain and not-applicable options are excluded from 1–5 rating averages. Labels reflect the current question catalogue.','nh-empty'));
}
