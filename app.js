(() => {
"use strict";
const $ = id => document.getElementById(id);
const state = {transactions:[],categories:[],budgets:[],recurring:[],accounts:[],transfers:[],page:"dashboard",edit:null,charts:{},theme:localStorage.getItem("ledgerly-theme-v2")||"dark"};
const accounts = ["Cash","GCash","Bank Account","Maya","Credit Card"];
const today = () => new Date().toISOString().slice(0,10);
const monthNow = () => today().slice(0,7);
const money = n => new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n)||0);
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => "id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
let toastTimer;
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600);}
function setSync(ok,msg){$("syncDot").classList.toggle("online",!!ok);$("syncText").textContent=msg;}
function api(action,payload={}) {
  return new Promise((resolve,reject)=>{
    const url=window.FINANCE_CONFIG?.apiUrl||"";
    if(!url||url.includes("PASTE_YOUR")) return reject(new Error("Add your Apps Script Web App URL in config.js."));
    const cb="ledgerly_cb_"+Date.now()+"_"+Math.floor(Math.random()*100000);
    const timer=setTimeout(()=>{delete window[cb];reject(new Error("Google Sheets did not respond. Check the deployment URL and access settings."));},20000);
    window[cb]=res=>{clearTimeout(timer);delete window[cb];if(res&&res.ok)resolve(res.data);else reject(new Error(res?.error||"API request failed."));};
    const params=new URLSearchParams({action,callback:cb});
    if(Object.keys(payload).length) params.set("payload",JSON.stringify(payload));
    const script=document.createElement("script");script.src=url+(url.includes("?")?"&":"?")+params.toString();
    script.onerror=()=>{clearTimeout(timer);delete window[cb];script.remove();reject(new Error("Could not reach Google Apps Script."));};
    script.onload=()=>script.remove();document.body.appendChild(script);
  });
}
async function sync() {
  try {
    setSync(false,"Syncing…");
    await api("processRecurring");
    const d=await api("getAll");
    state.transactions=d.transactions||[];state.categories=d.categories||[];state.budgets=d.budgets||[];state.recurring=d.recurring||[];state.accounts=d.accounts||[];state.transfers=d.transfers||[];
    setSync(true,"Connected");renderAll();
  } catch(e){setSync(false,"Offline / setup needed");toast(e.message);}
}
async function save(entity,record){record.id=record.id||uid();if(entity==="transaction")record.createdAt=record.createdAt||new Date().toISOString();await api("save",{entity,record});await sync();toast("Saved to Google Sheets.");}
async function remove(entity,id){if(!confirm("Delete this record? This cannot be undone."))return;await api("delete",{entity,id});await sync();toast("Record deleted.");}
function page(name){state.page=name;document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+name));document.querySelectorAll(".nav-item[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===name));const titles={dashboard:["OVERVIEW","Dashboard"],transactions:["ACTIVITY","Transactions"],accounts:["ACCOUNTS","Accounts"],budgets:["PLANNING","Budgets"],recurring:["AUTOMATION","Recurring transactions"],reports:["INSIGHTS","Reports"],categories:["SETUP","Categories"]};$("pageEyebrow").textContent=titles[name][0];$("pageTitle").textContent=titles[name][1];$("sidebar").classList.remove("open");renderAll();}
function monthTx(m){return state.transactions.filter(t=>String(t.date).slice(0,7)===m);}
function sum(rows,type){return rows.filter(t=>t.type===type).reduce((a,t)=>a+Number(t.amount||0),0);}
function balance(){return state.transactions.reduce((a,t)=>a+(t.type==="Income"?1:-1)*Number(t.amount||0),0);}
function fmtDate(d){if(!d)return "—";return new Date(d+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"});}
function categoryOptions(type,selected){return state.categories.filter(c=>c.type===type).map(c=>`<option ${c.name===selected?"selected":""} value="${esc(c.name)}">${esc(c.name)}</option>`).join("");}
function renderAll(){renderDashboard();renderTransactions();renderAccounts();renderBudgets();renderRecurring();renderCategories();renderReports();}

function accountBalance(account){
 const opening=Number(account.openingBalance||0),name=account.name,isCard=account.kind==="Credit Card"||name==="Credit Card";
 const tx=state.transactions.filter(t=>t.account===name);
 const income=sum(tx,"Income"),expense=sum(tx,"Expense");
 const trIn=state.transfers.filter(t=>t.toAccount===name).reduce((a,t)=>a+Number(t.amount||0),0);
 const trOut=state.transfers.filter(t=>t.fromAccount===name).reduce((a,t)=>a+Number(t.amount||0),0);
 // Credit-card balance is outstanding debt; other account balances are available funds.
 return isCard ? opening+expense-income+trOut-trIn : opening+income-expense+trIn-trOut;
}
function renderAccounts(){
 const cards=state.accounts.map(a=>{const bal=accountBalance(a),card=a.kind==="Credit Card"||a.name==="Credit Card";return `<article class="account-card"><div class="account-card-top"><span class="account-symbol">${card?"▤":"₱"}</span><span class="type-pill">${esc(a.kind||"Account")}</span></div><div class="account-name">${esc(a.name)}</div><div class="account-balance ${card?"expense-text":""}">${money(Math.abs(bal))}</div><div class="account-caption">${card?(bal>0?"Outstanding balance":"Credit balance"):"Available balance"}</div><div class="account-card-foot"><span>Opening: ${money(a.openingBalance)}</span><button class="small-action" data-edit-account="${esc(a.id)}">Set opening balance</button></div></article>`;}).join("");
 $("accountGrid").innerHTML=cards||'<div class="empty-state">No accounts configured.</div>';
 $("dashboardAccounts").innerHTML=state.accounts.map(a=>{const bal=accountBalance(a),card=a.kind==="Credit Card"||a.name==="Credit Card";return `<div class="account-mini"><span class="account-mini-name">${esc(a.name)}</span><strong class="${card?"expense-text":""}">${money(Math.abs(bal))}</strong><small>${card?"Outstanding":"Available"}</small></div>`;}).join("");
 const trs=[...state.transfers].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 $("transferRows").innerHTML=trs.slice(0,30).map(t=>`<tr><td>${fmtDate(t.date)}</td><td>${esc(t.fromAccount)}</td><td>${esc(t.toAccount)}</td><td>${esc(t.description||"—")}</td><td class="amount">${money(t.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-transfer="${esc(t.id)}">Edit</button><button class="small-action" data-delete-transfer="${esc(t.id)}">Delete</button></div></td></tr>`).join("");
 $("transferEmpty").classList.toggle("hidden",trs.length>0);
}
function transferModal(existing={}){
 const names=state.accounts.map(a=>a.name);
 if(names.length<2){toast("Create at least two accounts first.");return;}
 openModal(existing.id?"Edit transfer":"Transfer between accounts",
 field("From account","fromAccount",select("fromAccount",names,existing.fromAccount||names[0]))+
 field("To account","toAccount",select("toAccount",names,existing.toAccount||names[1]))+
 field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" required'))+
 field("Date","date",input("date",existing.date||today(),"date","required"))+
 field("Description","description",input("description",existing.description||"","text",'placeholder="e.g. Move funds to savings"'),true),
 async d=>{if(d.fromAccount===d.toAccount)throw new Error("Choose two different accounts.");await save("transfer",{...existing,...d,amount:Number(d.amount)});closeModal();});
}
function budgetAlerts(){
 const m=monthNow(),expenses=monthTx(m).filter(t=>t.type==="Expense");
 const alerts=state.budgets.filter(b=>b.month===m).map(b=>{const spent=expenses.filter(t=>t.category===b.category).reduce((a,t)=>a+Number(t.amount),0),pct=b.limit?spent/b.limit*100:0;return {...b,spent,pct};}).filter(b=>b.pct>=80).sort((a,b)=>b.pct-a.pct);
 $("budgetAlertSummary").innerHTML=alerts.map(a=>`<div class="budget-alert ${a.pct>=100?"critical":""}"><strong>${a.pct>=100?"Budget exceeded":"Budget warning"}: ${esc(a.category)}</strong><span>${Math.round(a.pct)}% used · ${money(a.spent)} of ${money(a.limit)}</span></div>`).join("");
 const signature=alerts.map(a=>a.id+":"+Math.floor(a.pct>=100?100:80)).join("|");
 if(signature&&localStorage.getItem("ledgerly-budget-alerts")!==signature){const critical=alerts.some(a=>a.pct>=100);toast(critical?"A monthly budget has reached or exceeded 100%.":"A monthly budget has reached 80%.");}
 localStorage.setItem("ledgerly-budget-alerts",signature);
}
async function exportBackup(){
 try{const d=await api("getAll"),backup={app:"Ledgerly",version:2,exportedAt:new Date().toISOString(),data:d};const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="ledgerly-backup-"+today()+".json";a.click();URL.revokeObjectURL(a.href);toast("Backup downloaded.");}catch(e){toast(e.message);}
}
async function restoreBackup(file){
 if(!file)return;
 if(!confirm("Restore this backup? Current data in all included sections will be replaced. Export a backup first. Continue?"))return;
 try{
  const backup=JSON.parse(await file.text()),d=backup.data||backup;
  const map={transactions:"transaction",categories:"category",budgets:"budget",recurring:"recurring",accounts:"account",transfers:"transfer"};
  for(const [key,entity] of Object.entries(map)){
   await api("clearEntity",{entity});
   for(const record of (d[key]||[])) await api("save",{entity,record});
  }
  await sync();toast("Backup restored successfully.");
 }catch(e){toast("Restore failed: "+e.message+" Some records may already have been replaced.");}
}

function renderDashboard(){
 const m=$("dashMonth").value||monthNow();$("dashMonth").value=m;const rows=monthTx(m),inc=sum(rows,"Income"),exp=sum(rows,"Expense");
 $("totalBalance").textContent=money(balance());$("totalIncome").textContent=money(inc);$("totalExpense").textContent=money(exp);$("netFlow").textContent=money(inc-exp);
 const days=new Date(Number(m.slice(0,4)),Number(m.slice(5,7)),0).getDate(),labels=Array.from({length:days},(_,i)=>String(i+1));
 const byDay=type=>labels.map((_,i)=>rows.filter(t=>t.type===type&&Number(String(t.date).slice(8,10))===i+1).reduce((a,t)=>a+Number(t.amount),0));
 chart("cashflowChart","line",{labels,datasets:[{label:"Income",data:byDay("Income"),borderColor:"#f5f5f5",backgroundColor:"#f5f5f518",fill:true,tension:.35},{label:"Expenses",data:byDay("Expense"),borderColor:"#ff2638",backgroundColor:"#ff263818",fill:true,tension:.35}]});
 const cats=state.categories.filter(c=>c.type==="Expense").map(c=>({name:c.name,value:rows.filter(t=>t.type==="Expense"&&t.category===c.name).reduce((a,t)=>a+Number(t.amount),0)})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
 chart("categoryChart","doughnut",{labels:cats.map(x=>x.name),datasets:[{data:cats.map(x=>x.value),backgroundColor:["#ff2638","#f5f5f5","#a6a6a6","#b51222","#777777","#e65b68","#d0d0d0","#7d1c26"],borderWidth:0}]});
 $("categoryLegend").innerHTML=cats.slice(0,5).map((x,i)=>`<div class="legend-item"><span class="legend-name"><i class="legend-dot" style="background:${["#6879ed","#22a77b","#f0a45a","#d8799c","#8c78d6"][i]}"></i>${esc(x.name)}</span><strong>${money(x.value)}</strong></div>`).join("")||'<div class="empty-state">No expenses this month.</div>';
 $("recentRows").innerHTML=[...state.transactions].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6).map(transactionRow).join("")||'<tr><td colspan="5" class="empty-state">No transactions recorded yet.</td></tr>';
}
function transactionRow(t){return `<tr><td><span class="tx-title">${esc(t.description||t.category)}</span><span class="tx-sub">${esc(t.category)}</span></td><td>${esc(t.account)}</td><td>${fmtDate(t.date)}</td><td class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</td><td><button class="small-action" data-edit-tx="${esc(t.id)}">Edit</button></td></tr>`;}
function renderTransactions(){
 const q=$("transactionSearch").value.toLowerCase(),type=$("typeFilter").value,m=$("transactionMonth").value;
 const rows=[...state.transactions].filter(t=>(!type||t.type===type)&&(!m||String(t.date).slice(0,7)===m)&&[t.description,t.category,t.account].join(" ").toLowerCase().includes(q)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 $("transactionRows").innerHTML=rows.map(t=>`<tr><td><span class="tx-title">${esc(t.description||t.category)}</span><span class="tx-sub">${esc(t.category)}</span></td><td>${esc(t.category)}</td><td>${esc(t.account)}</td><td>${fmtDate(t.date)}</td><td class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-tx="${esc(t.id)}">Edit</button><button class="small-action" data-delete-tx="${esc(t.id)}">Delete</button></div></td></tr>`).join("");
 $("transactionEmpty").classList.toggle("hidden",rows.length>0);
}
function renderBudgets(){
 budgetAlerts();const m=monthNow(),expenses=monthTx(m).filter(t=>t.type==="Expense");
 $("budgetList").innerHTML=state.budgets.filter(b=>b.month===m).map(b=>{const spent=expenses.filter(t=>t.category===b.category).reduce((a,t)=>a+Number(t.amount),0),pct=b.limit?spent/b.limit*100:0;return `<article class="budget-card"><div class="budget-head"><strong>${esc(b.category)}</strong><div class="row-actions"><button class="small-action" data-edit-budget="${esc(b.id)}">Edit</button><button class="small-action" data-delete-budget="${esc(b.id)}">Delete</button></div></div><div class="budget-numbers"><span>${money(spent)} spent</span><strong>${money(b.limit)} limit</strong></div><div class="progress ${pct>100?"over":""}"><span style="width:${Math.min(pct,100)}%"></span></div><div class="budget-foot"><span>${Math.round(pct)}% used</span><span>${money(Math.max(0,Number(b.limit)-spent))} remaining</span></div></article>`;}).join("")||'<article class="panel empty-state">No budgets for this month. Create a budget to start tracking spending limits.</article>';
}
function renderRecurring(){
 $("recurringRows").innerHTML=state.recurring.map(r=>`<tr><td><span class="tx-title">${esc(r.description||r.category)}</span><span class="tx-sub">${esc(r.category)} · ${r.active?"Active":"Paused"}</span></td><td>${esc(r.type)}</td><td>${esc(r.account)}</td><td>${esc(r.frequency)}</td><td>${fmtDate(r.nextDate)}</td><td class="amount ${r.type.toLowerCase()}">${money(r.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-rec="${esc(r.id)}">Edit</button><button class="small-action" data-delete-rec="${esc(r.id)}">Delete</button></div></td></tr>`).join("");
 $("recurringEmpty").classList.toggle("hidden",state.recurring.length>0);
}
function renderCategories(){
 for(const type of ["Income","Expense"]){const target=$(type==="Income"?"incomeCategories":"expenseCategories");target.innerHTML=state.categories.filter(c=>c.type===type).map(c=>`<div class="category-row"><span><i class="legend-dot" style="display:inline-block;background:${esc(c.color||"#8290a8")};margin-right:9px"></i>${esc(c.name)}</span><div class="row-actions"><button class="small-action" data-edit-cat="${esc(c.id)}">Edit</button><button class="small-action" data-delete-cat="${esc(c.id)}">Delete</button></div></div>`).join("")||'<div class="empty-state">No categories.</div>';}
}
function renderReports(){
 const m=$("reportMonth").value||monthNow();$("reportMonth").value=m;const rows=monthTx(m),inc=sum(rows,"Income"),exp=sum(rows,"Expense");$("reportIncome").textContent=money(inc);$("reportExpense").textContent=money(exp);$("savingsRate").textContent=(inc?((inc-exp)/inc*100):0).toFixed(1)+"%";
 const cats=state.categories.filter(c=>c.type==="Expense").map(c=>({name:c.name,value:rows.filter(t=>t.type==="Expense"&&t.category===c.name).reduce((a,t)=>a+Number(t.amount),0)})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value),max=Math.max(1,...cats.map(c=>c.value));
 $("reportCategories").innerHTML=cats.map(c=>`<div class="report-cat"><span>${esc(c.name)}</span><strong>${money(c.value)}</strong><div class="progress"><span style="width:${c.value/max*100}%"></span></div></div>`).join("")||'<div class="empty-state">No expenses for this month.</div>';
 const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));return d.toISOString().slice(0,7);});
 chart("trendChart","bar",{labels:months.map(x=>new Date(x+"-01T00:00:00").toLocaleDateString("en",{month:"short"})),datasets:[{label:"Income",data:months.map(x=>sum(monthTx(x),"Income")),backgroundColor:"#f5f5f5",borderRadius:5},{label:"Expenses",data:months.map(x=>sum(monthTx(x),"Expense")),backgroundColor:"#ff2638",borderRadius:5}]});
}
function chart(id,type,data){const canvas=$(id);if(!canvas)return;if(state.charts[id])state.charts[id].destroy();state.charts[id]=new Chart(canvas,{type,data,options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type!=="doughnut",position:"bottom",labels:{color:getComputedStyle(document.body).getPropertyValue("--muted"),usePointStyle:true,boxWidth:7,font:{size:10}}}},scales:type==="doughnut"?{}:{x:{grid:{display:false},ticks:{color:getComputedStyle(document.body).getPropertyValue("--muted"),maxTicksLimit:8}},y:{grid:{color:"rgba(130,145,170,.13)"},ticks:{color:getComputedStyle(document.body).getPropertyValue("--muted"),callback:v=>"₱"+Number(v).toLocaleString("en-PH")}}}}});}
function field(label,name,html,full=false){return `<div class="field ${full?"full":""}"><label for="f_${name}">${label}</label>${html}</div>`;}
function input(name,value,type="text",extra=""){return `<input id="f_${name}" name="${name}" type="${type}" value="${esc(value??"")}" ${extra}>`;}
function select(name,options,value){return `<select id="f_${name}" name="${name}">${options.map(x=>`<option value="${esc(x)}" ${x===value?"selected":""}>${esc(x)}</option>`).join("")}</select>`;}
function openModal(title,fields,onSave){$("modalTitle").textContent=title;$("modalFields").innerHTML=fields;$("modalBackdrop").classList.remove("hidden");$("modalForm").onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());try{await onSave(data);}catch(err){toast(err.message);}};}
function closeModal(){$("modalBackdrop").classList.add("hidden");$("modalForm").onsubmit=null;}
function txModal(existing={}){
 const type=existing.type||"Expense";openModal(existing.id?"Edit transaction":"Add transaction",
 field("Type","type",select("type",["Expense","Income"],type))+
 field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" required'))+
 field("Category","category",`<select id="f_category" name="category" required>${categoryOptions(type,existing.category)}</select>`)+
 field("Account","account",select("account",accounts,existing.account||"Cash"))+
 field("Date","date",input("date",existing.date||today(),"date","required"))+
 field("Description","description",input("description",existing.description||"","text",'placeholder="e.g. Grocery shopping"'),true),
 async d=>{await save("transaction",{...existing,...d,amount:Number(d.amount)});closeModal();});
 const typeEl=$("f_type");typeEl.addEventListener("change",()=>{$("f_category").innerHTML=categoryOptions(typeEl.value,"");});
}
function budgetModal(existing={}){const cats=state.categories.filter(c=>c.type==="Expense").map(c=>c.name);openModal(existing.id?"Edit budget":"Create monthly budget",field("Month","month",input("month",existing.month||monthNow(),"month","required"))+field("Category","category",select("category",cats,existing.category||cats[0]))+field("Budget limit (PHP)","limit",input("limit",existing.limit||"","number",'min="0.01" step="0.01" required'),true),async d=>{await save("budget",{...existing,...d,limit:Number(d.limit)});closeModal();});}
function recurringModal(existing={}){
 const type=existing.type||"Expense";openModal(existing.id?"Edit recurring schedule":"Add recurring schedule",field("Type","type",select("type",["Expense","Income"],type))+field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" required'))+field("Category","category",`<select id="f_category" name="category">${categoryOptions(type,existing.category)}</select>`)+field("Account","account",select("account",accounts,existing.account||"Cash"))+field("Frequency","frequency",select("frequency",["Daily","Weekly","Monthly","Yearly"],existing.frequency||"Monthly"))+field("Start / next date","nextDate",input("nextDate",existing.nextDate||today(),"date","required"))+field("Description","description",input("description",existing.description||"","text"),true)+field("Status","active",select("active",["true","false"],String(existing.active!==false))),async d=>{await save("recurring",{...existing,...d,amount:Number(d.amount),active:d.active==="true",startDate:existing.startDate||d.nextDate});closeModal();});
 $("f_type").addEventListener("change",()=>{$("f_category").innerHTML=categoryOptions($("f_type").value,"");});
}
function accountModal(existing={}){openModal("Set opening balance",field("Account","name",`<input value="${esc(existing.name)}" disabled>`)+field(existing.kind==="Credit Card"?"Opening outstanding balance (PHP)":"Opening balance (PHP)","openingBalance",input("openingBalance",existing.openingBalance||0,"number",'step="0.01" required'),true),async d=>{await save("account",{...existing,openingBalance:Number(d.openingBalance)});closeModal();});}
function categoryModal(existing={}){openModal(existing.id?"Edit category":"Add category",field("Type","type",select("type",["Income","Expense"],existing.type||"Expense"))+field("Name","name",input("name",existing.name||"","text","required"))+field("Color","color",input("color",existing.color||"#6879ed","color")),async d=>{await save("category",{...existing,...d});closeModal();});}
function exportCsv(){const rows=[["Date","Type","Category","Description","Account","Amount"],...state.transactions.map(t=>[t.date,t.type,t.category,t.description,t.account,t.amount])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="ledgerly-transactions.csv";a.click();URL.revokeObjectURL(a.href);}
document.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.page)page(b.dataset.page);if(b.dataset.goto)page(b.dataset.goto);
 if(b.dataset.editAccount){const a=state.accounts.find(x=>x.id===b.dataset.editAccount);if(a)accountModal(a);}
 if(b.dataset.editTransfer){const t=state.transfers.find(x=>x.id===b.dataset.editTransfer);if(t)transferModal(t);}
 if(b.dataset.deleteTransfer)remove("transfer",b.dataset.deleteTransfer);
 if(b.dataset.editTx){const t=state.transactions.find(x=>x.id===b.dataset.editTx);if(t)txModal(t);}
 if(b.dataset.deleteTx)remove("transaction",b.dataset.deleteTx);
 if(b.dataset.editBudget){const x=state.budgets.find(y=>y.id===b.dataset.editBudget);if(x)budgetModal(x);}
 if(b.dataset.deleteBudget)remove("budget",b.dataset.deleteBudget);
 if(b.dataset.editRec){const x=state.recurring.find(y=>y.id===b.dataset.editRec);if(x)recurringModal(x);}
 if(b.dataset.deleteRec)remove("recurring",b.dataset.deleteRec);
 if(b.dataset.editCat){const x=state.categories.find(y=>y.id===b.dataset.editCat);if(x)categoryModal(x);}
 if(b.dataset.deleteCat)remove("category",b.dataset.deleteCat);
});
$("quickAdd").onclick=$("addTransaction").onclick=()=>txModal();
$("quickTransfer").onclick=$("accountTransfer").onclick=transferModal;
$("backupExport").onclick=exportBackup;
$("backupImportBtn").onclick=()=>$("backupFile").click();
$("backupFile").onchange=e=>{const f=e.target.files[0];if(f)restoreBackup(f);e.target.value="";};
$("addBudget").onclick=()=>budgetModal();$("addRecurring").onclick=()=>recurringModal();$("addCategory").onclick=()=>categoryModal();
$("closeModal").onclick=$("cancelModal").onclick=closeModal;
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
$("dashMonth").value=monthNow();$("reportMonth").value=monthNow();
$("dashMonth").onchange=renderDashboard;$("reportMonth").onchange=renderReports;
["transactionSearch","typeFilter","transactionMonth"].forEach(id=>$(id).addEventListener("input",renderTransactions));
$("exportCsv").onclick=exportCsv;
$("themeToggle").onclick=()=>{state.theme=state.theme==="dark"?"light":"dark";localStorage.setItem("ledgerly-theme-v2",state.theme);document.documentElement.dataset.theme=state.theme;renderAll();};
document.documentElement.dataset.theme=state.theme;
$("mobileMenu").onclick=()=>$("sidebar").classList.toggle("open");
$("settingsBtn").onclick=()=>toast("To change the Google Sheets connection, edit config.js.");
sync();
})();