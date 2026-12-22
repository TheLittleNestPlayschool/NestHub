/* Read-only family directory. Contact details and names never enter usage analytics. */
export function validFamilyList(data){
return Number.isInteger(data?.franchise_id)&&data.franchise_id>0&&Array.isArray(data.families)&&Array.isArray(data.children)&&data.families.every(f=>f&&Number.isInteger(f.id))&&data.children.every(c=>c&&Number.isInteger(c.id));
}
const clean=v=>typeof v==='string'?v.trim():'';
const familyName=f=>clean(f.full_name)||'Family #'+f.id;
const childName=c=>clean(c.name)||clean(c.preferred_name)||'Student #'+c.id;
function contact(v){const a=clean(v);return !a||/^(none|n\/a|null|not provided|0+|none@gmail\.com)$/i.test(a)?'—':a}
function loginDate(value){
if(value===null||value===undefined||value===0||value==='')return null;
let d;if(typeof value==='number'||/^\d+$/.test(String(value))){const n=Number(value);if(n<=0)return null;d=new Date(n<100000000000?n*1000:n)}else d=new Date(value);
return Number.isFinite(d.getTime())?d:null;
}
function loginLabel(value){const d=loginDate(value);return d?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'Asia/Manila'}).format(d):'—'}
export function nesthomeStatus(f){
 const total=Number(f.nesthome_account_count),active=Number(f.nesthome_active_accounts);
 if(!Number.isInteger(total)||!Number.isInteger(active)||total<0||active<0||active>total)return {key:'unknown',label:'Unknown'};
 if(!total)return {key:'unregistered',label:'Not registered'};
 if(!active)return {key:'disabled',label:'Inactive account'};
 return loginDate(f.nesthome_last_login)?{key:'signed_in',label:'Sign-in recorded'}:{key:'never',label:'Never signed in'};
}
export function renderFamilyDirectory(target,state,data,track=()=>{}){
if(!target)return;
target.replaceChildren();
const node=(tag,content='',cls='')=>{const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e};
if(state!=='ready'){target.append(node('p',state==='loading'?'Loading families…':'Family directory unavailable. Reopen Families to retry.','nh-empty'));return}
const map=new Map(data.families.map(f=>[f.id,[]]));
let missing=0;
for(const child of data.children){const list=map.get(Number(child.parent_id));if(list)list.push(child);else if(child.is_active===true)missing++}
const all=data.families.map(f=>{const children=map.get(f.id);return {f,children,active:children.filter(c=>c.is_active===true).length,home:nesthomeStatus(f)}}).sort((a,b)=>familyName(a.f).localeCompare(familyName(b.f),'en',{sensitivity:'base'}));
const enrolled=all.filter(x=>x.active>0);
const enabled=enrolled.filter(x=>Number(x.f.nesthome_active_accounts)>0).length;
const signed=enrolled.filter(x=>x.home.key==='signed_in').length;
target.append(node('p',all.length+' families · '+enrolled.length+' with active children · '+enabled+' with active NestHome accounts · '+signed+' with recorded sign-ins','nh-student-summary'));
if(missing)target.append(node('p',missing+' active student'+(missing===1?' has':'s have')+' no linked family record in this branch.','nh-student-warning'));
const filters=node('div','','nh-student-filters');target.append(filters);
function labeled(label,control){const w=node('label','','nh-student-filter');w.append(node('span',label),control);filters.append(w)}
function select(opts){const e=node('select');for(const [v,l]of opts){const o=node('option',l);o.value=v;e.append(o)}return e}
const search=node('input');search.type='search';search.placeholder='Search parent or child';search.autocomplete='off';search.setAttribute('aria-label','Search families');labeled('Search',search);
const activeFilter=select([['enrolled','With active children'],['not_enrolled','No active children'],['active_parent','Active parent records'],['inactive_parent','Inactive parent records'],['all','All families']]);labeled('Family status',activeFilter);
const homeFilter=select([['all','All accounts'],['signed_in','Sign-in recorded'],['never','Never signed in'],['unregistered','Not registered'],['disabled','Inactive account'],['unknown','Unknown']]);labeled('NestHome',homeFilter);
const count=node('p','','nh-student-result-count');count.setAttribute('aria-live','polite');target.append(count);
const profile=node('section','','nh-student-profile');profile.hidden=true;target.append(profile);
const list=node('div','','nh-students-list nh-families-list');target.append(list);
let limit=30;
function close(){profile.hidden=true;profile.replaceChildren()}
function fieldList(container,items){const dl=node('dl','','nh-student-profile-fields');for(const [l,v]of items){const w=node('div');w.append(node('dt',l),node('dd',String(v??'—')));dl.append(w)}container.append(dl)}
function show(x){
close();profile.hidden=false;const top=node('div','','nh-student-profile-top'),title=node('h3',familyName(x.f)),button=node('button','Close','nh-student-action');title.tabIndex=-1;button.type='button';button.addEventListener('click',close);top.append(title,button);profile.append(top);
fieldList(profile,[['Parent status',x.f.is_active===true?'Active':x.f.is_active===false?'Inactive':'Unknown'],['Phone',contact(x.f.phone)],['Email',contact(x.f.email)],['Second parent',contact(x.f.second_parent_full_name)],['Second phone',contact(x.f.second_parent_phone_number)],['Second email',contact(x.f.second_parent_email_address)],['NestHome',x.home.label],['Accounts',String(x.f.nesthome_account_count??'—')],['Active accounts',String(x.f.nesthome_active_accounts??'—')],['Last sign-in',loginLabel(x.f.nesthome_last_login)]]);
profile.append(node('h4','Linked children ('+x.children.length+')','nh-family-children-title'));
if(!x.children.length)profile.append(node('p','No linked children in this branch.','nh-empty'));
for(const c of x.children.slice().sort((a,b)=>childName(a).localeCompare(childName(b)))){const row=node('div','','nh-item'),left=node('div'),badge=node('span',c.is_active===true?'Active':c.is_active===false?'Inactive':'Unknown','nh-student-state '+(c.is_active===true?'active':'inactive'));left.append(node('strong',childName(c)));if(clean(c.preferred_name)&&clean(c.preferred_name)!==childName(c))left.append(node('small',clean(c.preferred_name)));row.append(left,badge);profile.append(row)}
track('family_profile_opened');title.focus({preventScroll:true});profile.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function render(){
close();list.replaceChildren();const q=search.value.trim().toLowerCase();
const visible=all.filter(x=>{
const f=activeFilter.value;if(f==='enrolled'&&!x.active||f==='not_enrolled'&&x.active||f==='active_parent'&&x.f.is_active!==true||f==='inactive_parent'&&x.f.is_active!==false)return false;
if(homeFilter.value!=='all'&&x.home.key!==homeFilter.value)return false;
return !q||[familyName(x.f),clean(x.f.second_parent_full_name),...x.children.flatMap(c=>[childName(c),clean(c.preferred_name)])].join(' ').toLowerCase().includes(q);
});
count.textContent=visible.length+' famil'+(visible.length===1?'y':'ies')+' found';
if(!visible.length){list.append(node('p','No families match these filters.','nh-empty'));return}
const header=node('div','','nh-student-head nh-family-head');for(const label of ['Parent / guardian','Children','Active children','NestHome','Last sign-in',''])header.append(node('span',label));list.append(header);
for(const x of visible.slice(0,limit)){
const row=node('div','','nh-student-row nh-family-row');const parent=node('div','','nh-student-name nh-family-name');parent.append(node('strong',familyName(x.f)));if(x.f.is_active!==true)parent.append(node('small',x.f.is_active===false?'Inactive parent':'Status unknown'));
const childCount=node('span',String(x.children.length),'nh-family-child-count');
const activeCount=node('span',String(x.active),'nh-family-active-count');
const home=node('span',x.home.label,'nh-family-home nh-student-state '+(x.home.key==='signed_in'?'active':'inactive'));
const last=node('span',loginLabel(x.f.nesthome_last_login),'nh-family-last');
const view=node('button','View','nh-student-action');view.type='button';view.setAttribute('aria-label','View '+familyName(x.f));view.addEventListener('click',()=>show(x));row.append(parent,childCount,activeCount,home,last,view);list.append(row);
}
if(visible.length>limit){const more=node('button','Show more','nh-student-action nh-student-more');more.type='button';more.addEventListener('click',()=>{limit+=30;track('family_list_more');render()});list.append(more)}
}
search.addEventListener('input',()=>{limit=30;render()});search.addEventListener('change',()=>track('family_search_used'));
activeFilter.addEventListener('change',()=>{limit=30;track('family_filter_changed',{filter:activeFilter.value});render()});homeFilter.addEventListener('change',()=>{limit=30;track('family_filter_changed',{filter:'nesthome_'+homeFilter.value});render()});
render();
}
