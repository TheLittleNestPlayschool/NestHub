// Read-only branch receipt and billing reporting. No inferred payments or due amounts.
const key=x=>Number(x)||0;
const money=x=>typeof x==='number'&&Number.isFinite(x)?new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:2,minimumFractionDigits:0}).format(x):'—';
const amount=x=>x===null||x===undefined||x===''||typeof x==='boolean'?null:Number.isFinite(Number(x))?Number(x):null;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x?x:'';
const prettyDate=x=>date(x)?new Intl.DateTimeFormat('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(x+'T00:00:00Z')):'—';
const text=x=>String(x??'').trim();
const methodKey=x=>text(x).toLowerCase().replace(/\s+/g,' ');
const total=rows=>rows.reduce((n,r)=>n+r.amount,0);
const studentName=s=>s?.name||s?.preferred_name||'Unlinked student';
const unique=records=>[...new Map(records.map(r=>[key(r.id),r])).values()];
export function validCollectionsOverview(d){return !!d&&key(d.franchise_id)>0&&!!date(d.today)&&['receipts','students','parents','teachers','payment_types'].every(k=>Array.isArray(d[k])&&d[k].every(r=>r&&typeof r==='object'&&key(r.id)>0))}
export function buildCollectionsOverview(d){
 const students=new Map(unique(d.students).map(r=>[key(r.id),r])),parents=new Map(unique(d.parents).map(r=>[key(r.id),r])),staff=new Map(unique(d.teachers).map(r=>[key(r.id),r]));
 const methods=new Map(unique(d.payment_types).filter(r=>text(r.payment_type)).map(r=>[methodKey(r.payment_type),text(r.payment_type)]));
 const receipts=unique(d.receipts).map(r=>{const student=students.get(key(r.student)),parent=parents.get(key(r.parent)),receiver=staff.get(key(r.received_by)),value=amount(r.amount),receiptDate=date(r.receipt_date);
 const mismatch=!!student&&!!parent&&key(student.parent_id)!==key(parent.id);
 return {id:key(r.id),date:receiptDate,amount:value,validAmount:value!==null&&value>0,method:methods.get(methodKey(r.paid_by))||'Unknown / other',state:r.processed===true?'processed':r.processed===false?'unprocessed':'unknown',student,parent,receiver,linkIssue:!student||!parent||mismatch,receiverName:receiver?[receiver.first_name,receiver.last_name].filter(Boolean).join(' ')||'Unnamed staff':'Unlinked receiver'}
 });
 const billing=[...students.values()].map(s=>({id:key(s.id),student:s,parent:parents.get(key(s.parent_id)),active:s.is_active===true,fee:amount(s.monthly_tuition_fee),balance:amount(s.student_balance),billDate:date(s.next_bill_date),cycle:date(s.billing_cycle_start)}));
 const dated=receipts.filter(r=>r.date&&r.date<=d.today&&r.validAmount);
 const latest=dated.reduce((last,r)=>r.date>last?r.date:last,'');
 return {today:d.today,receipts,billing,methods:[...new Set([...methods.values(),'Unknown / other'])],latest,undated:receipts.filter(r=>!r.date).length,future:receipts.filter(r=>r.date>d.today).length,invalid:receipts.filter(r=>!r.validAmount).length,duplicate:d.receipts.length-receipts.length};
}
export function collectionPeriod(model,start,end){const rows=model.receipts.filter(r=>r.validAmount&&r.date&&r.date>=start&&r.date<=end&&r.date<=model.today);const processed=rows.filter(r=>r.state==='processed'),unprocessed=rows.filter(r=>r.state==='unprocessed'),unknown=rows.filter(r=>r.state==='unknown');const methods=model.methods.map(method=>{const matches=rows.filter(r=>r.method===method);return {method,count:matches.length,amount:total(matches)}});return {rows,amount:total(rows),processedAmount:total(processed),unprocessedAmount:total(unprocessed),unknownAmount:total(unknown),processedCount:processed.length,unprocessedCount:unprocessed.length,unknownCount:unknown.length,methods}}
export function billingSummary(rows,today){return {count:rows.length,fee:rows.reduce((n,r)=>n+(r.fee!==null&&r.fee>=0?r.fee:0),0),positive:rows.reduce((n,r)=>n+(r.balance>0?r.balance:0),0),credit:rows.reduce((n,r)=>n+(r.balance<0?-r.balance:0),0),positiveCount:rows.filter(r=>r.balance>0).length,missing:rows.filter(r=>r.balance===null).length,unknownFee:rows.filter(r=>r.fee===null||r.fee<0).length,pastDate:rows.filter(r=>r.billDate&&r.billDate<today).length}}
const el=(tag,cls,val)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(val!==undefined)x.textContent=val;return x};
const cell=(label,value,cls='')=>{const d=el('div',cls);d.append(el('small','nh-collection-mobile-label',label),el('span','',value));return d};
const metric=(label,value,sub)=>{const d=el('div');d.append(el('span','',label),el('strong','',value));if(sub)d.append(el('small','',sub));return d};
const nameCell=(name,sub)=>{const d=el('div','nh-collection-name');d.append(el('strong','',name));if(sub)d.append(el('small','',sub));return d};
const stateLabel=s=>({processed:'Processed',unprocessed:'Unprocessed',unknown:'Status unavailable'})[s]||'—';
const shift=(s,n)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const monthStart=x=>x.slice(0,7)+'-01';
function quickCards(model){const d=model.today,offset=(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;return [['Today',d],['This week',shift(d,-offset)],['This month',monthStart(d)],['This year',d.slice(0,4)+'-01-01']].map(([label,start])=>{const m=collectionPeriod(model,start,d);return metric(label,money(m.amount),m.rows.length+' receipts')})}
function filters(root){const box=el('div','nh-pipeline-filters nh-collection-filters');root.append(box);return {field(label,control){const l=el('label');l.append(el('span','',label),control);box.append(l);return control},select(label,opts,value=''){const s=el('select');for(const [v,t]of opts){const o=el('option','',t);o.value=v;s.append(o)}s.value=value;return this.field(label,s)},search(){const i=el('input');i.type='search';i.placeholder='Student or parent';return this.field('Search',i)}}}
function paged(root,rows,headers,render,track){
 const head=el('div','nh-collection-row nh-pipeline-header '+headers.cls);for(const h of headers.labels)head.append(el('span','',h));root.append(head);
 let page=0;const size=40,pages=Math.max(1,Math.ceil(rows.length/size)),body=el('div'),bar=el('div','nh-pipeline-pager');root.append(body,bar);
 const draw=()=>{body.replaceChildren();bar.replaceChildren();if(!rows.length){body.append(el('p','nh-empty','No matching records.'));return}for(const r of rows.slice(page*size,(page+1)*size))body.append(render(r));if(pages>1){const p=el('button','','Previous'),n=el('button','','Next');p.type=n.type='button';p.disabled=page===0;n.disabled=page===pages-1;p.addEventListener('click',()=>{page--;draw()});n.addEventListener('click',()=>{page++;draw()});bar.append(p,el('span','',String(page+1)+' / '+pages),n)}};draw();
}
function setupPeriod(root,model,periodSelector,track,onChange){
 const controls=el('div');root.append(controls);let range={start:monthStart(model.today),end:model.today};
 const selector=periodSelector(controls,{today:model.today,track,onApply:r=>{range=r;onChange()},onCancel:()=>{}});range=selector.initialRange||range;return ()=>range;
}
function receiptRow(r){const line=el('div','nh-collection-row nh-collection-payment-row');line.append(cell('Date',prettyDate(r.date)),nameCell(studentName(r.student),r.parent?.full_name||'Unlinked parent'),cell('Method',r.method),cell('Amount',money(r.amount),'nh-collection-money'),cell('Received by',r.receiverName),cell('Status',stateLabel(r.state),r.state==='unprocessed'?'nh-collection-unprocessed':''));if(r.linkIssue){line.classList.add('nh-collection-link-issue');line.children[1].append(el('small','nh-collection-unprocessed','Check family link'))}return line}
export function renderCollections(root,model,tab,periodSelector,track=()=>{}){
 root.replaceChildren();
 if(tab==='Billing'){renderBilling(root,model,track);return}
 if(tab==='Overview'){const quick=el('div','nh-attendance-summary nh-collection-quick');quick.append(...quickCards(model));root.append(quick)}
 const lastNote=el('p','nh-empty',model.latest?'Latest dated receipt: '+prettyDate(model.latest):'No valid dated receipts recorded.');root.append(lastNote);
 let draw=()=>{};const range=setupPeriod(root,model,periodSelector,track,()=>draw());
 if(tab==='Overview'){
 const report=el('div');root.append(report);
 draw=()=>{const period=range(),m=collectionPeriod(model,period.start,period.end);report.replaceChildren();const stats=el('div','nh-attendance-summary nh-collection-summary');stats.append(metric('Recorded collections',money(m.amount),m.rows.length+' receipts'),metric('Processed receipts',money(m.processedAmount),m.processedCount+' receipts'),metric('Unprocessed receipts',money(m.unprocessedAmount),m.unprocessedCount+' receipts'),metric('Other processing status',money(m.unknownAmount),m.unknownCount+' receipts'));report.append(stats);
 report.append(el('h3','nh-collection-heading','Payment methods'));const methods=el('div','nh-collection-methods');for(const r of m.methods){const line=el('div','nh-collection-method');const label=el('div');label.append(el('strong','',r.method),el('small','',r.count+' receipts'));const bar=el('div','nh-sales-bar'),fill=el('span');fill.style.width=(m.amount>0?100*r.amount/m.amount:0)+'%';bar.append(fill);line.append(label,bar,el('strong','nh-collection-money',money(r.amount)));methods.append(line)}report.append(methods);
 const months=new Map();for(const r of m.rows){const k=r.date.slice(0,7),cur=months.get(k)||{amount:0,count:0};cur.amount+=r.amount;cur.count++;months.set(k,cur)}
 if(months.size){report.append(el('h3','nh-collection-heading','Monthly collections'));const table=el('div','nh-collection-methods');for(const [k,v]of [...months].sort((a,b)=>b[0].localeCompare(a[0]))){const line=el('div','nh-collection-month');line.append(el('span','',new Intl.DateTimeFormat('en-PH',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(k+'-01T00:00:00Z'))),el('span','',v.count+' receipts'),el('strong','nh-collection-money',money(v.amount)));table.append(line)}report.append(table)}
 if(!m.rows.length)report.append(el('p','nh-empty','No dated receipts in this period. This does not establish that no money was collected.'));
 };draw();
 }else{
 const f=filters(root),search=f.search(),method=f.select('Payment method',[['','All methods'],...model.methods.map(x=>[x,x])]),state=f.select('Processing',[['','All statuses'],['processed','Processed'],['unprocessed','Unprocessed'],['unknown','Unknown']]),sort=f.select('Sort',[['new','Newest receipt'],['old','Oldest receipt'],['high','Highest amount']],'new');
 const report=el('div');root.append(report);
 draw=()=>{const period=range(),q=search.value.trim().toLowerCase();const rows=collectionPeriod(model,period.start,period.end).rows.filter(r=>(!method.value||r.method===method.value)&&(!state.value||r.state===state.value)&&(!q||[r.student?.name,r.student?.preferred_name,r.parent?.full_name].join(' ').toLowerCase().includes(q))).sort((a,b)=>sort.value==='high'?b.amount-a.amount:sort.value==='old'?a.date.localeCompare(b.date)||a.id-b.id:b.date.localeCompare(a.date)||b.id-a.id);report.replaceChildren();const stats=el('div','nh-attendance-summary nh-collection-payment-stats');stats.append(metric('Matching receipts',String(rows.length)),metric('Recorded amount',money(total(rows))),metric('Unprocessed amount',money(total(rows.filter(r=>r.state==='unprocessed')))));report.append(stats);paged(report,rows,{cls:'nh-collection-payment-row',labels:['Date','Student / parent','Payment method','Amount','Received by','Processing']},receiptRow,track)};
 for(const [k,c]of [['method',method],['status',state],['sort',sort]])c.addEventListener('change',()=>{track('report_filter_changed',{operation:'collections_payments',filter:k});draw()});search.addEventListener('input',draw);draw();
 }
 const excluded=model.undated+model.future+model.invalid; if(excluded||model.duplicate)root.append(el('p','nh-empty','Excluded from dated totals: '+model.undated+' missing/invalid dates, '+model.future+' future dates, '+model.invalid+' nonpositive/invalid amounts (categories can overlap). '+model.duplicate+' duplicate receipt IDs consolidated.'));
 root.append(el('p','nh-empty','Recorded receipt amounts only, not reconciled revenue. Processing is the stored flag, not bank verification. Receipt images and edits remain outside this report.'));
}
function renderBilling(root,model,track){
 const f=filters(root),search=f.search(),active=f.select('Enrollment',[['active','Active students'],['all','All students'],['inactive','Inactive students']],'active'),balance=f.select('Recorded balance',[['','All balances'],['positive','Positive balance'],['zero','Zero balance'],['credit','Credit'],['unknown','Unavailable']]),bill=f.select('Next billing date',[['','All dates'],['past','Past recorded date'],['future','Today / future'],['unknown','No date']]);
 const report=el('div');root.append(report);
 const draw=()=>{const q=search.value.trim().toLowerCase();const rows=model.billing.filter(r=>(active.value==='all'||r.active===(active.value==='active'))&&(!q||[r.student.name,r.student.preferred_name,r.parent?.full_name].join(' ').toLowerCase().includes(q))&&(!balance.value||(balance.value==='positive'&&r.balance>0)||(balance.value==='zero'&&r.balance===0)||(balance.value==='credit'&&r.balance<0)||(balance.value==='unknown'&&r.balance===null))&&(!bill.value||(bill.value==='past'&&r.billDate&&r.billDate<model.today)||(bill.value==='future'&&r.billDate&&r.billDate>=model.today)||(bill.value==='unknown'&&!r.billDate))).sort((a,b)=>Number(b.active)-Number(a.active)||studentName(a.student).localeCompare(studentName(b.student)));
 const m=billingSummary(rows,model.today);report.replaceChildren();const stats=el('div','nh-attendance-summary nh-collection-summary');stats.append(metric('Students',String(m.count)),metric('Recorded monthly tuition',money(m.fee),m.unknownFee?m.unknownFee+' fees unavailable':''),metric('Positive recorded balances',money(m.positive),m.positiveCount+' students'),metric('Recorded credits',money(m.credit)));report.append(stats,el('p','nh-empty',m.pastDate+' past billing dates · '+m.missing+' balances unavailable. Current stored snapshot, not a historical statement.'));
 paged(report,rows,{cls:'nh-collection-billing-row',labels:['Student / parent','Monthly tuition','Recorded balance','Next bill date','Cycle start','Status']},r=>{const line=el('div','nh-collection-row nh-collection-billing-row');line.append(nameCell(studentName(r.student),r.parent?.full_name||'Unlinked parent'),cell('Monthly tuition',money(r.fee),'nh-collection-money'),cell('Balance',money(r.balance),'nh-collection-money'),cell('Next bill',prettyDate(r.billDate),r.billDate&&r.billDate<model.today?'nh-collection-unprocessed':''),cell('Cycle start',prettyDate(r.cycle)),cell('Enrollment',r.active?'Active':'Inactive'));return line},track)};
 for(const [k,c]of [['enrollment',active],['balance',balance],['bill_date',bill]])c.addEventListener('change',()=>{track('report_filter_changed',{operation:'collections_billing',filter:k});draw()});search.addEventListener('input',draw);draw();
 root.append(el('p','nh-empty','Past billing dates are not evidence of overdue debt. No balance is calculated from receipt totals or monthly tuition. The recorded student balance is shown as stored.'));
}
