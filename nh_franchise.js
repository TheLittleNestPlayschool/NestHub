// Read-only branch details and authorized NestHub accounts.
const id=x=>Number(x)||0;
const clean=x=>typeof x==='string'?x.trim():x==null?'':String(x);
const value=x=>clean(x)||'Not recorded';
const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x+'T00:00:00Z')))return 'Not recorded';return new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(x+'T00:00:00Z'))};
const stamp=x=>Number.isFinite(Number(x))&&Number(x)>0?new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(Number(x))):'Not recorded';
const title=x=>clean(x).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())||'Not recorded';
const money=x=>x!==null&&x!==undefined&&clean(x)!==''&&Number.isFinite(Number(x))&&Number(x)>=0?new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(x)):'Not recorded';
const status=x=>x===true?'Active':x===false?'Inactive':'Not recorded';
const el=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=val;return n};
export function validFranchiseDetail(d){return !!d&&id(d.franchise_id)>0&&id(d.franchise?.id)===id(d.franchise_id)&&id(d.account?.id)>0&&id(d.account?.franchise_id)===id(d.franchise_id)&&Array.isArray(d.accounts)&&d.accounts.every(a=>a&&id(a.id)>0)}
export function franchiseDetailModel(d){return {franchise:d.franchise,account:d.account,accounts:d.account.account_type==='main'?[...new Map(d.accounts.map(a=>[id(a.id),a])).values()].sort((a,b)=>Number(b.is_active===true)-Number(a.is_active===true)||clean(a.name).localeCompare(clean(b.name))):[],canList:d.account.account_type==='main'}}
function linkValue(raw,kind,label,track){
 const str=clean(raw);if(!str)return el('span','','Not recorded');
 let href='';
 if(kind==='email'&&/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(str))href='mailto:'+str;
 else if(kind==='phone'&&/^\+?[0-9 ()-]+$/.test(str))href='tel:'+str.replace(/[^+0-9]/g,'');
 else if(kind==='web'){try{const u=new URL(str);if(u.protocol==='https:'&&!u.username&&!u.password)href=u.href}catch{}}
 if(!href)return el('span','',str);
 const a=el('a','nh-franchise-link',label||str);a.href=href;if(kind==='web'){a.target='_blank';a.rel='noopener noreferrer'}a.addEventListener('click',()=>track('franchise_contact_opened',{kind}));return a;
}
function field(label,val){const row=el('div','nh-franchise-field');row.append(el('span','',label),typeof val==='string'?el('strong','',val):val);return row}
function section(root,label,fields){const s=el('section','nh-franchise-section');s.append(el('h3','',label));const grid=el('div','nh-franchise-fields');grid.append(...fields);s.append(grid);root.append(s)}
export function renderFranchiseDetail(root,model,tab,track=()=>{}){
 root.replaceChildren();const f=model.franchise,a=model.account;
 if(tab==='Branch information'){
 const header=el('div','nh-franchise-profile-header');const name=el('div');name.append(el('strong','',f.branch_name||f.name||'My playschool'),el('small','',title(f.status)+' · Opened '+date(f.opening_date)));header.append(name);root.append(header);
 section(root,'Location & contact',[field('Address',value(f.address)),field('Landmarks',value(f.landmarks)),field('Branch phone',linkValue(f.branch_phone||f.phone_number,'phone','',track)),field('Franchise email',linkValue(f.franchise_email,'email','',track)),field('Map',linkValue(f.google_maps_link,'web','View on map',track))]);
 section(root,'Operating information',[field('Regular schedule',value(f.schedule_details)),field('Special needs schedule',value(f.special_needs_schedule)),field('Session duration',clean(f.session_length)?value(f.session_length)+' hours':'Not recorded'),field('Parent visit type',title(f.parent_visit_type)),field('Regular tuition rate',money(f.tuition_fee)),field('Special needs tuition rate',money(f.tuition_fee_special)),field('Training mode',f.training_mode===true?'Enabled':f.training_mode===false?'Disabled':'Not recorded')]);
 section(root,'Online presence',[field('Facebook',linkValue(f.social_fb,'web','Open Facebook',track)),field('Instagram',linkValue(f.social_ig,'web','Open Instagram',track)),field('LinkedIn',linkValue(f.social_li,'web','Open LinkedIn',track)),field('TikTok',linkValue(f.social_tiktok,'web','Open TikTok',track))]);
 root.append(el('p','nh-empty','Branch records are managed by Head Office. Schedule details and tuition rates are the stored branch profile; refer to My Playschool for session-level information.'));
 return;
 }
 if(tab==='Account'){
 section(root,'Signed-in account',[field('Name',value(a.name)),field('Email',value(a.email)),field('Account type',title(a.account_type)),field('Status',status(a.is_active)),field('Franchise',value(f.branch_name||f.name)),field('Last recorded login',stamp(a.last_login_at))]);
 root.append(el('p','nh-empty','Contact Head Office if account information needs to be changed. A missing login timestamp does not establish that the account has never been used.'));return;
 }
 if(!model.canList){root.append(el('p','nh-empty','The branch account directory is available to the main franchise account. Your own information is available under Account.'));return}
 const stats=el('div','nh-attendance-summary nh-franchise-account-stats');for(const [l,n]of [['Accounts',model.accounts.length],['Active',model.accounts.filter(a=>a.is_active===true).length],['Inactive',model.accounts.filter(a=>a.is_active===false).length]]){const x=el('div');x.append(el('span','',l),el('strong','',String(n)));stats.append(x)}root.append(stats);
 const filters=el('div','nh-pipeline-filters nh-franchise-account-filters'),search=el('input'),s=el('select'),results=el('div');search.type='search';search.placeholder='Name or email';for(const [v,t]of [['all','All accounts'],['active','Active'],['inactive','Inactive']]){const o=el('option','',t);o.value=v;s.append(o)}for(const [label,c]of [['Search',search],['Status',s]]){const l=el('label');l.append(el('span','',label),c);filters.append(l)}root.append(filters,results);
 const draw=()=>{results.replaceChildren();const q=search.value.trim().toLowerCase();const rows=model.accounts.filter(r=>(s.value==='all'||(s.value==='active'?r.is_active===true:r.is_active===false))&&(!q||[r.name,r.email].join(' ').toLowerCase().includes(q)));results.append(el('p','nh-empty',rows.length+' account'+(rows.length===1?'':'s')+' found'));if(!rows.length)return;
 const head=el('div','nh-franchise-account-row nh-pipeline-header');for(const l of ['Account','Type','Status','Last recorded login','Created'])head.append(el('span','',l));results.append(head);for(const r of rows){const line=el('div','nh-franchise-account-row'),name=el('div','nh-franchise-account-name');name.append(el('strong','',value(r.name)+(id(r.id)===id(a.id)?' (you)':'')),el('small','',value(r.email)));line.append(name,el('span','',title(r.account_type)),el('span',r.is_active===true?'nh-franchise-active':'',status(r.is_active)),el('span','',stamp(r.last_login_at)),el('span','',stamp(r.created_at)));results.append(line)}};
 search.addEventListener('input',draw);s.addEventListener('change',()=>{track('report_filter_changed',{operation:'franchise_accounts',filter:'status'});draw()});draw();root.append(el('p','nh-empty','NestHub accounts only. Staff and NestHome parent accounts are shown in their own sections. Account creation and changes are managed by Head Office. Login timestamps are recorded values.'));
}

/* Shared administrative templates and active NestGuide forms. */
export function validFranchiseDocuments(d){
 const valid=(row,key)=>row&&Number.isInteger(row.id)&&row.id>0&&typeof row.form_name==='string'&&row.form_name.trim()&&typeof row[key]==='string'&&row[key].trim();
 return Number.isInteger(d?.franchise_id)&&d.franchise_id>0&&Array.isArray(d.administrative_forms)&&Array.isArray(d.teacher_forms)&&d.administrative_forms.every(r=>valid(r,'file_path'))&&d.teacher_forms.every(r=>valid(r,'file_name')&&r.is_active===true);
}
export function franchiseDocumentUrl(data,filename){
 if(!Array.isArray(data?.signed_files)||data.signed_files.length!==1||typeof data.signed_files[0]?.url!=='string')throw Error('Invalid download response');
 const u=new URL(data.signed_files[0].url);
 if(u.protocol!=='https:'||u.hostname!=='forms-vault.s3.ap-southeast-2.amazonaws.com'||u.port||u.username||u.password||decodeURIComponent(u.pathname)!=='/'+filename||!u.searchParams.has('X-Amz-Signature'))throw Error('Invalid document URL');
 return u.href;
}
export function renderFranchiseDocuments(root,data,download,track=()=>{},current=()=>true){
 root.replaceChildren();
 for(const [source,label,rows,key] of [['administrative','Administrative forms',data.administrative_forms,'file_path'],['teacher','Teacher resources',data.teacher_forms,'file_name']]){
  const section=el('section','nh-franchise-section');
  section.append(el('h3','',label+' ('+rows.length+')'));
  if(!rows.length)section.append(el('p','nh-empty','No forms available.'));
  for(const r of rows){
   const row=el('div','nh-item'),details=el('div'),button=el('button','nh-shell-link','Download'),status=el('small');
   details.append(el('strong','',r.form_name),el('small','',clean(r.form_description)||r[key]),status);
   status.setAttribute('role','status');button.type='button';
   row.append(details,button);section.append(row);
   button.addEventListener('click',async()=>{
    if(!current()||button.disabled)return;
    button.disabled=true;button.textContent='Preparing…';status.replaceChildren();
    track('document_download_requested',{source});
    try{
     const url=await download(source,r.id,r[key]);
     if(!current()||!row.isConnected)return;
     const link=el('a','nh-franchise-link','Open file if download did not start');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
     link.addEventListener('click',e=>{if(!current())e.preventDefault()});
     status.append(link);
     try{link.click()}catch{}
     track('document_download_link_ready',{source});
    }catch{
     if(current()&&row.isConnected){status.textContent='Unable to prepare this file. Please retry.';track('document_download_failed',{source})}
    }finally{if(current()&&row.isConnected){button.disabled=false;button.textContent='Download'}}
   });
  }
  root.append(section);
 }
}
