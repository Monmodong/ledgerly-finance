(() => {
"use strict";
const $ = id => document.getElementById(id);

/* ---------- constants & storage ---------- */
const APP_VERSION="v14";
const EXPECTED_BACKEND="v8";
const LS = {theme:"ledgerly-theme-v2",alerts:"ledgerly-budget-alerts",cache:"ledgerly-cache-v2",outbox:"ledgerly-outbox-v1",failed:"ledgerly-failed-v1",lastSync:"ledgerly-last-sync",cardRem:"ledgerly-card-reminder",lastAcc:"ledgerly-last-account",accColors:"ledgerly-account-colors-v1"};
const ENTITY_KEY = {transaction:"transactions",category:"categories",budget:"budgets",recurring:"recurring",account:"accounts",transfer:"transfers",goal:"goals",debt:"debts"};
const DATA_KEYS = Object.values(ENTITY_KEY);
const DEFAULT_ACCOUNTS = ["Cash","GCash","Bank Account","Maya","Credit Card"];
const readLS = (k,f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
const writeLS = (k,v) => { try { localStorage.setItem(k,JSON.stringify(v)); return true; } catch { return false; } };

const state = {page:"dashboard",charts:{},theme:(["dark","light","material"].includes(localStorage.getItem(LS.theme))?localStorage.getItem(LS.theme):"dark"),online:null,syncing:false,backendVersion:"",backendChecked:false,lastSync:localStorage.getItem(LS.lastSync)||""};
DATA_KEYS.forEach(k => state[k] = []);
let outbox = readLS(LS.outbox,[]);
let failed = readLS(LS.failed,[]);
let accountColors = readLS(LS.accColors,{});
const ACCOUNT_PALETTE=[
  {from:"#e60012",to:"#8a000c",name:"Red",group:"Classic"},
  {from:"#2457d6",to:"#132a63",name:"Blue",group:"Classic"},
  {from:"#0e9f6e",to:"#065f46",name:"Green",group:"Classic"},
  {from:"#7c3aed",to:"#42207f",name:"Violet",group:"Classic"},
  {from:"#e08a00",to:"#7a4700",name:"Amber",group:"Classic"},
  {from:"#0e93a8",to:"#064e5c",name:"Teal",group:"Classic"},
  {from:"#2b3240",to:"#0c1017",name:"Charcoal",group:"Classic"},
  {from:"#0F6BE0",to:"#062B66",name:"GCash",group:"E-wallets",match:/\bgcash\b/i},
  {from:"#0B7A55",to:"#043D2A",name:"Maya",group:"E-wallets",match:/\bmaya\b/i},
  {from:"#B34700",to:"#5A1A00",name:"MariBank",group:"E-wallets",match:/\b(?:mari\s*bank|sea\s*bank)\b/i},
  {from:"#0066CC",to:"#003A80",name:"GoTyme",group:"E-wallets",match:/\bgo\s*tyme\b/i},
  {from:"#007A3B",to:"#003D1D",name:"GrabPay",group:"E-wallets",match:/\bgrab\s*pay\b/i},
  {from:"#C2410C",to:"#5C1A00",name:"ShopeePay",group:"E-wallets",match:/\bshopee\s*pay\b/i},
  {from:"#9A571B",to:"#4A2900",name:"Coins.ph",group:"E-wallets",match:/\bcoins(?:\.ph|\s*ph)?\b/i},
  {from:"#007236",to:"#00331A",name:"PalawanPay",label:"Palawan",group:"E-wallets",match:/\bpalawan\s*pay\b/i},
  {from:"#043673",to:"#021A38",name:"BDO",group:"Banks",match:/\bbdo\b/i},
  {from:"#B11116",to:"#56080B",name:"BPI",group:"Banks",match:/\bbpi\b/i},
  {from:"#00539F",to:"#002A50",name:"Metrobank",group:"Banks",match:/\bmetro\s*bank\b/i},
  {from:"#B85C00",to:"#5C2E00",name:"UnionBank",group:"Banks",match:/\bunion\s*bank\b/i},
  {from:"#273691",to:"#11173F",name:"PNB",group:"Banks",match:/\bpnb\b/i},
  {from:"#143C8C",to:"#071B44",name:"Security",group:"Banks",match:/\bsecurity\s*bank\b/i},
  {from:"#007A33",to:"#003D1A",name:"Landbank",group:"Banks",match:/\bland\s*bank\b/i},
  {from:"#0033A0",to:"#001A50",name:"RCBC",group:"Banks",match:/\brcbc\b/i},
  {from:"#780000",to:"#3A0000",name:"CIMB",group:"Banks",match:/\bcimb\b/i},
  {from:"#6847E8",to:"#2E1A80",name:"Tonik",group:"Banks",match:/\btonik\b/i},
  {from:"#B01F24",to:"#4F090C",name:"ChinaBank",group:"Banks",match:/\bchina\s*bank\b/i},
  {from:"#0057B8",to:"#00254F",name:"EastWest",group:"Banks",match:/\beast\s*west\b/i}
];
const ACCOUNT_GROUPS=["E-wallets","Banks","Classic"];
const CREDIT_COLOR_INDEX=6;
function accountColorIndex(a){
  const saved=accountColors[a.id];
  if(saved!==undefined&&ACCOUNT_PALETTE[Number(saved)])return Number(saved);
  const byBrand=ACCOUNT_PALETTE.findIndex(c=>c.match&&c.match.test(a.name||""));
  if(byBrand>=0)return byBrand;
  if(isCard(a))return CREDIT_COLOR_INDEX;
  const i=state.accounts.findIndex(x=>x.id===a.id);
  return (i<0?0:i)%6;
}
const accountColor = a => ACCOUNT_PALETTE[accountColorIndex(a)];
/* ---------- brand templates (e-wallets & banks): monogram badge + typeface ---------- */
const FONT_POP="Poppins,'Google Sans Flex',sans-serif",FONT_MON="Montserrat,'Google Sans Flex',sans-serif",FONT_NUN="Nunito,'Google Sans Flex',sans-serif";
const BRAND_SLUG={"GCash": "gcash", "Maya": "maya", "MariBank": "maribank", "GoTyme": "gotyme", "GrabPay": "grabpay", "ShopeePay": "shopeepay", "Coins.ph": "coinsph", "PalawanPay": "palawanpay", "BDO": "bdo", "BPI": "bpi", "Metrobank": "metrobank", "UnionBank": "unionbank", "PNB": "pnb", "Security": "securitybank", "Landbank": "landbank", "RCBC": "rcbc", "CIMB": "cimb", "Tonik": "tonik", "ChinaBank": "chinabank", "EastWest": "eastwest"};
const BRAND_STYLE={
  "GCash":{mark:"G",font:FONT_POP,full:"GCash"},"Maya":{mark:"m",font:FONT_NUN,full:"Maya"},
  "MariBank":{mark:"M",font:FONT_MON,full:"MariBank"},"GoTyme":{mark:"G",font:FONT_POP,full:"GoTyme"},
  "GrabPay":{mark:"G",font:FONT_MON,full:"GrabPay"},"ShopeePay":{mark:"S",font:FONT_POP,full:"ShopeePay"},
  "Coins.ph":{mark:"C",font:FONT_MON,full:"Coins.ph"},"PalawanPay":{mark:"P",font:FONT_MON,full:"PalawanPay"},
  "BDO":{mark:"BDO",font:FONT_MON,full:"BDO"},"BPI":{mark:"BPI",font:FONT_MON,full:"BPI"},
  "Metrobank":{mark:"M",font:FONT_MON,full:"Metrobank"},"UnionBank":{mark:"UB",font:FONT_MON,full:"UnionBank"},
  "PNB":{mark:"PNB",font:FONT_MON,full:"PNB"},"Security":{mark:"SB",font:FONT_MON,full:"Security Bank"},
  "Landbank":{mark:"LB",font:FONT_MON,full:"Landbank"},"RCBC":{mark:"RCBC",font:FONT_MON,full:"RCBC"},
  "CIMB":{mark:"CIMB",font:FONT_MON,full:"CIMB"},"Tonik":{mark:"T",font:FONT_POP,full:"Tonik"},
  "ChinaBank":{mark:"CB",font:FONT_MON,full:"ChinaBank"},"EastWest":{mark:"EW",font:FONT_MON,full:"EastWest Bank"}
};
function brandOf(a){
  if(!a)return null;
  const p=ACCOUNT_PALETTE.find(c=>c.match&&c.match.test(a.name||""));
  if(!p||!BRAND_STYLE[p.name])return null;
  const slug=BRAND_SLUG[p.name],b=BRAND_STYLE[p.name];
  return {...b,slug,font:"'BF-"+slug+"',"+b.font,pal:p,wallet:p.group==="E-wallets"};
}
function brandBadge(a,small){
  const b=brandOf(a);if(!b)return "";
  return `<i class="acc-badge ${b.wallet?"ew":"bk"} ${small?"sm":""} ${b.mark.length>2?"long":""}" style="--bc:${b.pal.from};font-family:${b.font}" aria-hidden="true">${esc(b.mark)}<img class="acc-logo" src="icons/brands/${b.slug}.svg" alt="" loading="lazy" onerror="if(!this.dataset.t){this.dataset.t=1;this.src='icons/brands/${b.slug}.png';}else{this.remove();}"></i>`;
}
const accountByName=n=>state.accounts.find(a=>normAcc(a.name)===normAcc(n));
const accMini=n=>brandBadge(accountByName(n),true);

const cached = readLS(LS.cache,null);
if (cached) DATA_KEYS.forEach(k => { state[k] = Array.isArray(cached[k]) ? cached[k] : []; });
const persistCache = () => writeLS(LS.cache,Object.fromEntries(DATA_KEYS.map(k => [k,state[k]])));
const persistQueue = () => { writeLS(LS.outbox,outbox); writeLS(LS.failed,failed); };

/* ---------- helpers ---------- */
const pad = n => String(n).padStart(2,"0");
const ymd = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());   // local date (not UTC)
const today = () => ymd(new Date());
const monthNow = () => today().slice(0,7);
const startOfToday = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const money = n => new Intl.NumberFormat("en-PH",{style:"currency",currency:"PHP"}).format(Number(n)||0);
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => "id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
const round2 = n => Math.round((Number(n)||0)*100)/100;
const isCard = a => a && (a.kind==="Credit Card" || a.name==="Credit Card");
const mapUrl = (lat,lng) => { const a=Number(lat), b=Number(lng); return Number.isFinite(a)&&Number.isFinite(b)&&(a||b) ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a+","+b)}` : ""; };
const accountNames = () => state.accounts.length ? state.accounts.map(a => a.name) : DEFAULT_ACCOUNTS;
let toastTimer;
function toast(msg,action){
  const t=$("toast");t.textContent=msg;t.classList.toggle("has-action",!!action);
  if(action){const b=document.createElement("button");b.type="button";b.className="toast-action";b.textContent=action.label;b.onclick=()=>{t.classList.remove("show");action.run();};t.appendChild(b);}
  t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),action?7000:3200);
}
function parseLooseDate(v){
  if(v instanceof Date) return isNaN(v)?null:v;
  if(typeof v==="number"){
    if(v>20000&&v<90000){const d=new Date(Date.UTC(1899,11,30)+v*86400000);return isNaN(d)?null:d;} // Google Sheets serial date
    const d=new Date(v);return isNaN(d)?null:d;
  }
  const s=String(v??"").trim();if(!s)return null;
  if(/^invalid\s*date$/i.test(s)||/^(undefined|null|nan)$/i.test(s))return null;
  if(/^\d{10,13}$/.test(s)){let n=Number(s);if(s.length===10)n*=1000;const d=new Date(n);return isNaN(d)?null:d;} // epoch seconds/ms as string
  if(/^\d{4,6}(?:\.\d+)?$/.test(s)){const n=Number(s);if(n>20000&&n<90000){const d=new Date(Date.UTC(1899,11,30)+n*86400000);return isNaN(d)?null:d;}} // Sheets serial as string
  if(/^\d{8}$/.test(s)){const d=new Date(Number(s.slice(0,4)),Number(s.slice(4,6))-1,Number(s.slice(6,8)));return isNaN(d)?null:d;} // YYYYMMDD
  const clean=s.replace(/(\d)(st|nd|rd|th)\b/gi,"$1").replace(/\u00a0/g," ").replace(/^'+/, "").replace(/\s*\/\s*/g,"/");
  if(/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(clean)){const z=new Date(clean);if(!isNaN(z))return z;}
  let m=clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if(m){const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));return isNaN(d)?null:d;}
  m=clean.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?:[,\s].*)?$/);
  if(m){const d=new Date(Number(m[3]),Number(m[1])-1,Number(m[2]));return isNaN(d)?null:d;}
  m=clean.match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:[,\s].*)?$/);
  if(m){const d=new Date(Number(m[3]),Number(m[1])-1,Number(m[2]));return isNaN(d)?null:d;}
  m=clean.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2})$/);
  if(m){const y=2000+Number(m[3]);const d=new Date(y,Number(m[1])-1,Number(m[2]));return isNaN(d)?null:d;}
  const d=new Date(clean);return isNaN(d)?null:d;
}
function toYmd(v){
  if(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())){const d=new Date(v.trim());if(!isNaN(d))return ymd(d);} // timestamp with zone -> local calendar day
  if(v instanceof Date&&!isNaN(v))return ymd(v);
  if(typeof v==="number"){const d=parseLooseDate(v);return d?ymd(d):"";}
  const s=String(v??"").trim();
  const m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if(m)return m[1]+"-"+pad(Number(m[2]))+"-"+pad(Number(m[3]));
  const d=parseLooseDate(v);return d?ymd(d):"";
}
function fmtDate(d){
  const dt=parseLooseDate(d);
  if(dt)return dt.toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"});
  const raw=String(d??"").trim();
  return raw&&!/^invalid\s*date$/i.test(raw)?raw:"—";
}
function monthShort(m){return m?new Date(m+"-01T00:00:00").toLocaleDateString("en-PH",{month:"short",year:"numeric"}):"Month";}
function syncMonthLabels(){
  const dash=$("dashMonth"),rep=$("reportMonth"),tx=$("transactionMonth"),bud=$("budgetMonth"),bil=$("billsMonth");
  if($("dashMonthShort"))$("dashMonthShort").textContent=monthShort(dash.value||monthNow());
  if($("reportMonthShort"))$("reportMonthShort").textContent=monthShort(rep.value||monthNow());
  if($("transactionMonthShort"))$("transactionMonthShort").textContent=tx.value?monthShort(tx.value):"Month";
  if($("billsMonthShort")&&bil)$("billsMonthShort").textContent=monthShort(bil.value||monthNow());
  if($("budgetMonthShort")&&bud)$("budgetMonthShort").textContent=monthShort(bud.value||monthNow());
}
const DATE_FIELDS={transactions:["date"],transfers:["date"],recurring:["startDate","nextDate"],goals:["deadline"],debts:["startDate","lastPaymentDate"]};
const THEMES=["dark","light","material"];
const THEME_NAME={dark:"Dark",light:"Light",material:"Material"};
const prefersDark=()=>!!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);
const chartPalette=()=>state.theme==="material"
 ? (prefersDark()
   ? {income:"#A8DB8F",expense:"#F2B8B5",cats:["#D0BCFF","#EFB8C8","#A8DB8F","#CCC2DC","#FFB77C","#9ECAFF","#F2B8B5","#B6C9A8"]}
   : {income:"#386A20",expense:"#B3261E",cats:["#6750A4","#984061","#386A20","#625B71","#8B5000","#0B6A9A","#B3261E","#5B6B3E"]})
 : state.theme==="dark"
 ? {income:"#f5f5f5",expense:"#ff2638",cats:["#ff2638","#8a8a8a","#e8e8e8","#b51222","#6f6f6f","#e65b68","#c7c7c7","#7d1c26"]}
 : {income:"#111111",expense:"#e60012",cats:["#e60012","#3a3a3a","#9b9b9b","#b51222","#5f5f5f","#e66d78","#bcbcbc","#7d1c26"]};
function normalizeDates(target=state){
  for(const [key,fields] of Object.entries(DATE_FIELDS)){
    (target[key]||[]).forEach(r=>{
      fields.forEach(f=>{
        if(r[f]===undefined||r[f]===null||r[f]==="")return;
        r[f]=toYmd(r[f])||r[f];
      });
    });
  }
  (target.budgets||[]).forEach(b=>{
    if(!b.month)return;
    const m=String(b.month).match(/^(\d{4})-(\d{1,2})/);
    b.month=m?m[1]+"-"+pad(Number(m[2])):toYmd(b.month).slice(0,7);
  });
  return target;
}
function normalizeRecord(entity,record){
  const key=ENTITY_KEY[entity];if(!key)return record;
  (DATE_FIELDS[key]||[]).forEach(f=>{if(record[f])record[f]=toYmd(record[f])||record[f];});
  if(key==="budgets"&&record.month){
    const m=String(record.month).match(/^(\d{4})-(\d{1,2})/);
    if(m)record.month=m[1]+"-"+pad(Number(m[2]));
  }
  return record;
}
function monthLabel(m){return new Date(m+"-01T00:00:00").toLocaleDateString("en-PH",{month:"long",year:"numeric"});}
function addMonths(m,delta){const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+delta,1);return d.getFullYear()+"-"+pad(d.getMonth()+1);}
function addDaysYmd(dateStr,delta){const d=new Date(dateStr+"T00:00:00");if(isNaN(d))return "";d.setDate(d.getDate()+delta);return ymd(d);}
function monthEndYmd(m=monthNow()){const [y,mo]=m.split("-").map(Number);return m+"-"+pad(new Date(y,mo,0).getDate());}
function daysUntilDate(dateStr){const d=new Date(dateStr+"T00:00:00");return isNaN(d)?0:Math.round((d-startOfToday())/864e5);}
const monthTx = m => state.transactions.filter(t => String(t.date).slice(0,7)===m);
const yearTx = y => state.transactions.filter(t => String(t.date).slice(0,4)===String(y));
const sum = (rows,type) => rows.filter(t=>t.type===type).reduce((a,t)=>a+Number(t.amount||0),0);
function categoryOptions(type,selected){return state.categories.filter(c=>c.type===type).map(c=>`<option ${c.name===selected?"selected":""} value="${esc(c.name)}">${esc(c.name)}</option>`).join("");}

/* ---------- API (JSONP) ---------- */
function apiError(msg,network){const e=new Error(msg);e.network=!!network;return e;}
function api(action,payload={}) {
  return new Promise((resolve,reject)=>{
    const url=window.FINANCE_CONFIG?.apiUrl||"";
    if(!url||url.includes("PASTE_YOUR")) return reject(apiError("Add your Apps Script Web App URL in config.js.",true));
    if(!navigator.onLine) return reject(apiError("You're offline.",true));
    const cb="ledgerly_cb_"+Date.now()+"_"+Math.floor(Math.random()*100000);
    const timer=setTimeout(()=>{delete window[cb];reject(apiError("Google Sheets did not respond. Check your connection or the deployment URL.",true));},20000);
    window[cb]=res=>{clearTimeout(timer);delete window[cb];if(res&&res.ok)resolve(res.data);else{let msg=res?.error||"API request failed.";if(/invalid record type/i.test(msg))msg="Backend is outdated. Update Code.gs, redeploy the Web App, then update config.js.";reject(apiError(msg,false));}};
    const params=new URLSearchParams({action,callback:cb});
    if(Object.keys(payload).length) params.set("payload",JSON.stringify(payload));
    const script=document.createElement("script");script.src=url+(url.includes("?")?"&":"?")+params.toString();
    script.onerror=()=>{clearTimeout(timer);delete window[cb];script.remove();reject(apiError("Could not reach Google Apps Script.",true));};
    script.onload=()=>script.remove();document.body.appendChild(script);
  });
}

/* ---------- sync status UI ---------- */
function whenText(iso){if(!iso)return "";return new Date(iso).toLocaleString("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});}
function syncMode(){
  if(state.syncing) return "busy";
  if(!navigator.onLine||state.online===false) return "off";
  if(outbox.length) return "busy";
  return state.online===true ? "on" : "busy";
}
function updateSyncUI(){
  try{renderNotices();}catch{}
  const mode=syncMode(),pending=outbox.length;
  const text = state.syncing ? "Syncing…" : mode==="off" ? (pending?`Offline · ${pending} pending`:"Offline · saved copy") : pending ? `${pending} pending` : mode==="on" ? "Connected" : "Connecting…";
  $("syncDot").classList.toggle("online",mode==="on");
  $("syncText").textContent=text;
  $("syncSub").textContent=state.lastSync?"Last sync "+whenText(state.lastSync):"Google Sheets";
  const chip=$("syncChip");chip.classList.toggle("hidden",mode==="on");chip.textContent=text;chip.dataset.state=mode;
  updateMoreSheet();
}

/* ---------- offline-first data layer ---------- */
function applyOp(target,op){
  const key=ENTITY_KEY[op.entity]; if(!key) return;
  const list=target[key]||(target[key]=[]);
  if(op.op==="save"){
    const i=list.findIndex(x=>String(x.id)===String(op.record.id));
    if(i>=0) list[i]={...list[i],...op.record}; else list.push({...op.record});
  } else target[key]=list.filter(x=>String(x.id)!==String(op.id));
}
let flushing=false;
function mutate(ops,msg){
  for(const op of ops){
    if(op.op==="save"){op.record.id=op.record.id||uid();normalizeRecord(op.entity,op.record);if(op.entity==="transaction")op.record.createdAt=op.record.createdAt||new Date().toISOString();}
    const id=op.op==="save"?op.record.id:op.id;
    let last=-1;
    for(let i=outbox.length-1;i>=0;i--){const o=outbox[i];if(o.entity===op.entity&&(o.op==="save"?o.record.id:o.id)===id){last=i;break;}}
    if(op.op==="save"&&last>=0&&outbox[last].op==="save"&&!(last===0&&flushing)) outbox[last].record={...outbox[last].record,...op.record};
    else outbox.push(op);
    applyOp(state,op);
  }
  persistQueue();persistCache();renderAll();updateSyncUI();
  toast(navigator.onLine?msg:"Saved on this device. It will upload when you're back online.");
  flushOutbox();
}
async function flushOutbox(){
  if(flushing) return {ok:false,busy:true};
  if(!outbox.length) return {ok:true};
  flushing=true;updateSyncUI();
  try{
    while(outbox.length){
      const op=outbox[0];
      try{
        if(op.op==="save") await api("save",{entity:op.entity,record:op.record});
        else await api("delete",{entity:op.entity,id:op.id});
        state.online=true;
      }catch(e){
        if(e.network){state.online=false;return {ok:false,network:true,error:e};}
        op.tries=(op.tries||0)+1;
        if(op.tries>=3){failed.push({...op,error:e.message});outbox.shift();persistQueue();toast("Google Sheets rejected a change: "+e.message);continue;}
        persistQueue();return {ok:false,error:e};
      }
      outbox.shift();persistQueue();
    }
    state.lastSync=new Date().toISOString();localStorage.setItem(LS.lastSync,state.lastSync);
    return {ok:true};
  } finally {flushing=false;updateSyncUI();}
}
let pendingLaunch=false;
async function sync({silent=false}={}){
  if(state.syncing) return;
  state.syncing=true;updateSyncUI();
  try{
    const f=await flushOutbox();
    if(f.busy) return;
    if(!f.ok){ if(f.error&&!f.network&&!silent) toast(f.error.message); return; }
    await api("processRecurring");
    const d=await api("getAll");state.backendVersion=typeof d._version==="string"?d._version:"";state.backendChecked=true;if(state.backendVersion!==EXPECTED_BACKEND&&!state.backendWarned){state.backendWarned=true;toast(`Backend ${state.backendVersion||"is outdated"}. Update Code.gs to v8 (widget summary and bills), then run setupSpreadsheet().`);}
    const merged={};DATA_KEYS.forEach(k=>merged[k]=Array.isArray(d[k])?d[k]:[]);
    outbox.forEach(op=>applyOp(merged,op));        // keep anything queued while we were fetching
    normalizeDates(merged);
    DATA_KEYS.forEach(k=>state[k]=merged[k]);
    state.online=true;state.lastSync=new Date().toISOString();localStorage.setItem(LS.lastSync,state.lastSync);
    persistCache();renderAll();
  }catch(e){
    if(e.network){state.online=false;if(!silent&&navigator.onLine)toast(e.message);else if(/config\.js/.test(e.message))toast(e.message);}
    else toast(e.message);
  }finally{
    state.syncing=false;updateSyncUI();
    if(pendingLaunch){pendingLaunch=false;runLaunchAction();}
  }
}
function save(entity,record,msg="Saved."){mutate([{op:"save",entity,record}],msg);}
function remove(entity,id){
  const rec=(state[ENTITY_KEY[entity]]||[]).find(x=>String(x.id)===String(id));
  mutate([{op:"delete",entity,id}],"Record deleted.");
  if(rec)toast("Record deleted.",{label:"Undo",run:()=>mutate([{op:"save",entity,record:{...rec}}],"Restored.")});
}

/* ---------- navigation ---------- */
const TITLES={dashboard:["OVERVIEW","Dashboard"],transactions:["ACTIVITY","Transactions"],accounts:["ACCOUNTS","Accounts"],budgets:["PLANNING","Budgets"],bills:["PLANNING","Bills"],map:["INSIGHTS","Spending map"],goals:["SAVING","Savings goals"],debts:["PAYOFF","Debts"],recurring:["AUTOMATION","Recurring transactions"],reports:["INSIGHTS","Reports"],calendar:["PLANNING","Calendar & history"],categories:["SETUP","Categories"]};
const MAIN_PAGES=["dashboard","transactions","accounts"];
function syncNav(){
  const name=state.page;
  document.querySelectorAll(".nav-item[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===name));
  document.querySelectorAll(".bn-item[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===name));
  $("bnMore").classList.toggle("active",!MAIN_PAGES.includes(name));
  $("bnMore").setAttribute("aria-expanded",String(!$("moreSheet").classList.contains("hidden")));
  document.querySelectorAll(".more-tile[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===name));
}
function page(name){
  if(!TITLES[name])return;
  state.page=name;
  document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+name));
  $("pageEyebrow").textContent=TITLES[name][0];$("pageTitle").textContent=TITLES[name][1];
  document.title=TITLES[name][1]+" · Ledgerly";
  closeSidebar();closeMoreSheet();syncNav();renderAll();window.scrollTo(0,0);
}
function openSidebar(){$("sidebar").classList.add("open");$("scrim").classList.remove("hidden");}
function closeSidebar(){$("sidebar").classList.remove("open");$("scrim").classList.add("hidden");}
function openMoreSheet(){closeSidebar();$("moreSheet").classList.remove("hidden");document.body.classList.add("sheet-open");updateMoreSheet();syncNav();}
function closeMoreSheet(){$("moreSheet").classList.add("hidden");document.body.classList.remove("sheet-open");syncNav();}
function updateMoreSheet(){
  if(!$("moreSheet"))return;
  const mode=syncMode();
  const stateEl=$("moreSyncState");
  if(stateEl){
    stateEl.textContent=state.syncing?"Syncing…":outbox.length?outbox.length+" pending":mode==="on"?"Connected":mode==="off"?"Offline":"Connecting…";
    stateEl.dataset.state=mode;
  }
  $("moreSyncSub").textContent=state.lastSync?"Last sync "+whenText(state.lastSync):"Google Sheets";
  const nextTheme=THEMES[(THEMES.indexOf(state.theme)+1)%THEMES.length];
  $("moreThemeSub").textContent=(state.theme==="material"?"Material · follows your phone's light/dark":THEME_NAME[state.theme]+" mode")+" · tap for "+THEME_NAME[nextTheme];
  if($("moreThemePill"))$("moreThemePill").textContent=THEME_NAME[state.theme];
  $("themeToggle").title=$("themeToggle").ariaLabel="Theme: "+THEME_NAME[state.theme]+" (tap for "+THEME_NAME[nextTheme]+")";
  const sun='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
  const moon='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/></svg>';
  const palette='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/></svg>';
  const icon=state.theme==="dark"?moon:state.theme==="light"?sun:palette;
  $("moreThemeIcon").innerHTML=icon;
  const topIcon=$("themeToggleIcon");
  if(topIcon)topIcon.innerHTML=icon;
  $("moreLastSync").textContent="Ledgerly "+APP_VERSION+" · "+(state.lastSync?"last sync "+whenText(state.lastSync):"not synced yet");
}

/* ---------- accounts ---------- */
function accountBalance(account){
  const opening=Number(account.openingBalance||0),name=account.name,card=isCard(account);
  const tx=state.transactions.filter(t=>t.account===name);
  const income=sum(tx,"Income"),expense=sum(tx,"Expense");
  const trIn=state.transfers.filter(t=>t.toAccount===name).reduce((a,t)=>a+Number(t.amount||0),0);
  const trOut=state.transfers.filter(t=>t.fromAccount===name).reduce((a,t)=>a+Number(t.amount||0),0);
  return card ? opening+expense-income+trOut-trIn : opening+income-expense+trIn-trOut;
}
function totalBalance(){
  if(!state.accounts.length) return state.transactions.reduce((a,t)=>a+(t.type==="Income"?1:-1)*Number(t.amount||0),0);
  return state.accounts.reduce((a,acc)=>a+(isCard(acc)?-1:1)*accountBalance(acc),0);
}
function liquidBalance(){
  if(!state.accounts.length) return round2(totalBalance());
  return round2(state.accounts.filter(a=>!isCard(a)).reduce((a,acc)=>a+accountBalance(acc),0));
}
function cardOutstanding(){
  return round2(state.accounts.filter(a=>isCard(a)).reduce((a,acc)=>a+Math.max(0,accountBalance(acc)),0));
}
function renderAccounts(){
  renderWallet();
  $("dashboardAccounts").innerHTML=state.accounts.map(a=>{const bal=accountBalance(a),card=isCard(a),color=accountColor(a);return `<div class="account-mini" style="--acc-dot:${color.from}"><span class="account-mini-name">${brandBadge(a,true)||`<i class="acc-dot"></i>`}${esc(a.name)}</span><strong class="${card?"expense-text":""}">${money(Math.abs(bal))}</strong><small>${card?"Outstanding":"Available"}</small></div>`;}).join("");
  const trs=[...state.transfers].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  $("transferRows").innerHTML=trs.slice(0,30).map(t=>`<tr><td>${fmtDate(t.date)}</td><td>${esc(t.fromAccount)}</td><td>${esc(t.toAccount)}</td><td>${esc(t.description||"—")}</td><td class="amount">${money(t.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-transfer="${esc(t.id)}">Edit</button><button class="small-action" data-delete-transfer="${esc(t.id)}">Delete</button></div></td></tr>`).join("");
  $("transferEmpty").classList.toggle("hidden",trs.length>0);
}
function nextDue(dueDay){
  const now=startOfToday();
  const mk=(y,m)=>new Date(y,m,Math.min(dueDay,new Date(y,m+1,0).getDate()));
  let d=mk(now.getFullYear(),now.getMonth());
  if(d<now) d=mk(now.getFullYear(),now.getMonth()+1);
  return d;
}
function renderCardReminders(){
  const now=startOfToday();
  const rs=state.accounts.filter(a=>isCard(a)&&Number(a.dueDay)>=1&&Number(a.dueDay)<=31).map(a=>{
    const bal=accountBalance(a),due=nextDue(Number(a.dueDay));
    return {account:a,bal,due,days:Math.round((due-now)/864e5)};
  }).filter(r=>r.bal>0.005&&r.days<=5);
  const html=rs.map(r=>{
    const when=r.days===0?"due today":r.days===1?"due tomorrow":`due in ${r.days} days`;
    return `<div class="budget-alert ${r.days<=2?"critical":""}"><div><strong>${esc(r.account.name)} payment ${when}</strong><span>${money(r.bal)} outstanding · due ${fmtDate(ymd(r.due))}</span></div><button class="small-action" data-pay-card="${esc(r.account.id)}">Record payment</button></div>`;
  }).join("");
  ["cardReminders","cardRemindersAccounts"].forEach(id=>{const el=$(id);if(el)el.innerHTML=html;});
  const sig=today()+"|"+rs.map(r=>r.account.id+":"+r.days).join(",");
  if(rs.length&&localStorage.getItem(LS.cardRem)!==sig){toast(`${rs[0].account.name} payment ${rs[0].days===0?"is due today":"is due in "+rs[0].days+" day(s)"}.`);localStorage.setItem(LS.cardRem,sig);}
}

/* ---------- budgets ---------- */
function effectiveBudgets(m){
  const latest=new Map();
  state.budgets.forEach(b=>{
    if(!b.month||!b.category||b.month>m)return;
    const cur=latest.get(b.category);
    if(!cur||b.month>=cur.month)latest.set(b.category,b);
  });
  // A budget that starts later still applies to earlier months (limits repeat; an earlier month has no plan of its own).
  const earliest=new Map();
  state.budgets.forEach(b=>{
    if(!b.month||!b.category||latest.has(b.category))return;
    const cur=earliest.get(b.category);
    if(!cur||b.month<cur.month)earliest.set(b.category,b);
  });
  earliest.forEach((b,c)=>latest.set(c,b));
  return [...latest.values()].sort((a,b)=>String(a.category).localeCompare(String(b.category)));
}
const DEBT_PAYMENT_RE=/^debt payment\b/i;
const isDebtPaymentTx=t=>!!t&&(DEBT_PAYMENT_RE.test(String(t.notes||"").trim())||DEBT_PAYMENT_RE.test(String(t.description||"").trim()));
const budgetExpensesFor=m=>monthTx(m).filter(t=>t.type==="Expense"&&!isDebtPaymentTx(t));
const isAutoPost=r=>!(r&&(r.autoPost===false||String(r.autoPost).toLowerCase()==="false"));
const isActiveRec=r=>!!r&&(r.active===true||String(r.active).toLowerCase()==="true");
function effectiveBudgetFor(m,category){return effectiveBudgets(m).find(b=>b.category===category)||null;}
function budgetAlerts(){
  const m=monthNow(),expenses=budgetExpensesFor(m);
  const alerts=effectiveBudgets(m).map(b=>{const spent=expenses.filter(t=>t.category===b.category).reduce((a,t)=>a+Number(t.amount),0),pct=b.limit?spent/b.limit*100:0;return {...b,spent,pct};}).filter(b=>b.pct>=80).sort((a,b)=>b.pct-a.pct);
  $("budgetAlertSummary").innerHTML=alerts.map(a=>`<div class="budget-alert ${a.pct>=100?"critical":""}"><div><strong>${a.pct>=100?"Budget exceeded":"Budget warning"}: ${esc(a.category)}</strong><span>${Math.round(a.pct)}% used · ${money(a.spent)} of ${money(a.limit)}</span></div></div>`).join("");
  const signature=alerts.map(a=>a.id+":"+Math.floor(a.pct>=100?100:80)).join("|");
  if(signature&&localStorage.getItem(LS.alerts)!==signature){const critical=alerts.some(a=>a.pct>=100);toast(critical?"A monthly budget has reached or exceeded 100%.":"A monthly budget has reached 80%.");}
  localStorage.setItem(LS.alerts,signature);
}
function renderBudgets(){
  budgetAlerts();const bm=$("budgetMonth");if(bm&&!bm.value)bm.value=monthNow();
  const m=(bm&&bm.value)||monthNow(),expenses=budgetExpensesFor(m);
  syncMonthLabels();
  const rows=effectiveBudgets(m);
  $("budgetList").innerHTML=rows.map(b=>{const spent=expenses.filter(t=>t.category===b.category).reduce((a,t)=>a+Number(t.amount),0),pct=b.limit?spent/b.limit*100:0;
    const source=b.month!==m?`<div class="budget-source">Recurring from ${monthLabel(b.month)}</div>`:"";
    return `<article class="budget-card"><div class="budget-head"><div><strong>${esc(b.category)}</strong>${source}</div><div class="row-actions"><button class="small-action" data-edit-budget="${esc(b.id)}">Edit</button><button class="small-action" data-delete-budget="${esc(b.id)}">Delete</button></div></div><div class="budget-numbers"><span>${money(spent)} spent</span><strong>${money(b.limit)} limit</strong></div><div class="progress ${pct>100?"over":""}"><span style="width:${Math.min(pct,100)}%"></span></div><div class="budget-foot"><span>${Math.round(pct)}% used</span><span>${money(Math.max(0,Number(b.limit)-spent))} remaining</span></div></article>`;
  }).join("")||'<article class="panel empty-state">No budgets for this month. Create a budget to start tracking spending limits.</article>';
}

/* ---------- goals ---------- */
function renderGoals(){
  const now=startOfToday();
  $("goalList").innerHTML=state.goals.map(g=>{
    const target=Number(g.target)||0,saved=Number(g.saved)||0,pct=target?Math.min(100,saved/target*100):0,remaining=Math.max(0,target-saved);
    let hint="";
    if(target>0&&remaining<=0) hint="Goal reached";
    else if(g.deadline){
      const days=Math.ceil((new Date(g.deadline+"T00:00:00")-now)/864e5);
      if(days<=0) hint=`Deadline passed · ${money(remaining)} still to go`;
      else hint=`${money(remaining/Math.max(1,Math.ceil(days/30.4375)))} per month to finish by ${fmtDate(g.deadline)}`;
    } else hint=`${money(remaining)} to go`;
    return `<article class="goal-card"><div class="budget-head"><strong>${esc(g.name)}</strong><div class="row-actions"><button class="small-action" data-edit-goal="${esc(g.id)}">Edit</button><button class="small-action" data-delete-goal="${esc(g.id)}">Delete</button></div></div><div class="goal-amount">${money(saved)}<small> of ${money(target)}</small></div><div class="progress"><span style="width:${pct}%"></span></div><div class="budget-foot"><span>${Math.round(pct)}% saved</span><span>${esc(hint)}</span></div>${g.note?`<div class="tx-note">${esc(g.note)}</div>`:""}<button class="secondary-btn goal-fund" data-fund-goal="${esc(g.id)}">＋ Add funds</button></article>`;
  }).join("")||'<article class="panel empty-state">No savings goals yet. Create one to track progress toward something you are saving for.</article>';
}
function goalModal(existing={}){
  openModal(existing.id?"Edit goal":"New savings goal",
   field("Goal name","name",input("name",existing.name||"","text",'required placeholder="e.g. Emergency fund"'),true)+
   field("Target (PHP)","target",input("target",existing.target||"","number",'min="1" step="0.01" inputmode="decimal" required'))+
   field("Saved so far (PHP)","saved",input("saved",existing.saved||0,"number",'min="0" step="0.01" inputmode="decimal"'))+
   field("Target date (optional)","deadline",input("deadline",existing.deadline||"","date"))+
   field("Note","note",input("note",existing.note||"","text",'placeholder="Optional"')),
   async d=>{save("goal",{...existing,...d,target:Number(d.target),saved:Number(d.saved)||0},"Goal saved.");closeModal();});
}
function fundModal(g){
  openModal("Add funds · "+g.name,
   field("Amount (PHP) — negative to withdraw","amount",input("amount","","number",'step="0.01" inputmode="decimal" required'),true)+
   `<div class="field full"><div class="helper-note">Goals are for tracking only. They do not move money or change account balances.</div></div>`,
   async d=>{save("goal",{...g,saved:Math.max(0,round2(Number(g.saved||0)+Number(d.amount)))},"Goal updated.");closeModal();});
  $("f_amount").focus();
}

/* ---------- debts ---------- */
function debtStats(){
  const open=state.debts.filter(d=>Number(d.balance)>0.004);
  const total=open.reduce((a,d)=>a+Number(d.balance||0),0);
  const original=open.reduce((a,d)=>a+Number(d.originalBalance||d.balance||0),0);
  const minimum=open.reduce((a,d)=>a+Number(d.minimumPayment||0),0);
  const weighted=open.reduce((a,d)=>a+Number(d.balance||0)*Number(d.interestRate||0),0);
  const due=open.filter(d=>Number(d.dueDay)>=1&&Number(d.dueDay)<=31).map(d=>nextDue(Number(d.dueDay))).sort((a,b)=>a-b)[0]||null;
  return {open,total,original,minimum,apr:total?weighted/total:0,nextDue:due};
}
function payoffEstimate(balance,apr,payment){
  let b=Number(balance)||0;
  const r=(Number(apr)||0)/1200,p=Number(payment)||0;
  if(b<=0)return {months:0,interest:0};
  if(p<=0||(r>0&&p<=b*r))return null;
  let months=0,interest=0;
  while(b>0.004&&months<600){
    const charge=b*r;interest+=charge;b=b+charge-p;months++;
  }
  if(b>0.004)return null;
  return {months,interest:round2(interest)};
}
function upcomingDebtMinimums(m){
  if(m<monthNow())return {total:0,count:0};
  let total=0,count=0;
  state.debts.forEach(d=>{
    const balance=Number(d.balance)||0,min=Number(d.minimumPayment)||0;
    if(balance<=0||min<=0)return;
    const paid=String(d.lastPaymentDate||"").slice(0,7)===m?Number(d.lastPaymentAmount||0):0;
    const remaining=Math.max(0,min-paid);
    if(remaining<=0)return;
    total+=Math.min(remaining,balance);count++;
  });
  return {total,count};
}
function debtDueBetween(from,through){
  const out=[];
  if(!from||!through||from>through)return out;
  const startMonth=from.slice(0,7),endMonth=through.slice(0,7);
  state.debts.forEach(d=>{
    const balance=Number(d.balance)||0,min=Number(d.minimumPayment)||0,dueDay=Number(d.dueDay);
    if(balance<=0||min<=0||!(dueDay>=1&&dueDay<=31))return;
    let m=startMonth,guard=0;
    while(m<=endMonth&&guard++<12){
      const [y,mo]=m.split("-").map(Number),last=new Date(y,mo,0).getDate(),dueDate=m+"-"+pad(Math.min(dueDay,last));
      const paid=String(d.lastPaymentDate||"").slice(0,7)===m?Number(d.lastPaymentAmount||0):0;
      const remaining=Math.max(0,Math.min(min-paid,balance));
      if(remaining>0){
        if(dueDate>=from&&dueDate<=through)out.push({date:dueDate,amount:remaining,name:d.name,type:"Debt",overdue:false});
        else if(dueDate<from&&m===startMonth)out.push({date:from,dueDate,amount:remaining,name:d.name,type:"Debt",overdue:true});
      }
      m=addMonths(m,1);
    }
  });
  return out.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
}
function renderDebts(){
  if(!$("debtList"))return;
  const stats=debtStats();
  $("debtTotal").textContent=money(stats.total);
  $("debtMinimum").textContent=money(stats.minimum);
  $("debtApr").textContent=stats.apr.toFixed(2)+"%";
  $("debtNextDue").textContent=stats.nextDue?fmtDate(ymd(stats.nextDue)):"—";
  $("debtSummarySub").textContent=stats.open.length?`${stats.open.length} active debt${stats.open.length===1?"":"s"} · ${money(stats.original)} original`:"No active debt balances";
  $("debtList").innerHTML=state.debts.map(d=>{
    const balance=Number(d.balance)||0,original=Math.max(balance,Number(d.originalBalance)||balance),apr=Number(d.interestRate)||0,min=Number(d.minimumPayment)||0;
    const paidPct=original>0?Math.max(0,Math.min(100,(original-balance)/original*100)):0;
    const payoff=balance>0?payoffEstimate(balance,apr,min):{months:0,interest:0};
    const payoffText=balance<=0?"Paid off":payoff?`About ${payoff.months} month${payoff.months===1?"":"s"} at the minimum payment · ${money(payoff.interest)} estimated interest`:min<=0?"Set a minimum payment to estimate payoff":"Minimum payment does not cover interest";
    const meta=[d.type,d.lender,apr?`${apr}% APR`:""].filter(Boolean).join(" · ");
    const due=Number(d.dueDay)>=1?`Due day ${Number(d.dueDay)}`:"No due day";
    const last=d.lastPaymentDate?(String(d.lastPaymentDate).slice(0,7)===monthNow()?`Paid this month${d.lastPaymentAmount?` · ${money(d.lastPaymentAmount)}`:""}`:`Last payment ${fmtDate(d.lastPaymentDate)}${d.lastPaymentAmount?` · ${money(d.lastPaymentAmount)}`:""}`):"";
    return `<article class="debt-card"><div class="budget-head"><div><strong>${esc(d.name)}</strong><div class="debt-meta">${esc(meta||"Debt")}</div></div><div class="row-actions"><button class="small-action" data-edit-debt="${esc(d.id)}">Edit</button><button class="small-action" data-delete-debt="${esc(d.id)}">Delete</button></div></div><div class="debt-amount">${money(balance)}<small> of ${money(original)} original</small></div><div class="progress"><span style="width:${paidPct}%"></span></div><div class="budget-foot"><span>${Math.round(paidPct)}% paid</span><span>${esc(due)}</span></div><div class="debt-detail"><span>${payoffText}</span>${last?`<span>${esc(last)}</span>`:""}${d.notes?`<span class="tx-note">${esc(d.notes)}</span>`:""}</div>${balance>0?`<button class="secondary-btn debt-pay" data-pay-debt="${esc(d.id)}">Record payment</button>`:""}</article>`;
  }).join("")||'<article class="panel empty-state">No debts yet. Add a loan or credit card balance to track payoff progress.</article>';
}
function debtModal(existing={}){
  const types=["Credit card","Personal loan","Car loan","Home loan","Student loan","Other"];
  openModal(existing.id?"Edit debt":"Add debt",
   field("Debt name","name",input("name",existing.name||"","text",'required placeholder="e.g. Car loan"'),true)+
   field("Type","type",select("type",types,existing.type||types[1]))+
   field("Lender (optional)","lender",input("lender",existing.lender||"","text",'placeholder="e.g. BPI"' ))+
   field("Current balance (PHP)","balance",input("balance",existing.balance||"","number",'min="0" step="0.01" inputmode="decimal" required'))+
   field("Original amount (PHP)","originalBalance",input("originalBalance",existing.originalBalance||"","number",'min="0" step="0.01" inputmode="decimal" placeholder="Defaults to current balance"'))+
   field("Interest rate (% per year)","interestRate",input("interestRate",existing.interestRate||"","number",'min="0" step="0.01" inputmode="decimal" placeholder="e.g. 12.5"'))+
   field("Minimum payment (PHP / month)","minimumPayment",input("minimumPayment",existing.minimumPayment||"","number",'min="0" step="0.01" inputmode="decimal"'))+
   field("Due day of month","dueDay",input("dueDay",existing.dueDay||"","number",'min="1" max="31" step="1" inputmode="numeric" placeholder="e.g. 15"'))+
   field("Start date (optional)","startDate",input("startDate",existing.startDate||"","date"))+
   field("Notes","notes",textarea("notes",existing.notes||"",'placeholder="Monthly amortization, promo details…"'),true),
   async d=>{
    const balance=Number(d.balance),original=Number(d.originalBalance||d.balance),rate=Number(d.interestRate||0),min=Number(d.minimumPayment||0);
    if(!(balance>=0))throw new Error("Enter a valid current balance.");
    if(!(original>=0))throw new Error("Enter a valid original amount.");
    if(rate<0||min<0)throw new Error("Interest and minimum payment cannot be negative.");
    save("debt",{...existing,...d,balance:round2(balance),originalBalance:round2(original),interestRate:round2(rate),minimumPayment:round2(min),dueDay:d.dueDay?Math.min(31,Math.max(1,Number(d.dueDay))):""},"Debt saved.");
    closeModal();
   });
}
function debtPaymentModal(d){
  const balance=Number(d.balance)||0;
  if(balance<=0){toast("This debt is already paid off.");return;}
  const cats=state.categories.filter(c=>c.type==="Expense").map(c=>c.name);
  const accs=accountNames(),lastAcc=localStorage.getItem(LS.lastAcc),acc=accs.includes(lastAcc)?lastAcc:accs[0];
  const cat=cats.find(x=>/debt|loan/i.test(x))||cats[0]||"";
  openModal("Record payment · "+d.name,
   field("Payment amount (PHP)","amount",input("amount","","number",`min="0.01" max="${balance}" step="0.01" inputmode="decimal" required`),true)+
   field("Payment date","date",input("date",today(),"date","required"))+
   `<div class="field full"><label class="check"><input type="checkbox" id="f_logExpense" name="logExpense"> Also add an expense transaction</label><div class="helper-note">The payment always reduces this debt balance. Account money only moves if you check the box. Interest is not added automatically.</div></div>`+
   `<div class="field full hidden" id="debtExpenseFields">${field("Pay from account","debtAccount",select("debtAccount",accs,acc))+field("Expense category","debtCategory",select("debtCategory",cats,cat))}</div>`,
   async p=>{
    const amount=round2(Number(p.amount));
    if(!(amount>0))throw new Error("Enter a valid payment amount.");
    if(amount>balance)throw new Error("Payment cannot be more than the outstanding balance.");
    if(p.logExpense==="on"){
      if(!cats.length)throw new Error("Add an expense category before logging a payment as an expense.");
      if(!p.debtAccount)throw new Error("Choose the account the payment came from.");
      if(!p.debtCategory)throw new Error("Choose an expense category.");
      localStorage.setItem(LS.lastAcc,p.debtAccount);
    }
    const date=toYmd(p.date)||today(),sameMonth=String(d.lastPaymentDate||"").slice(0,7)===date.slice(0,7),paidSoFar=sameMonth?Number(d.lastPaymentAmount||0):0,updated={...d,balance:round2(balance-amount),lastPaymentDate:date,lastPaymentAmount:round2(paidSoFar+amount)};
    const ops=[{op:"save",entity:"debt",record:updated}];
    if(p.logExpense==="on")ops.push({op:"save",entity:"transaction",record:{id:uid(),date,type:"Expense",category:p.debtCategory,description:"Debt payment – "+d.name,account:p.debtAccount,amount,createdAt:new Date().toISOString(),notes:"Debt payment"}});
    mutate(ops,"Debt payment recorded.");
    closeModal();
   });
  const cb=$("f_logExpense"),box=$("debtExpenseFields"),sync=()=>box.classList.toggle("hidden",!cb.checked);
  cb.onchange=sync;sync();$("f_amount").focus();
}

function cashPlanSnapshot(){
  const now=today(),tomorrow=addDaysYmd(now,1),cash=liquidBalance(),cards=cardOutstanding();
  const incomeSchedules=activeRecurring("Income"),payday=upcomingSalary(45),horizon=payday?payday.date:monthEndYmd();
  const bills=recurringDueBetween("Expense",tomorrow,horizon),debts=debtDueBetween(now,horizon);
  const obligations=[...bills,...debts].sort((a,b)=>a.date.localeCompare(b.date)||String(a.name).localeCompare(String(b.name)));
  const billsTotal=round2(bills.reduce((a,b)=>a+b.amount,0)),debtTotal=round2(debts.reduce((a,b)=>a+b.amount,0)),totalDue=round2(billsTotal+debtTotal);
  const dueBefore=payday?round2(obligations.filter(o=>o.date<payday.date).reduce((a,o)=>a+o.amount,0)):0;
  const salary=payday?payday.amount:0,beforeGap=round2(cash-dueBefore),afterGap=payday?round2(cash+salary-totalDue):0;
  let status="covered",tone="good",label="Covered until payday",note="";
  if(payday&&beforeGap<0){
    status="short";tone="critical";label="Short before payday";
    note=`Cash is <strong>${money(-beforeGap)}</strong> short of the <strong>${money(dueBefore)}</strong> due before your ${fmtDate(payday.date)} payday.`;
  }else if(payday&&afterGap<0){
    status="short";tone="critical";label="Short even with payday";
    note=`Even with <strong>${money(salary)}</strong> arriving ${fmtDate(payday.date)}, bills and debt through payday exceed cash by <strong>${money(-afterGap)}</strong>.`;
  }else if(payday){
    if(totalDue)note=`Cash covers <strong>${money(dueBefore)}</strong> due before payday; <strong>${money(cash+salary-totalDue)}</strong> projected after obligations through ${fmtDate(payday.date)}.`;
    else{tone="neutral";label="No bills due before payday";note=`No bills or debt minimums due before ${fmtDate(payday.date)}.`;}
  }else if(!incomeSchedules.length){
    tone=totalDue?"warn":"neutral";label="No salary schedule";
    note=totalDue?`<strong>${money(totalDue)}</strong> is due this month, but no salary schedule is set.`:`No salary schedule is set, so Ledgerly cannot forecast payday.`;
  }else{
    tone=totalDue>cash?"warn":"neutral";label="No payday in 45 days";
    note=`No payday within 45 days; showing obligations through ${fmtDate(horizon)}.`;
  }
  return {cash,cards,payday,hasIncomeSchedule:incomeSchedules.length>0,bills,debts,obligations,billsTotal,debtTotal,totalDue,dueBefore,beforeGap,afterGap,status,tone,label,note,nextBill:bills[0]||null,nextDebt:debts[0]||null,nextDue:obligations[0]||null,usingFallback:!state.accounts.length};
}
function cashPlanHtml(p){
  const days=p.payday?daysUntilDate(p.payday.date):0;
  const paySmall=p.payday?`${fmtDate(p.payday.date)} · ${days} day${days===1?"":"s"}`:p.hasIncomeSchedule?"Next date over 45 days out":"Add recurring income";
  const billsSmall=p.bills.length?`${p.bills.length} upcoming · next ${fmtDate(p.nextBill.date)}`:"No upcoming bills";
  const debtSmall=p.nextDebt?`${esc(p.nextDebt.name)} · ${p.nextDebt.overdue?"overdue":"due"} ${fmtDate(p.nextDebt.overdue?p.nextDebt.dueDate:p.nextDebt.date)}`:p.debts.length?`${p.debts.length} due`:"No debt minimums due";
  const cashSmall=p.usingFallback?"Net transaction estimate":p.cards?`${money(p.cards)} card outstanding`:"Cash, bank, and e-wallet";
  return `<div class="insight-plan"><div class="insight-plan-head"><span>CASH PLAN</span><span class="plan-status ${p.tone}">${esc(p.label)}</span></div><div class="insight-plan-grid"><div><span>Cash on hand</span><strong>${money(p.cash)}</strong><small>${cashSmall}</small></div><div><span>Bills due</span><strong>${money(p.billsTotal)}</strong><small>${billsSmall}</small></div><div><span>Debt due</span><strong>${money(p.debtTotal)}</strong><small>${debtSmall}</small></div><div><span>Next payday</span><strong>${p.payday?money(p.payday.amount):p.hasIncomeSchedule?"Over 45 days":"Not scheduled"}</strong><small>${paySmall}</small></div></div><p class="insight-plan-note ${p.tone}">${p.note}</p></div>`;
}

/* ---------- dashboard & transactions ---------- */
function moneyInsight(rows,m){
  const inc=sum(rows,"Income"),exp=sum(rows,"Expense"),net=inc-exp;
  const snap=budgetSnapshot(m),budgetItems=snap.items,totalBudget=snap.totalLimit,bExp=snap.totalSpent;
  const over=budgetItems.filter(b=>b.pct>100).sort((a,b)=>b.pct-a.pct);
  const near=budgetItems.filter(b=>b.pct>=80&&b.pct<=100).sort((a,b)=>b.pct-a.pct);
  const debt=debtStats();
  const prevExp=sum(monthTx(addMonths(m,-1)),"Expense");
  const now=monthNow(),daysInMonth=new Date(Number(m.slice(0,4)),Number(m.slice(5,7)),0).getDate(),daysElapsed=m===now?Number(today().slice(8,10)):daysInMonth;
  const rate=inc>0?net/inc*100:0;
  const topExp=[...catTotals(rows)].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1])[0];
  const current=m===now,plan=current?cashPlanSnapshot():null;
  const planUseful=!!(plan&&(plan.cash||plan.obligations.length||state.accounts.length||state.recurring.length||state.transactions.length));
  if(!rows.length&&!budgetItems.length&&!debt.open.length&&!planUseful)return `<p class="insight-empty">No activity recorded for <strong>${esc(monthLabel(m))}</strong> yet. Add income or expenses and a short money-flow summary will appear here.</p>`;
  const tiles=[];
  if(inc||exp){
    tiles.push({kicker:"CASH FLOW",tone:net>=0?"good":"warn",title:inc>0?`${rate.toFixed(0)}% savings rate`:"No income logged",detail:inc>0?(net>=0?`Kept ${money(net)} from ${money(inc)} income.`:`Spent ${money(-net)} more than income.`):`${money(exp)} spent with no income recorded.`});
  }else{
    tiles.push({kicker:"CASH FLOW",tone:"neutral",title:"No activity yet",detail:`Nothing logged for ${monthLabel(m)}.`});
  }
  if((totalBudget?bExp:exp)>0&&m===now&&daysElapsed>0){
    const projected=(totalBudget?bExp:exp)/daysElapsed*daysInMonth;
    const prevDelta=prevExp?`${Math.abs((projected-prevExp)/prevExp*100).toFixed(0)}% ${projected>=prevExp?"above":"below"} last month`:"";
    if(totalBudget){
      const overProjected=projected-totalBudget;
      tiles.push({kicker:"SPENDING PACE",tone:overProjected>0?"warn":"good",title:overProjected>0?`Projected ${money(overProjected)} over budget`:"On pace to stay within budget",detail:`At this rate, ${money(projected)} by month-end${prevDelta?` · ${prevDelta}`:""}.`});
    }else{
      tiles.push({kicker:"SPENDING PACE",tone:"neutral",title:`${money(projected)} projected`,detail:`By month-end at the current pace${prevDelta?` · ${prevDelta}`:""}.`});
    }
  }else if(exp>0){
    const delta=prevExp?(exp-prevExp)/prevExp*100:null;
    tiles.push({kicker:"SPENDING",tone:delta===null?"neutral":delta>0?"warn":"good",title:delta===null?`${money(exp)} spent`:`${Math.abs(delta).toFixed(0)}% ${delta>=0?"higher":"lower"} than last month`,detail:delta===null?`No previous-month spending to compare.`:`${money(exp)} this month versus ${money(prevExp)} last month.`});
  }else if(totalBudget){
    tiles.push({kicker:"SPENDING PACE",tone:"good",title:"No spending yet",detail:`${money(totalBudget)} of budget available this month.`});
  }
  if(budgetItems.length){
    tiles.push({kicker:"BUDGETS",tone:over.length?"critical":near.length?"warn":"good",title:over.length?`${over.length} budget${over.length===1?"":"s"} over limit`:near.length?`${near.length} budget${near.length===1?"":"s"} near limit`:"All budgets on track",detail:over.length?`${over.slice(0,2).map(b=>`${esc(b.category)} at ${Math.round(b.pct)}%`).join(" · ")}${over.length>2?" · …":""}`:near.length?`${near.slice(0,2).map(b=>`${esc(b.category)} at ${Math.round(b.pct)}%`).join(" · ")}`:`${money(Math.max(0,totalBudget-exp))} unspent against the plan.`});
  }else{
    tiles.push({kicker:"BUDGETS",tone:"neutral",title:"No budget plan",detail:"Set category limits to make safe-to-spend more useful."});
  }
  if(debt.open.length){
    const highest=[...debt.open].sort((a,b)=>Number(b.interestRate||0)-Number(a.interestRate||0))[0];
    const share=inc>0?debt.minimum/inc*100:0;
    tiles.push({kicker:"DEBT",tone:share>50?"warn":"neutral",title:`${money(debt.total)} outstanding`,detail:`${money(debt.minimum)}/mo minimum${highest&&Number(highest.interestRate)>0?` · highest ${esc(highest.name)} at ${Number(highest.interestRate).toFixed(1)}%`:""}${share>0?` · ${share.toFixed(0)}% of income`:""}.`});
  }else if(topExp){
    const share=exp?topExp[1]/exp*100:0;
    tiles.push({kicker:"TOP CATEGORY",tone:share>50?"warn":"neutral",title:`${esc(topExp[0])} leads spending`,detail:`${money(topExp[1])} · ${share.toFixed(0)}% of all expenses this month.`});
  }
  const bits=[];
  if(inc||exp)bits.push(`In ${esc(monthLabel(m))} you earned <strong>${money(inc)}</strong> and spent <strong>${money(exp)}</strong>`+(net>=0?`, keeping <strong>${money(net)}</strong>.`:` — a shortfall of <strong>${money(-net)}</strong>.`));
  else bits.push(`No transactions are recorded for <strong>${esc(monthLabel(m))}</strong> yet.`);
  if(topExp)bits.push(`Most spending went to <strong>${esc(topExp[0])}</strong> (${money(topExp[1])}, ${exp?Math.round(topExp[1]/exp*100):0}% of expenses).`);
  const prevCats=[-1,-2,-3].map(x=>catTotals(monthTx(addMonths(m,x))));
  let spike=null;
  [...catTotals(rows)].sort((a,b)=>b[1]-a[1]).slice(0,3).forEach(([name,value])=>{
    const vals=prevCats.map(c=>c.get(name)||0).filter(v=>v>0);
    if(vals.length<2||value<500)return;
    const avg=vals.reduce((a,b)=>a+b,0)/vals.length;
    if(avg>0&&value>avg*1.6&&(!spike||value/avg>spike.ratio))spike={name,ratio:value/avg};
  });
  if(spike)bits.push(`Spending on <strong>${esc(spike.name)}</strong> is about <strong>${spike.ratio.toFixed(1)}×</strong> its recent average.`);
  const recurring=state.recurring.filter(r=>(r.active===true||String(r.active).toLowerCase()==="true")&&r.type==="Expense").reduce((a,r)=>{
    const f=String(r.frequency||"Monthly"),mult=f==="Daily"?30.4375:f==="Weekly"?4.345:f==="Yearly"?1/12:1;
    return a+(Number(r.amount)||0)*mult;
  },0);
  if(recurring>0)bits.push(`Recurring expenses work out to about <strong>${money(recurring)}</strong> a month.`);
  let tip="Keep logging expenses daily so the forecast and budgets stay accurate.";
  if(over.length)tip="Trim the over-budget categories first; they are pulling the whole plan down.";
  else if(near.length)tip="A few budgets are close to their limit, so slow down in those categories.";
  else if(inc>0&&rate<10)tip="Aim to keep at least 10% of income before increasing discretionary spending.";
  else if(debt.open.length&&debt.apr>=20)tip="Prioritize the highest-interest debt while keeping minimums current.";
  else if(!budgetItems.length)tip="Set category budgets to turn this month's activity into a usable spending plan.";
  const tips=[];
  if(current&&plan){
    if(plan.status==="short"&&plan.payday)tips.push(`Cover the gap before ${fmtDate(plan.payday.date)} by moving money from savings, delaying a nonessential purchase, or asking about a due-date change.`);
    else if(!plan.hasIncomeSchedule)tips.push("Add your salary as an active recurring income entry with the next pay date so Ledgerly can forecast payday timing.");
    else if(!plan.payday)tips.push("Update the next date on your recurring salary so the cash plan can find your payday.");
    if(plan.nextDebt&&tips.length<3&&daysUntilDate(plan.nextDebt.date)<=14){
      const days=daysUntilDate(plan.nextDebt.date),when=plan.nextDebt.overdue?"is overdue":days===0?"is due today":`is due in ${days} day${days===1?"":"s"}`;
      tips.push(`Set aside <strong>${money(plan.nextDebt.amount)}</strong> for <strong>${esc(plan.nextDebt.name)}</strong>; the minimum ${when}.`);
    }
    if(snap.hasBudget&&tips.length<3){
      if(snap.over)tips.push(`Spending plus bills still due is <strong>${money(-snap.safe)}</strong> over budget; trim the categories marked over plan.`);
      else if(snap.safe>0)tips.push(`After this month's bills still due, your budget leaves <strong>${money(snap.safe)}</strong>${snap.daysLeft?` (~${money(snap.daily)}/day for ${snap.daysLeft} day${snap.daysLeft===1?"":"s"})`:""}.`);
    }else if(!snap.hasBudget&&tips.length<3){
      tips.push("Set category budgets so Ledgerly can turn this cash plan into a daily spending limit.");
    }
    if(plan.nextBill&&tips.length<3){
      const days=daysUntilDate(plan.nextBill.date);
      if(days<=7)tips.push(`Your next bill, <strong>${esc(plan.nextBill.name)}</strong> (${money(plan.nextBill.amount)}), is due ${days===0?"today":`in ${days} day${days===1?"":"s"}`}.`);
    }
    if(debt.open.length&&debt.apr>=20&&tips.length<3)tips.push("Prioritize the highest-interest debt while keeping every minimum current.");
    if(inc>0&&rate<10&&tips.length<3)tips.push("Aim to keep at least 10% of income before increasing discretionary spending.");
    if(!tips.length)tips.push("Keep logging bills, salary, and debt due dates so this plan stays accurate.");
  }
  if(!current||!tips.length)bits.push(`<strong>Next step:</strong> ${tip}`);
  const grid=tiles.slice(0,4).map(t=>`<div class="insight-tile ${t.tone}"><span class="insight-kicker">${t.kicker}</span><strong>${t.title}</strong><small>${t.detail}</small></div>`).join("");
  const planHtml=current&&plan?cashPlanHtml(plan):"";
  const tipsHtml=tips.length?`<div class="insight-tips-head">MONEY TIPS</div><ul class="insight-tips">${tips.map(t=>`<li>${t}</li>`).join("")}</ul>`:"";
  return `${planHtml}<div class="insight-grid">${grid}</div><p class="insight-summary">${bits.join(" ")}</p>${tipsHtml}`;
}
function renderDashboard(){
  const m=$("dashMonth").value||monthNow();$("dashMonth").value=m;syncMonthLabels();const rows=monthTx(m),inc=sum(rows,"Income"),exp=sum(rows,"Expense");
  $("totalBalance").textContent=money(totalBalance());$("totalIncome").textContent=money(inc);$("totalExpense").textContent=money(exp);$("netFlow").textContent=money(inc-exp);
  const ins=$("insightText");if(ins)ins.innerHTML=moneyInsight(rows,m);renderDashboardBudget(rows,m);
  const days=new Date(Number(m.slice(0,4)),Number(m.slice(5,7)),0).getDate(),labels=Array.from({length:days},(_,i)=>String(i+1));
  const byDay=type=>labels.map((_,i)=>rows.filter(t=>t.type===type&&Number(String(t.date).slice(8,10))===i+1).reduce((a,t)=>a+Number(t.amount),0));
  const palette=chartPalette();
  chart("cashflowChart","line",{labels,datasets:[{label:"Income",data:byDay("Income"),borderColor:palette.income,backgroundColor:palette.income+"18",fill:true,tension:.35},{label:"Expenses",data:byDay("Expense"),borderColor:palette.expense,backgroundColor:palette.expense+"18",fill:true,tension:.35}]});
  const cats=[...catTotals(rows)].map(([name,value])=>({name,value})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
  chart("categoryChart","doughnut",{labels:cats.map(x=>x.name),datasets:[{data:cats.map(x=>x.value),backgroundColor:palette.cats,borderWidth:0}]});
  $("categoryLegend").innerHTML=cats.slice(0,5).map((x,i)=>`<div class="legend-item"><span class="legend-name"><i class="legend-dot" style="background:${palette.cats[i]}"></i>${esc(x.name)}</span><strong>${money(x.value)}</strong></div>`).join("")||'<div class="empty-state">No expenses this month.</div>';
  const recent=[...state.transactions].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6);
  $("recentRows").innerHTML=recent.map(transactionRow).join("")||'<tr><td colspan="5" class="empty-state">No transactions recorded yet.</td></tr>';
  $("recentCards").innerHTML=recent.map(recentCard).join("")||'<div class="empty-state">No transactions recorded yet.</div>';
}
function addRecurringInterval(dateStr,freq){
  const d=new Date(dateStr+"T00:00:00");
  if(isNaN(d))return "";
  if(freq==="Daily")d.setDate(d.getDate()+1);
  else if(freq==="Weekly")d.setDate(d.getDate()+7);
  else if(freq==="Monthly")d.setMonth(d.getMonth()+1);
  else if(freq==="Yearly")d.setFullYear(d.getFullYear()+1);
  else return "";
  return ymd(d);
}
function activeRecurring(type){
  return state.recurring.filter(r=>{
    const active=r.active===true||String(r.active).toLowerCase()==="true";
    return active&&r.type===type&&r.nextDate&&r.frequency;
  });
}
function recurringOccurrences(r,from,through){
  const out=[];
  if(!r||!from||!through||from>through)return out;
  let d=toYmd(r.nextDate),guard=0;
  if(!d)return out;
  while(d&&d<from&&guard++<400){d=addRecurringInterval(d,r.frequency);if(!d)return out;}
  while(d&&d<=through&&guard++<600){
    out.push({date:d,amount:Number(r.amount)||0,name:r.description||r.category||r.type,type:r.type,schedule:r});
    d=addRecurringInterval(d,r.frequency);
  }
  return out;
}
function recurringDueBetween(type,from,through,schedules){
  const list=schedules||activeRecurring(type),out=[];
  list.forEach(r=>out.push(...recurringOccurrences(r,from,through)));
  return out.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
}
function upcomingSalary(maxDays=45){
  const active=activeRecurring("Income");
  if(!active.length)return null;
  const salary=active.filter(r=>/salary|payroll|sweldo|wage|payday/i.test((r.category||"")+" "+(r.description||"")));
  const from=addDaysYmd(today(),1),through=addDaysYmd(today(),maxDays);
  let items=salary.length?recurringDueBetween("Income",from,through,salary):[],salaryLike=salary.length>0;
  if(!items.length){items=recurringDueBetween("Income",from,through,active);salaryLike=false;}
  if(!items.length)return null;
  const date=items[0].date,same=items.filter(x=>x.date===date);
  return {date,amount:round2(same.reduce((a,x)=>a+x.amount,0)),items:same,salaryLike,names:[...new Set(same.map(x=>x.name))].join(", ")};
}
function upcomingBills(m){
  if(m<monthNow())return {total:0,count:0};
  const [y,mo]=m.split("-").map(Number),start=m+"-01",end=m+"-"+pad(new Date(y,mo,0).getDate()),cutoff=m===monthNow()?today():"";
  let total=0,count=0;
  state.recurring.forEach(r=>{
    if(!isActiveRec(r)||r.type!=="Expense"||!r.nextDate||!r.frequency)return;
    let d=toYmd(r.nextDate),guard=0;
    if(!d)return;
    const manual=!isAutoPost(r);
    // A manual bill that is overdue and still unlogged counts once toward the current month.
    if(manual&&cutoff&&d<start){total+=Number(r.amount)||0;count++;}
    while(d&&d<start&&guard++<240){d=addRecurringInterval(d,r.frequency);if(!d)break;}
    while(d&&d<=end&&guard++<400){
      const unposted=manual&&cutoff&&d<=cutoff&&d>=start;
      if(!cutoff||d>cutoff||unposted){total+=Number(r.amount)||0;count++;}
      d=addRecurringInterval(d,r.frequency);
    }
  });
  return {total,count};
}
function budgetSnapshot(m){
  const expenses=budgetExpensesFor(m),budgets=effectiveBudgets(m);
  const spentMap=new Map();
  expenses.forEach(t=>spentMap.set(t.category,(spentMap.get(t.category)||0)+Number(t.amount||0)));
  const items=budgets.map(b=>{const spent=spentMap.get(b.category)||0,limit=Number(b.limit)||0;return {...b,spent,limit,pct:limit?spent/limit*100:0};});
  const totalLimit=items.reduce((a,b)=>a+b.limit,0),totalSpent=expenses.reduce((a,t)=>a+Number(t.amount||0),0);
  const bills=upcomingBills(m),debtDue=upcomingDebtMinimums(m),reserved=bills.total,reservedCount=bills.count,safe=totalLimit-totalSpent-reserved; // debt is display-only: never reduces safe-to-spend
  const [y,mo]=m.split("-").map(Number),lastDay=new Date(y,mo,0).getDate(),now=monthNow();
  let daysLeft=0;
  if(m===now)daysLeft=Math.max(0,lastDay-Number(today().slice(8,10))+1);
  else if(m>now)daysLeft=lastDay;
  const daily=daysLeft>0&&safe>0?safe/daysLeft:0;
  const hasBudget=totalLimit>0,over=safe<0;
  const usedPct=hasBudget?Math.min(100,(totalSpent+reserved)/totalLimit*100):0;
  return {expenses,budgets,items,totalLimit,totalSpent,bills,debtDue,reserved,reservedCount,safe,lastDay,now,daysLeft,daily,hasBudget,over,usedPct};
}
function renderDashboardBudget(rows,m){
  const {items,totalLimit,totalSpent,reserved,reservedCount,safe,now,daysLeft,daily,hasBudget,over,usedPct,debtDue}=budgetSnapshot(m);
  const badge=$("safeBadge"),amount=$("safeAmount"),progress=$("safeProgress"),bar=progress.parentElement;
  $("safeTitle").textContent=hasBudget?(m<now?"Month result":m>now?"Projected safe to spend":"Safe to spend"):"Safe to spend";
  $("safeSub").textContent=hasBudget?(m<now?"How the month finished against budget.":m>now?`What remains after scheduled bills in ${monthLabel(m)}.`:"Budget left after spending and bills still due."):"Set budgets to calculate how much is safe to spend.";
  $("safeAmount").textContent=hasBudget?money(safe):"—";
  $("safeCaption").textContent=hasBudget?`${over?"over":"left"} for ${monthLabel(m)}`:`No budget plan for ${monthLabel(m)}`;
  $("safeBudget").textContent=money(totalLimit);$("safeSpent").textContent=money(totalSpent);
  $("safeBills").textContent=reservedCount?money(reserved):"None";
  const dn=$("safeDebtNote");if(dn){const dd=debtStats();dn.textContent=dd.open.length?`Debt ${money(dd.total)} is tracked separately${debtDue.count?` · ${money(debtDue.total)} in minimums still due`:""} and does not reduce this budget.`:"";dn.classList.toggle("hidden",!dd.open.length);}
  $("safeDays").textContent=m<now?"Closed":String(daysLeft);
  $("safeNote").textContent=hasBudget?(over?(m<now?`Spending is ${money(-safe)} over the budget plan.`:`Spending plus bills still due is ${money(-safe)} over the budget plan.`):(m<now?`Month closed with ${money(safe)} unspent.`:(daysLeft>0?`${money(daily)} per day for ${daysLeft} remaining day${daysLeft===1?"":"s"}${reservedCount?`, after ${reservedCount} bill${reservedCount===1?"":"s"} totaling ${money(reserved)}`:""}.`:`${money(safe)} left in the plan.`))):"Add category budgets and this card will compare your plan with actual spending, and bills still due.";
  amount.classList.toggle("negative",hasBudget&&over);
  badge.textContent=hasBudget?(over?"Over plan":"On track"):"No budgets";
  badge.className="safe-badge"+(hasBudget?(over?" over":" ok"):"");
  progress.style.width=usedPct+"%";
  bar.classList.toggle("over",hasBudget&&(totalSpent+reserved)>totalLimit);
  const sorted=[...items].sort((a,b)=>b.pct-a.pct||String(a.category).localeCompare(String(b.category))),top=sorted.slice(0,5);
  const showMore=sorted.length>top.length?`<div class="dash-budget-more">+${sorted.length-top.length} more budget${sorted.length-top.length===1?"":"s"}</div>`:"";
  $("dashboardBudgetSub").textContent=items.length?`${money(totalSpent)} spent of ${money(totalLimit)} budgeted${items.some(b=>b.pct>100)?` · ${items.filter(b=>b.pct>100).length} over`:""}`:`No budgets set for ${monthLabel(m)}.`;
  $("dashboardBudgetList").innerHTML=top.map(b=>`<div class="dash-budget-item"><div class="dash-budget-head"><span>${esc(b.category)}</span><strong>${money(b.spent)} <small>of ${money(b.limit)}</small></strong></div><div class="progress ${b.pct>100?"over":""}"><span style="width:${Math.min(b.pct,100)}%"></span></div><div class="dash-budget-foot"><span>${Math.round(b.pct)}% used</span><span>${b.pct>100?money(b.spent-b.limit)+" over":money(b.limit-b.spent)+" left"}</span></div></div>`).join("")+showMore||'<div class="empty-state">No budgets for this month yet. Set one to track progress here.</div>';
}
function recentCard(t){
  return `<button type="button" class="recent-row" data-edit-tx="${esc(t.id)}"><span class="recent-main"><strong>${esc(t.description||t.category)}</strong><small>${esc(t.category)} · ${esc(t.account)}${t.location?" · "+esc(t.location):""}</small></span><span class="recent-side"><strong class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</strong><small>${fmtDate(t.date)}</small></span></button>`;
}
function txSub(t){return esc(t.category)+(t.splitId?" · split":"")+(t.notes?" · note":"")+(t.location?" · "+esc(t.location):"");}
function transactionRow(t){return `<tr><td><span class="tx-title">${esc(t.description||t.category)}</span><span class="tx-sub">${txSub(t)}</span></td><td>${esc(t.account)}</td><td>${fmtDate(t.date)}</td><td class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</td><td><button class="small-action" data-edit-tx="${esc(t.id)}">Edit</button></td></tr>`;}
function txCard(t){
  const id=esc(t.id);
  return `<div class="swipe-item"><div class="swipe-actions"><button class="swipe-btn edit" data-edit-tx="${id}">Edit</button><button class="swipe-btn del" data-delete-tx="${id}">Delete</button></div><div class="swipe-content" data-tap-tx="${id}"><div class="tx-card-main"><strong>${esc(t.description||t.category)}</strong><span class="tx-sub">${esc(t.category)} · ${accMini(t.account)}${esc(t.account)}${t.splitId?" · split":""}${t.location?" · "+esc(t.location):""}</span>${t.notes?`<span class="tx-note">${esc(t.notes)}</span>`:""}</div><div class="tx-card-side"><span class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</span><span class="tx-sub">${fmtDate(t.date)}</span></div></div></div>`;
}
function fillSelect(el,values,label){
  const sig=values.join("\u0001");
  if(el.dataset.sig===sig) return;
  const cur=el.value;el.dataset.sig=sig;
  el.innerHTML=`<option value="">${label}</option>`+values.map(v=>`<option>${esc(v)}</option>`).join("");
  el.value=values.includes(cur)?cur:"";
}
const normAcc=v=>String(v??"").trim().toLowerCase();
function renderTransactions(){
  syncMonthLabels();
  fillSelect($("accountFilter"),accountNames(),"All accounts");
  fillSelect($("categoryFilter"),[...new Set([...state.categories.map(c=>c.name),...state.transactions.map(t=>t.category)].filter(Boolean))].sort(),"All categories");
  const q=$("transactionSearch").value.toLowerCase(),type=$("typeFilter").value,acc=$("accountFilter").value,cat=$("categoryFilter").value,m=$("transactionMonth").value;
  const rows=state.transactions.filter(t=>(!type||t.type===type)&&(!acc||normAcc(t.account)===normAcc(acc))&&(!cat||t.category===cat)&&(!m||String(t.date).slice(0,7)===m)&&[t.description,t.category,t.account,t.notes,t.location].join(" ").toLowerCase().includes(q)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
  const shown=rows.slice(0,400);
  $("transactionRows").innerHTML=shown.map(t=>`<tr><td><span class="tx-title">${esc(t.description||t.category)}</span><span class="tx-sub">${txSub(t)}</span></td><td>${esc(t.category)}</td><td>${accMini(t.account)}${esc(t.account)}</td><td>${fmtDate(t.date)}</td><td class="amount ${t.type.toLowerCase()}">${t.type==="Income"?"+":"−"}${money(t.amount)}</td><td><div class="row-actions"><button class="small-action" data-edit-tx="${esc(t.id)}">Edit</button><button class="small-action" data-delete-tx="${esc(t.id)}">Delete</button></div></td></tr>`).join("");
  $("transactionCards").innerHTML=shown.map(txCard).join("");
  $("transactionEmpty").classList.toggle("hidden",rows.length>0);
  $("transactionCount").textContent=rows.length?`${rows.length} transaction${rows.length===1?"":"s"}${rows.length>shown.length?" · showing latest "+shown.length:""} · net ${money(sum(rows,"Income")-sum(rows,"Expense"))}`:"";
}

/* ---------- recurring & categories ---------- */
function renderRecurring(){
  $("recurringRows").innerHTML=state.recurring.map(r=>{
    const auto=isAutoPost(r),act=isActiveRec(r),once=r.frequency==="Once";
    const log=!auto&&act?`<button class="small-action" data-log-rec="${esc(r.id)}">Log now</button>`:"";
    return `<tr><td><span class="tx-title">${esc(r.description||r.category)}</span><span class="tx-sub">${esc(r.category)} · ${act?"Active":once?"Done":"Paused"}</span></td><td>${esc(r.type)}</td><td>${esc(r.account)}</td><td>${esc(r.frequency)}</td><td><span class="post-pill ${auto?"auto":"manual"}">${auto?"Auto":"Manual"}</span></td><td>${fmtDate(r.nextDate)}</td><td class="amount ${String(r.type).toLowerCase()}">${money(r.amount)}</td><td><div class="row-actions">${log}<button class="small-action" data-edit-rec="${esc(r.id)}">Edit</button><button class="small-action" data-delete-rec="${esc(r.id)}">Delete</button></div></td></tr>`;
  }).join("");
  $("recurringEmpty").classList.toggle("hidden",state.recurring.length>0);
}
function subtractRecurringInterval(dateStr,freq){
  const d=new Date(dateStr+"T00:00:00");
  if(isNaN(d))return "";
  if(freq==="Daily")d.setDate(d.getDate()-1);
  else if(freq==="Weekly")d.setDate(d.getDate()-7);
  else if(freq==="Monthly")d.setMonth(d.getMonth()-1);
  else if(freq==="Yearly")d.setFullYear(d.getFullYear()-1);
  else return "";
  return ymd(d);
}
function logRecurringModal(r){
  const accs=accountNames(),acc=accs.includes(r.account)?r.account:accs[0];
  const due=toYmd(r.nextDate)||today(),defDate=due<=today()?due:today();
  const isExp=r.type==="Expense";
  openModal((isExp?"Log actual · ":"Log income · ")+(r.description||r.category),
   field("Actual amount (PHP)","amount",input("amount",r.amount||"","number",'min="0.01" step="0.01" inputmode="decimal" required'))+
   field("Date","date",input("date",defDate,"date","required"))+
   field("Category","category",`<select id="f_category" name="category" required>${categoryOptions(r.type,r.category)}</select>`)+
   field("Account","account",select("account",accs,acc))+
   `<div class="field full"><div class="helper-note">Planned ${money(r.amount)} · due ${fmtDate(due)}. ${r.frequency==="Once"?"This one-time schedule will be marked done.":"The schedule moves to its next date after you save."}</div></div>`,
   async d=>{
    const amount=round2(Number(d.amount));
    if(!(amount>0))throw new Error("Enter a valid amount.");
    const date=toYmd(d.date)||today();
    localStorage.setItem(LS.lastAcc,d.account);
    const once=r.frequency==="Once",next=once?r.nextDate:addRecurringInterval(due,r.frequency);
    mutate([
      {op:"save",entity:"transaction",record:{id:uid(),date,type:r.type,category:d.category,description:r.description||r.category,account:d.account,amount,createdAt:new Date().toISOString(),recurringId:r.id}},
      {op:"save",entity:"recurring",record:{...r,nextDate:next||r.nextDate,active:once?false:r.active}}
    ],isExp?"Bill logged.":"Income logged.");
    closeModal();
    const diff=round2(amount-(Number(r.amount)||0)),nm=r.description||r.category;
    let msg=isExp?`${nm}: ${diff===0?"matches the plan":(diff>0?"+":"")+money(diff)+(diff>0?" over plan":" under plan")}.`:`${nm} recorded.`;
    if(isExp&&date.slice(0,7)===monthNow()){const sn=budgetSnapshot(monthNow());if(sn.hasBudget)msg+=` Safe to spend now ${money(sn.safe)}.`;}
    if(!navigator.onLine)msg+=" Saved on this device.";
    toast(msg);
   });
  $("f_amount").focus();
}
/* ---------- spending map ---------- */
let leafMap=null,leafLayer=null,mapRows=[];
function drawMapPins(){
  if(!leafMap||!leafLayer)return;
  leafLayer.clearLayers();
  const z=leafMap.getZoom(),R=34,groups=[];
  mapRows.forEach(t=>{
    const ll=[Number(t.lat),Number(t.lng)],pt=leafMap.project(ll,z);
    const g=groups.find(g=>Math.hypot(g.pt.x-pt.x,g.pt.y-pt.y)<R);
    if(g){g.rows.push(t);g.sx+=pt.x;g.sy+=pt.y;g.ll.push(ll);g.pt={x:g.sx/g.rows.length,y:g.sy/g.rows.length};}
    else groups.push({rows:[t],ll:[ll],pt,sx:pt.x,sy:pt.y});
  });
  groups.forEach(g=>{
    if(g.rows.length===1){
      const t=g.rows[0],color=t.type==="Income"?"#0e9f6e":"#e60012";
      const mk=L.circleMarker(g.ll[0],{radius:9,color:"#fff",weight:2,fillColor:color,fillOpacity:.9}).addTo(leafLayer);
      mk.bindPopup(`<strong>${esc(money(t.amount))}</strong> · ${esc(t.category)}<br>${esc(t.description||"")}<br>${esc(t.account)} (${esc(accountKindOf(t.account))})<br><small>${esc(fmtDate(t.date))}${t.location?" · "+esc(t.location):""}</small>`);
      mk._txId=t.id;
    }else{
      const tot=g.rows.reduce((a,t)=>a+Number(t.amount||0),0);
      const c=g.ll.reduce((a,p)=>[a[0]+p[0]/g.ll.length,a[1]+p[1]/g.ll.length],[0,0]);
      const mk=L.marker(c,{icon:L.divIcon({className:"map-cluster-wrap",html:`<div class="map-cluster">${g.rows.length}</div>`,iconSize:[38,38]})}).addTo(leafLayer);
      const list=g.rows.slice(0,8).map(t=>`${esc(money(t.amount))} · ${esc(t.category)} · ${esc(t.account)}`).join("<br>");
      mk.bindPopup(`<strong>${g.rows.length} transactions · ${esc(money(tot))}</strong><br>${list}${g.rows.length>8?"<br>…":""}<br><small>Tap again to zoom in</small>`);
      mk.on("dblclick",()=>leafMap.fitBounds(g.ll,{maxZoom:19,padding:[40,40]}));
      mk._txId=g.rows.map(t=>t.id).join(",");
    }
  });
}
const KIND_LABEL={"Credit Card":"Credit card","E-wallet":"E-wallet","Bank":"Bank","Cash":"Cash"};
function accountKindOf(name){
  const a=state.accounts.find(x=>x.name===name);
  if(!a)return "Account";
  if(isCard(a))return "Credit card";
  return KIND_LABEL[a.kind]||a.kind||"Account";
}
function mapTx(){
  const m=$("mapMonth")?.value||"",type=$("mapType")?.value||"Expense",acc=$("mapAccount")?.value||"";
  return state.transactions.filter(t=>{
    const la=Number(t.lat),ln=Number(t.lng);
    if(t.lat===""||t.lat==null||t.lng===""||t.lng==null||!Number.isFinite(la)||!Number.isFinite(ln)||(!la&&!ln))return false;
    if(type!=="All"&&t.type!==type)return false;
    if(m&&String(t.date).slice(0,7)!==m)return false;
    if(acc&&t.account!==acc)return false;
    return true;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function renderMap(){
  const host=$("mapCanvas");if(!host)return;
  const sel=$("mapAccount");
  if(sel){const cur=sel.value;sel.innerHTML='<option value="">All accounts</option>'+accountNames().map(n=>`<option value="${esc(n)}">${esc(n)} · ${esc(accountKindOf(n))}</option>`).join("");sel.value=accountNames().includes(cur)?cur:"";}
  const mm=$("mapMonth");if($("mapMonthShort"))$("mapMonthShort").textContent=mm&&mm.value?monthShort(mm.value):"All time";
  const rows=mapTx(),total=rows.reduce((a,t)=>a+Number(t.amount||0),0);
  $("mapCount").textContent=String(rows.length);$("mapTotal").textContent=money(total);
  const places=new Set(rows.map(t=>Number(t.lat).toFixed(3)+","+Number(t.lng).toFixed(3)));$("mapPlaces").textContent=String(places.size);
  const byKind=new Map();rows.forEach(t=>{const k=accountKindOf(t.account);byKind.set(k,(byKind.get(k)||0)+Number(t.amount||0));});
  $("mapKinds").innerHTML=[...byKind].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="map-chip">${esc(k)} <strong>${money(v)}</strong></span>`).join("");
  $("mapList").innerHTML=rows.map(t=>`<article class="map-row" data-map-tx="${esc(t.id)}"><div><strong>${esc(t.description||t.category)}</strong><span class="tx-sub">${esc(t.location||"Pinned location")} · ${fmtDate(t.date)}</span><span class="tx-sub">${esc(t.category)} · ${esc(t.account)} (${esc(accountKindOf(t.account))})</span></div><div class="amount ${String(t.type).toLowerCase()}">${money(t.amount)}</div></article>`).join("")||'<div class="empty-state">No transactions with a saved location match these filters. Add a transaction and tap “Use current location”.</div>';
  if(state.page!=="map")return;
  if(typeof L==="undefined"){host.innerHTML='<div class="empty-state">The map library could not load (you may be offline). Your located transactions are listed below.</div>';return;}
  if(!leafMap||!host.classList.contains("leaflet-container")){
    if(leafMap){try{leafMap.remove();}catch{}leafMap=null;}
    host.innerHTML="";
    leafMap=L.map(host,{zoomControl:true,attributionControl:true}).setView([12.88,121.77],5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(leafMap);
    leafLayer=L.layerGroup().addTo(leafMap);leafMap.on("zoomend",drawMapPins);
  }
  mapRows=rows;drawMapPins();
  const pts=rows.map(t=>[Number(t.lat),Number(t.lng)]);
  setTimeout(()=>{leafMap.invalidateSize();if(pts.length)leafMap.fitBounds(pts,{padding:[40,40],maxZoom:16});},60);
}
/* ---------- bills (derived from Expense recurring schedules) ---------- */
function billOccurrences(r,m){
  const start=m+"-01",[y,mo]=m.split("-").map(Number),end=m+"-"+pad(new Date(y,mo,0).getDate());
  const anchor=toYmd(r.nextDate);if(!anchor)return [];
  const first=toYmd(r.startDate)||"";
  const out=[];
  if(r.frequency==="Once"){if(anchor>=start&&anchor<=end)out.push(anchor);return out;}
  let d=anchor,guard=0;
  while(d&&d>end&&guard++<600)d=subtractRecurringInterval(d,r.frequency);
  while(d&&d>=start&&guard++<600){
    if(!first||d>=first)out.unshift(d);
    d=subtractRecurringInterval(d,r.frequency);
  }
  d=anchor;guard=0;
  while(d&&d<start&&guard++<600)d=addRecurringInterval(d,r.frequency);
  while(d&&d<=end&&guard++<600){if(!out.includes(d)&&d>=start)out.push(d);d=addRecurringInterval(d,r.frequency);}
  return out.sort();
}
function billsFor(m){
  const now=today(),bills=[];
  state.recurring.filter(r=>r.type==="Expense").forEach(r=>{
    const linked=state.transactions.filter(t=>t.recurringId&&String(t.recurringId)===String(r.id)&&t.type==="Expense"&&String(t.date).slice(0,7)===m);
    const act=isActiveRec(r);
    let dates=billOccurrences(r,m);
    if(!act&&!linked.length)return;
    if(!act&&r.frequency!=="Once")dates=dates.slice(0,linked.length);
    if(!dates.length&&!linked.length)return;
    const planned=round2(dates.length*(Number(r.amount)||0)),actual=round2(linked.reduce((a,t)=>a+Number(t.amount||0),0));
    const need=dates.length,done=Math.min(linked.length,need);
    let status;
    if(need&&linked.length>=need)status="paid";
    else if(linked.length)status="partial";
    else if(dates.some(d=>d<now))status=isAutoPost(r)?"scheduled":"overdue";
    else status=isAutoPost(r)?"scheduled":"upcoming";
    if(!need&&linked.length)status="paid";
    const due=dates[Math.min(done,Math.max(0,need-1))]||dates[0]||(linked[0]&&linked[0].date)||"";
    const settled=status==="paid";
    bills.push({schedule:r,name:r.description||r.category,category:r.category,account:r.account,dates,due,planned,actual,linked,status,settled,variance:settled?round2(actual-planned):null,auto:isAutoPost(r)});
  });
  return bills.sort((a,b)=>String(a.due).localeCompare(String(b.due))||a.name.localeCompare(b.name));
}
const BILL_STATUS={paid:"Paid",partial:"Partly logged",overdue:"Overdue",upcoming:"Upcoming",scheduled:"Auto-posts"};
function renderBills(){
  const root=$("billList");if(!root)return;
  const bm=$("billsMonth");if(bm&&!bm.value)bm.value=monthNow();
  const m=(bm&&bm.value)||monthNow();syncMonthLabels();
  const bills=billsFor(m);
  const planned=round2(bills.reduce((a,b)=>a+b.planned,0)),actual=round2(bills.reduce((a,b)=>a+b.actual,0));
  const settled=bills.filter(b=>b.settled),variance=round2(settled.reduce((a,b)=>a+b.variance,0));
  const open=bills.filter(b=>!b.settled),openAmt=round2(open.reduce((a,b)=>a+Math.max(0,b.planned-b.actual),0));
  $("billPlanned").textContent=money(planned);$("billActual").textContent=money(actual);
  const ve=$("billVariance");ve.textContent=settled.length?(variance>0?"+":"")+money(variance):"—";
  ve.classList.toggle("negative",variance>0);ve.classList.toggle("positive",variance<0);
  $("billVarianceNote").textContent=settled.length?(variance>0?"Paid bills cost more than planned":variance<0?"Paid bills came in under plan":"Paid bills matched the plan"):"No bills logged yet";
  $("billOpen").textContent=String(open.length);$("billOpenNote").textContent=open.length?`${money(openAmt)} still to pay`:"Nothing outstanding";
  root.innerHTML=bills.map(b=>{
    const r=b.schedule,pct=b.planned?Math.min(100,b.actual/b.planned*100):b.actual?100:0;
    const varTxt=b.settled?`<span class="${b.variance>0?"bill-var over":b.variance<0?"bill-var under":"bill-var"}">${b.variance>0?"+":""}${money(b.variance)} vs plan</span>`:`<span class="bill-var">${money(Math.max(0,b.planned-b.actual))} to go</span>`;
    const logBtn=!b.settled&&isActiveRec(r)?`<button class="small-action primary" data-log-rec="${esc(r.id)}">Log actual</button>`:"";
    return `<article class="bill-card ${b.status}"><div class="bill-head"><div><strong>${esc(b.name)}</strong><span class="tx-sub">${esc(b.category)} · ${esc(b.account)} · ${b.due?"due "+fmtDate(b.due):""}${b.dates.length>1?` · ${b.dates.length}×`:""}</span></div><span class="bill-status ${b.status}">${BILL_STATUS[b.status]}</span></div>
      <div class="bill-nums"><div><span>Planned</span><strong>${money(b.planned)}</strong></div><div><span>Actual</span><strong>${b.linked.length?money(b.actual):"—"}</strong></div></div>
      <div class="progress ${b.actual>b.planned?"over":""}"><span style="width:${pct}%"></span></div>
      <div class="bill-foot">${varTxt}<span class="post-pill ${b.auto?"auto":"manual"}">${b.auto?"Auto":"Manual"}${r.frequency==="Once"?" · Once":""}</span></div>
      <div class="row-actions bill-actions">${logBtn}<button class="small-action" data-edit-rec="${esc(r.id)}">Edit</button></div></article>`;
  }).join("")||`<article class="panel empty-state">No bills for ${esc(monthLabel(m))}. Add a bill to compare what you planned with what you actually paid.</article>`;
}
function renderCategories(){
  const m=($("budgetMonth")?.value)||monthNow(),budgets=effectiveBudgets(m);
  for(const type of ["Income","Expense"]){
    const target=$(type==="Income"?"incomeCategories":"expenseCategories");
    target.innerHTML=state.categories.filter(c=>c.type===type).map(c=>{
      const bud=type==="Expense"?budgets.find(b=>b.category===c.name):null;
      const budgetNote=bud?` <span class="cat-budget">${money(bud.limit)}/mo</span>`:"";
      const budgetBtn=type==="Expense"?`<button class="small-action" data-set-budget="${esc(c.name)}">${bud?"Edit budget":"Set budget"}</button>`:"";
      return `<div class="category-row"><span><i class="legend-dot" style="display:inline-block;background:${esc(c.color||"#8290a8")};margin-right:9px"></i>${esc(c.name)}${budgetNote}</span><div class="row-actions">${budgetBtn}<button class="small-action" data-edit-cat="${esc(c.id)}">Edit</button><button class="small-action" data-delete-cat="${esc(c.id)}">Delete</button></div></div>`;
    }).join("")||'<div class="empty-state">No categories.</div>';
  }
}

/* ---------- reports ---------- */
function catTotals(rows){const m=new Map();rows.filter(t=>t.type==="Expense").forEach(t=>m.set(t.category,(m.get(t.category)||0)+Number(t.amount||0)));return m;}
function reportData(){
  const mode=$("reportMode").value||"month";
  if(mode==="year"){const y=$("reportYear").value||String(new Date().getFullYear());return {mode,key:y,label:y,prevLabel:"last year",rows:yearTx(y),prev:yearTx(String(Number(y)-1))};}
  const m=$("reportMonth").value||monthNow();
  return {mode,key:m,label:monthLabel(m),prevLabel:"last month",rows:monthTx(m),prev:monthTx(addMonths(m,-1))};
}
function periodSeries(r){
  const months=r.mode==="year"?Array.from({length:12},(_,i)=>r.key+"-"+pad(i+1)):Array.from({length:6},(_,i)=>addMonths(r.key,i-5));
  return {months,labels:months.map(x=>new Date(x+"-01T00:00:00").toLocaleDateString("en",{month:"short"})),income:months.map(x=>sum(monthTx(x),"Income")),expense:months.map(x=>sum(monthTx(x),"Expense"))};
}
function deltaHtml(cur,prev,label,goodWhenUp){
  if(!prev&&!cur) return "";
  if(!prev) return `<span class="delta">No data for ${label}</span>`;
  const p=(cur-prev)/prev*100;
  if(Math.abs(p)<0.05) return `<span class="delta">Same as ${label}</span>`;
  const up=p>0;
  return `<span class="delta ${up===goodWhenUp?"good":"bad"}">${up?"▲":"▼"} ${Math.abs(p).toFixed(1)}% vs ${label}</span>`;
}
function deltaPlain(cur,prev){if(!prev)return "—";const p=(cur-prev)/prev*100;return (p>0?"▲ ":p<0?"▼ ":"")+Math.abs(p).toFixed(1)+"%";}
function renderReports(){
  const sel=$("reportYear"),years=new Set([String(new Date().getFullYear())]);
  state.transactions.forEach(t=>{const y=String(t.date).slice(0,4);if(/^\d{4}$/.test(y))years.add(y);});
  const list=[...years].sort().reverse(),cur=sel.value;
  if(sel.dataset.sig!==list.join()){sel.dataset.sig=list.join();sel.innerHTML=list.map(y=>`<option>${y}</option>`).join("");sel.value=list.includes(cur)?cur:list[0];}
  $("reportMonth").value=$("reportMonth").value||monthNow();
  const r=reportData(),year=r.mode==="year";
  syncMonthLabels();const monthField=$("reportMonthField");if(monthField)monthField.classList.toggle("hidden",year);sel.classList.toggle("hidden",!year);
  const inc=sum(r.rows,"Income"),exp=sum(r.rows,"Expense"),pInc=sum(r.prev,"Income"),pExp=sum(r.prev,"Expense");
  const rate=inc?(inc-exp)/inc*100:0,pRate=pInc?(pInc-pExp)/pInc*100:0;
  $("reportIncome").textContent=money(inc);$("reportExpense").textContent=money(exp);$("savingsRate").textContent=rate.toFixed(1)+"%";
  $("reportIncomeDelta").innerHTML=deltaHtml(inc,pInc,r.prevLabel,true);
  $("reportExpenseDelta").innerHTML=deltaHtml(exp,pExp,r.prevLabel,false);
  $("savingsDelta").innerHTML=pInc?(Math.abs(rate-pRate)<0.05?`<span class="delta">Same as ${r.prevLabel}</span>`:`<span class="delta ${rate>pRate?"good":"bad"}">${rate>pRate?"▲":"▼"} ${Math.abs(rate-pRate).toFixed(1)} pts vs ${r.prevLabel}</span>`):"";
  const prevCats=catTotals(r.prev),cats=[...catTotals(r.rows)].sort((a,b)=>b[1]-a[1]),max=Math.max(1,...cats.map(c=>c[1]));
  $("reportCategories").innerHTML=cats.map(([name,value])=>`<div class="report-cat"><span>${esc(name)} ${deltaHtml(value,prevCats.get(name)||0,r.prevLabel,false).replace(/ vs .*?<\/span>/,"</span>")}</span><strong>${money(value)}</strong><div class="progress"><span style="width:${value/max*100}%"></span></div></div>`).join("")||'<div class="empty-state">No expenses for this period.</div>';
  const s=periodSeries(r);
  $("trendTitle").textContent=year?"Month by month":"Monthly trend";$("trendSub").textContent=year?"Income and expenses in "+r.label:"Six months ending "+monthLabel(r.key);
  const palette=chartPalette();
  chart("trendChart","bar",{labels:s.labels,datasets:[{label:"Income",data:s.income,backgroundColor:palette.income,borderRadius:5},{label:"Expenses",data:s.expense,backgroundColor:palette.expense,borderRadius:5}]});
  $("yearBreakdown").classList.toggle("hidden",!year);
  if(year){
    $("yearTableBody").innerHTML=s.months.map((m,i)=>`<tr><td>${s.labels[i]}</td><td class="amount income">${money(s.income[i])}</td><td class="amount expense">${money(s.expense[i])}</td><td class="amount">${money(s.income[i]-s.expense[i])}</td></tr>`).join("")+`<tr class="total-row"><td>TOTAL</td><td class="amount income">${money(inc)}</td><td class="amount expense">${money(exp)}</td><td class="amount">${money(inc-exp)}</td></tr>`;
  }
}
function printChartSvg(s){
  const W=700,H=190,pad0=26,max=Math.max(1,...s.income,...s.expense),n=s.labels.length,gw=(W-pad0*2)/n,bw=Math.min(22,gw/2-4);let g="";
  s.labels.forEach((l,i)=>{const x=pad0+i*gw+gw/2,hi=s.income[i]/max*(H-50),he=s.expense[i]/max*(H-50);
    g+=`<rect x="${x-bw-1}" y="${H-24-hi}" width="${bw}" height="${hi}" fill="#222"/><rect x="${x+1}" y="${H-24-he}" width="${bw}" height="${he}" fill="#e60012"/><text x="${x}" y="${H-8}" font-size="10" text-anchor="middle" fill="#555">${esc(l)}</text>`;});
  return `<svg viewBox="0 0 ${W} ${H}" width="100%"><line x1="${pad0}" y1="${H-24}" x2="${W-pad0}" y2="${H-24}" stroke="#bbb"/>${g}</svg><p class="pr-legend"><span style="color:#222">■</span> Income &nbsp; <span style="color:#e60012">■</span> Expenses</p>`;
}
function exportPdf(){
  const r=reportData(),year=r.mode==="year",inc=sum(r.rows,"Income"),exp=sum(r.rows,"Expense"),pInc=sum(r.prev,"Income"),pExp=sum(r.prev,"Expense");
  const prevCats=catTotals(r.prev),cats=[...catTotals(r.rows)].sort((a,b)=>b[1]-a[1]),s=periodSeries(r);
  const txs=[...r.rows].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  $("printArea").innerHTML=`<h1>Ledgerly report — ${esc(r.label)}</h1><p class="pr-sub">Generated ${new Date().toLocaleString("en-PH")}</p>
  <table class="pr-table"><thead><tr><th></th><th>This ${year?"year":"month"}</th><th>${year?"Last year":"Last month"}</th><th>Change</th></tr></thead><tbody>
  <tr><td>Income</td><td>${money(inc)}</td><td>${money(pInc)}</td><td>${deltaPlain(inc,pInc)}</td></tr>
  <tr><td>Expenses</td><td>${money(exp)}</td><td>${money(pExp)}</td><td>${deltaPlain(exp,pExp)}</td></tr>
  <tr><td>Net</td><td>${money(inc-exp)}</td><td>${money(pInc-pExp)}</td><td></td></tr>
  <tr><td>Savings rate</td><td>${(inc?(inc-exp)/inc*100:0).toFixed(1)}%</td><td>${(pInc?(pInc-pExp)/pInc*100:0).toFixed(1)}%</td><td></td></tr></tbody></table>
  <h2>${year?"Month by month":"Last six months"}</h2>${printChartSvg(s)}
  <h2>Expenses by category</h2><table class="pr-table"><thead><tr><th>Category</th><th>Amount</th><th>Share</th><th>vs ${r.prevLabel}</th></tr></thead><tbody>${cats.map(([n,v])=>`<tr><td>${esc(n)}</td><td>${money(v)}</td><td>${exp?(v/exp*100).toFixed(1):0}%</td><td>${deltaPlain(v,prevCats.get(n)||0)}</td></tr>`).join("")||'<tr><td colspan="4">No expenses.</td></tr>'}</tbody></table>
  <h2>Transactions (${txs.length})</h2><table class="pr-table pr-small"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th>Amount</th></tr></thead><tbody>${txs.map(t=>`<tr><td>${esc(t.date)}</td><td>${esc(t.description||"")}${t.location?`<br><small>${esc(t.location)}</small>`:""}${t.notes?`<br><em>${esc(t.notes)}</em>`:""}</td><td>${esc(t.category)}</td><td>${esc(t.account)}</td><td>${t.type==="Income"?"+":"−"}${money(t.amount)}</td></tr>`).join("")||'<tr><td colspan="5">No transactions.</td></tr>'}</tbody></table>`;
  document.body.classList.add("printing-report");
  const done=()=>{document.body.classList.remove("printing-report");$("printArea").innerHTML="";window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done);
  setTimeout(()=>window.print(),150);
}
function chart(id,type,data){
  if(typeof Chart==="undefined") return;
  const canvas=$(id);if(!canvas)return;if(state.charts[id])state.charts[id].destroy();
  const muted=getComputedStyle(document.body).getPropertyValue("--muted");
  try{Chart.defaults.font.family=getComputedStyle(document.documentElement).getPropertyValue("--ui-font").trim()||"sans-serif";}catch{}
  state.charts[id]=new Chart(canvas,{type,data,options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type!=="doughnut",position:"bottom",labels:{color:muted,usePointStyle:true,boxWidth:7,font:{size:10}}}},scales:type==="doughnut"?{}:{x:{grid:{display:false},ticks:{color:muted,maxTicksLimit:12}},y:{grid:{color:"rgba(130,145,170,.13)"},ticks:{color:muted,callback:v=>"₱"+Number(v).toLocaleString("en-PH")}}}}});
}

/* ---------- backup ---------- */
async function exportBackup(){
  let d={...Object.fromEntries(DATA_KEYS.map(k=>[k,state[k]]))},source="this device's saved copy";
  try{ if(!outbox.length){d=await api("getAll");source="Google Sheets";} }catch{}
  const backup={app:"Ledgerly",version:4,exportedAt:new Date().toISOString(),data:d};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="ledgerly-backup-"+today()+".json";a.click();URL.revokeObjectURL(a.href);localStorage.setItem("ledgerly-last-backup",today());toast("Backup downloaded from "+source+".");try{renderNotices();}catch{}
}
async function restoreBackup(file){
  if(!file)return;
  if(!navigator.onLine){toast("Restoring a backup needs an internet connection.");return;}
  if(outbox.length){toast("Wait for pending changes to upload first (see Settings).");return;}
  if(!confirm("Restore this backup? Current data in the sections it contains will be replaced. Export a backup first. Continue?"))return;
  try{
    const backup=JSON.parse(await file.text()),d=backup.data||backup;
    for(const [key,entity] of Object.entries(Object.fromEntries(Object.entries(ENTITY_KEY).map(([e,k])=>[k,e])))){
      if(!Array.isArray(d[key]))continue;     // sections missing from older backups are left alone
      toast("Restoring "+key+"…");
      await api("clearEntity",{entity});
      for(const record of d[key]) await api("save",{entity,record});
    }
    await sync();toast("Backup restored successfully.");
  }catch(e){toast("Restore failed: "+e.message+" Some records may already have been replaced.");}
}
function exportCsv(){const rows=[["Date","Type","Category","Description","Account","Amount","Notes","Location","Split ID"],...state.transactions.map(t=>[t.date,t.type,t.category,t.description,t.account,t.amount,t.notes||"",t.location||"",t.splitId||""])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="ledgerly-transactions.csv";a.click();URL.revokeObjectURL(a.href);}

/* ---------- modal helpers ---------- */
function field(label,name,html,full=false){return `<div class="field ${full?"full":""}"><label for="f_${name}">${label}</label>${html}</div>`;}
function input(name,value,type="text",extra=""){return `<input id="f_${name}" name="${name}" type="${type}" value="${esc(value??"")}" ${extra}>`;}
function textarea(name,value,extra=""){return `<textarea id="f_${name}" name="${name}" rows="2" ${extra}>${esc(value??"")}</textarea>`;}
function select(name,options,value){return `<select id="f_${name}" name="${name}">${options.map(x=>`<option value="${esc(x)}" ${x===value?"selected":""}>${esc(x)}</option>`).join("")}</select>`;}
function openModal(title,fields,onSave){
  $("modalTitle").textContent=title;$("modalFields").innerHTML=fields;$("modalBackdrop").classList.remove("hidden");
  $("saveModal").classList.remove("hidden");$("cancelModal").textContent="Cancel";
  $("modalForm").onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());try{await onSave(data);}catch(err){toast(err.message);}};
}
function closeModal(){$("modalBackdrop").classList.add("hidden");$("modalForm").onsubmit=null;}

function txModal(existing={}){
  const isEdit=!!existing.id,type=existing.type||"Expense",accs=accountNames(),lastAcc=localStorage.getItem(LS.lastAcc);
  const acc=existing.account||(accs.includes(lastAcc)?lastAcc:accs[0]);
  const descs=[...new Set([...state.transactions].sort((a,b)=>String(b.createdAt||b.date).localeCompare(String(a.createdAt||a.date))).map(t=>t.description).filter(Boolean))].slice(0,40);
  const savedPin=mapUrl(existing.lat,existing.lng),hasLat=existing.lat!=null&&existing.lat!==""&&Number.isFinite(Number(existing.lat)),hasLng=existing.lng!=null&&existing.lng!==""&&Number.isFinite(Number(existing.lng));
  const locationField=field("Location (optional)","location",
    `<div class="location-input"><input id="f_location" name="location" type="text" list="placeList" autocomplete="off" value="${esc(existing.location||"")}" placeholder="e.g. SM City Cebu"><datalist id="placeList">${savedPlaces().map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist><button type="button" class="secondary-btn" id="captureLocation">Use current location</button></div>
     <input type="hidden" id="f_lat" name="lat" value="${hasLat?esc(existing.lat):""}">
     <input type="hidden" id="f_lng" name="lng" value="${hasLng?esc(existing.lng):""}">
     <div class="helper-note location-status" id="locationStatus">${savedPin?`<a href="${savedPin}" target="_blank" rel="noopener">View saved map pin</a>`:"Optional. Capture GPS or type a place name."}</div>`,true);
  const splitUi=isEdit?(existing.splitId?`<div class="field full"><div class="helper-note">This is one line of a split purchase. Edit or delete it individually.</div></div>`:""):
   `<div class="field full"><label class="check"><input type="checkbox" id="f_split"> Split across categories</label></div><div class="field full hidden" id="splitBox"><div id="splitRows"></div><div class="split-foot"><button type="button" class="secondary-btn" id="splitAdd">＋ Add line</button><span id="splitRemain" class="split-remain"></span></div></div>`;
  openModal(isEdit?"Edit transaction":"Add transaction",
   field("Type","type",select("type",["Expense","Income"],type))+
   field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" inputmode="decimal" required'))+
   field("Category","category",`<select id="f_category" name="category" required>${categoryOptions(type,existing.category)}</select>`)+
   field("Account","account",select("account",accs,acc))+
   field("Date","date",input("date",toYmd(existing.date)||today(),"date","required"))+
   field("Description","description",input("description",existing.description||"","text",'list="descList" autocomplete="off" placeholder="e.g. Grocery shopping"')+`<datalist id="descList">${descs.map(d=>`<option value="${esc(d)}">`).join("")}</datalist>`,true)+
   field("Notes / receipt no. (optional)","notes",textarea("notes",existing.notes||"",'placeholder="Receipt number, store, reminder…"'),true)+
   locationField+splitUi,
   async d=>{
    const lat=d.lat===""?"":Number(d.lat),lng=d.lng===""?"":Number(d.lng);
    const {split:_s,lat:_lat,lng:_lng,...rest}=d;
    localStorage.setItem(LS.lastAcc,d.account);
    if(!isEdit&&$("f_split")?.checked){
      const lines=[...document.querySelectorAll(".split-row")].map(r=>({category:r.querySelector(".split-cat").value,amount:round2(r.querySelector(".split-amt").value)})).filter(l=>l.amount>0);
      const total=round2(d.amount);
      if(lines.length<2) throw new Error("Add at least two split lines with amounts.");
      const used=round2(lines.reduce((a,l)=>a+l.amount,0));
      if(used!==total) throw new Error(`Split lines add up to ${money(used)} but the amount is ${money(total)}.`);
      const splitId=uid();
      mutate(lines.map(l=>({op:"save",entity:"transaction",record:{...rest,lat,lng,category:l.category,amount:l.amount,splitId}})),`Saved ${lines.length} split lines.`);
    } else save("transaction",{...existing,...rest,lat,lng,amount:Number(d.amount)},isEdit?"Changes saved.":"Transaction saved.");
    closeModal();
   });
  const typeEl=$("f_type"),catEl=$("f_category");
  typeEl.addEventListener("change",()=>{catEl.innerHTML=categoryOptions(typeEl.value,"");document.querySelectorAll(".split-cat").forEach(s=>{s.innerHTML=categoryOptions(typeEl.value,"");});});
  if(!isEdit){wireSmartDefaults();suggestNearbyPlace();}
  wirePlaceInput();
  const locBtn=$("captureLocation");
  if(locBtn){
    locBtn.onclick=()=>{
      if(!navigator.geolocation){toast("Location is not available in this browser.");return;}
      const status=$("locationStatus");locBtn.disabled=true;status.textContent="Getting your location…";
      navigator.geolocation.getCurrentPosition(pos=>{
        const lat=pos.coords.latitude.toFixed(6),lng=pos.coords.longitude.toFixed(6);
        $("f_lat").value=lat;$("f_lng").value=lng;
        if(!$("f_location").value.trim())$("f_location").value=lat+", "+lng;
        status.innerHTML=`<a href="${mapUrl(lat,lng)}" target="_blank" rel="noopener">Map pin captured</a> · accuracy about ${Math.round(pos.coords.accuracy)} m`;
        locBtn.disabled=false;
      },err=>{
        locBtn.disabled=false;status.textContent="Could not get your location. Check browser permission or type a place name.";
        toast(err.code===1?"Location permission was denied.":"Could not get your location.");
      },{enableHighAccuracy:true,timeout:10000,maximumAge:60000});
    };
  }
  if(!isEdit){ $("f_amount").focus();
    const rowHtml=amt=>`<div class="split-row"><select class="split-cat">${categoryOptions(typeEl.value,"")}</select><input class="split-amt" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="Amount" value="${amt}"><button type="button" class="icon-btn split-remove" aria-label="Remove line">×</button></div>`;
    const remain=()=>{const total=round2($("f_amount").value),used=round2([...document.querySelectorAll(".split-amt")].reduce((a,i)=>a+(Number(i.value)||0),0)),rem=round2(total-used),el=$("splitRemain");el.textContent=rem===0?"Fully allocated":rem>0?"Remaining "+money(rem):"Over by "+money(-rem);el.classList.toggle("bad",rem!==0);return rem;};
    $("f_split").addEventListener("change",e=>{
      const on=e.target.checked;$("splitBox").classList.toggle("hidden",!on);catEl.closest(".field").classList.toggle("hidden",on);catEl.required=!on;
      if(on&&!document.querySelector(".split-row")){$("splitRows").innerHTML=rowHtml("")+rowHtml("");}
      remain();
    });
    $("splitAdd").onclick=()=>{const rem=remain();$("splitRows").insertAdjacentHTML("beforeend",rowHtml(rem>0?rem:""));remain();};
    $("modalFields").addEventListener("input",e=>{if(e.target.matches(".split-amt,#f_amount"))remain();});
    $("splitRows").addEventListener("click",e=>{const b=e.target.closest(".split-remove");if(b&&document.querySelectorAll(".split-row").length>2){b.closest(".split-row").remove();remain();}});
  }
}
function transferModal(existing={}){
  const names=state.accounts.map(a=>a.name);
  if(names.length<2){toast("Accounts haven't loaded yet. Connect to the internet once to set up.");return;}
  openModal(existing.id?"Edit transfer":"Transfer between accounts",
   field("From account","fromAccount",select("fromAccount",names,existing.fromAccount||names[0]))+
   field("To account","toAccount",select("toAccount",names,existing.toAccount||names[1]))+
   field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" inputmode="decimal" required'))+
   field("Date","date",input("date",toYmd(existing.date)||today(),"date","required"))+
   field("Description","description",input("description",existing.description||"","text",'placeholder="e.g. Move funds to savings"'),true),
   async d=>{if(d.fromAccount===d.toAccount)throw new Error("Choose two different accounts.");save("transfer",{...existing,...d,amount:Number(d.amount)},"Transfer saved.");closeModal();});
}
function budgetModal(existing={}){
  const cats=state.categories.filter(c=>c.type==="Expense").map(c=>c.name);
  if(!cats.length){toast("Add an expense category first, then set a budget.");return;}
  const month=existing.month||$("budgetMonth")?.value||monthNow();
  openModal(existing.id?"Edit budget":"Set monthly budget",
    field("Start month","month",input("month",month,"month","required"))+
    field("Category","category",select("category",cats,existing.category||cats[0]))+
    field("Budget limit (PHP)","limit",input("limit",existing.limit||"","number",'min="0.01" step="0.01" inputmode="decimal" required'),true)+
    `<div class="field full"><div class="helper-note">This limit repeats every month from the start month. To use a different limit later, add a new budget for that month.</div></div>`,
    async d=>{save("budget",{...existing,...d,limit:Number(d.limit)},"Budget saved.");closeModal();});
}
function recurringModal(existing={}){
  const type=existing.type||"Expense";openModal(existing.id?(existing.type==="Expense"&&state.page==="bills"?"Edit bill":"Edit recurring schedule"):(state.page==="bills"?"Add bill":"Add recurring schedule"),field("Type","type",select("type",["Expense","Income"],type))+field("Amount (PHP)","amount",input("amount",existing.amount||"","number",'min="0.01" step="0.01" inputmode="decimal" required'))+field("Category","category",`<select id="f_category" name="category">${categoryOptions(type,existing.category)}</select>`)+field("Account","account",select("account",accountNames(),existing.account||accountNames()[0]))+field("Frequency","frequency",select("frequency",["Once","Daily","Weekly","Monthly","Yearly"],existing.frequency||"Monthly"))+field("Posting","autoPost",select("autoPost",["Automatic","Manual"],isAutoPost(existing)?"Automatic":"Manual"))+field("Start / next date","nextDate",input("nextDate",existing.nextDate||today(),"date","required"))+field("Description","description",input("description",existing.description||"","text"),true)+field("Status","active",select("active",["true","false"],String(existing.active!==false))),async d=>{save("recurring",{...existing,...d,amount:Number(d.amount),active:d.active==="true",autoPost:d.autoPost!=="Manual",startDate:existing.startDate||d.nextDate},"Schedule saved.");closeModal();});
  $("f_type").addEventListener("change",()=>{$("f_category").innerHTML=categoryOptions($("f_type").value,"");});
}
function accountModal(existing={}){
  const card=isCard(existing),colorIdx=accountColorIndex(existing);
  const swatchGroups=ACCOUNT_GROUPS.map(group=>{
    const items=ACCOUNT_PALETTE.map((c,i)=>({c,i})).filter(x=>x.c.group===group);
    if(!items.length)return "";
    return `<div class="color-group"><div class="color-group-title">${group}</div><div class="color-swatches">${items.map(({c,i})=>`<div class="color-option"><button type="button" class="color-swatch ${i===colorIdx?"active":""}" data-acc-color="${i}" aria-label="${esc(c.name)}" title="${esc(c.name)}" style="background:linear-gradient(135deg,${c.from},${c.to})"></button><span class="color-label">${esc(c.label||c.name)}</span></div>`).join("")}</div></div>`;
  }).join("");
  const colorField=field("Card color","accColor",`<div class="color-groups" id="accSwatches">${swatchGroups}</div><input type="hidden" id="f_accColor" name="accColor" value="${colorIdx}"><div class="color-note">Brand colors are for identification. Saved on this device.</div>`,true);
  let photo=accountPhotos[existing.id]||null,photoChanged=false;
  openModal(card?"Credit card settings":"Edit account",field("Account","name",`<input value="${esc(existing.name)}" disabled>`)+
   field(card?"Opening outstanding balance (PHP)":"Opening balance (PHP)","openingBalance",input("openingBalance",existing.openingBalance||0,"number",'step="0.01" inputmode="decimal" required'),!card)+
   (card?field("Payment due day of month","dueDay",input("dueDay",existing.dueDay||"","number",'min="1" max="31" step="1" inputmode="numeric" placeholder="e.g. 15"')):"")+
   colorField+
   field("Card photo (optional)","accPhoto",`<div class="photo-pick"><div class="photo-prev" id="accPhotoPrev" style="${photo?`background-image:url('${photo}')`:""}"></div><div><input type="file" id="accPhoto" accept="image/*"><button type="button" class="small-action" id="accPhotoClear">Remove photo</button><div class="color-note">Shown on this card. Saved on this device only.</div></div></div>`,true)+
   (card?`<div class="field full"><div class="helper-note">With a due day set, Ledgerly reminds you in the app within 5 days of the due date while a balance is outstanding.</div></div>`:""),
   async d=>{
    if(existing.id){accountColors[existing.id]=Number(d.accColor);writeLS(LS.accColors,accountColors);}
    if(existing.id&&photoChanged){if(photo)accountPhotos[existing.id]=photo;else delete accountPhotos[existing.id];try{writeLS(LS_PHOTOS,accountPhotos);}catch{toast("That photo is too large to store on this device.");}}
    save("account",{...existing,openingBalance:Number(d.openingBalance),dueDay:card&&d.dueDay?Number(d.dueDay):""},"Account saved.");closeModal();});
  const pf=$("accPhoto");
  if(pf)pf.addEventListener("change",async()=>{const f=pf.files&&pf.files[0];if(!f)return;try{photo=await resizePhoto(f);photoChanged=true;$("accPhotoPrev").style.backgroundImage=`url('${photo}')`;}catch{toast("Could not read that image.");}});
  const pc=$("accPhotoClear");if(pc)pc.onclick=()=>{photo=null;photoChanged=true;$("accPhotoPrev").style.backgroundImage="";};
  const sw=$("accSwatches");
  if(sw)sw.addEventListener("click",e=>{const b=e.target.closest("[data-acc-color]");if(!b)return;sw.querySelectorAll(".color-swatch").forEach(x=>x.classList.toggle("active",x===b));$("f_accColor").value=b.dataset.accColor;});
}
function categoryModal(existing={}){openModal(existing.id?"Edit category":"Add category",field("Type","type",select("type",["Income","Expense"],existing.type||"Expense"))+field("Name","name",input("name",existing.name||"","text","required"))+field("Color","color",input("color",existing.color||"#6879ed","color")),async d=>{save("category",{...existing,...d},"Category saved.");closeModal();});}
function settingsModal(){
  const pending=outbox.length,rejected=failed.length,badDates=state.transactions.filter(t=>t.date&&!toYmd(t.date)).length;
  openModal("Settings & sync",
   `     <div class="field full"><div class="settings-list">
     <div class="set-row"><span>App version</span><strong>${APP_VERSION}</strong></div>
     <div class="set-row"><span>Backend API</span><strong>${!state.backendChecked?"Checking...":state.backendVersion?(state.backendVersion===EXPECTED_BACKEND?esc(state.backendVersion):"Outdated ("+esc(state.backendVersion)+")"):"Outdated"}</strong></div>
     <div class="set-row"><span>Status</span><strong>${esc($("syncText").textContent)}</strong></div>
     <div class="set-row"><span>Last sync</span><strong>${state.lastSync?esc(whenText(state.lastSync)):"Never"}</strong></div>
     <div class="set-row"><span>Waiting to upload</span><strong>${pending}</strong></div>
     <div class="set-row"><span>Rejected changes</span><strong>${rejected}</strong></div>
     <div class="set-row"><span>Unreadable dates</span><strong>${badDates}</strong></div>
     <div class="set-row"><span>Saved on this device</span><strong>${state.transactions.length} transactions</strong></div></div></div>
    <div class="field full settings-actions"><button type="button" class="secondary-btn" id="setSync">↻ Sync now</button>${rejected?'<button type="button" class="secondary-btn" id="setRetry">Retry rejected</button><button type="button" class="secondary-btn" id="setDiscard">Discard rejected</button>':""}<button type="button" class="secondary-btn" id="setUpdate">⇧ Force update app</button><button type="button" class="secondary-btn" id="setClear">Clear saved copy</button></div>
    <div class="field full"><div class="helper-note">Changes made offline are stored on this device and uploaded automatically when you are online and the app is open. If icons, dates, or layout look outdated after an update, tap Force update app once. To change the Google Sheets connection, edit config.js. If Backend API says Outdated, replace Code.gs, redeploy the Web App, then update config.js if the URL changed.</div></div>`,async()=>{});
  $("saveModal").classList.add("hidden");$("cancelModal").textContent="Close";
  $("setSync").onclick=()=>{closeModal();sync();};
  $("setUpdate").onclick=async()=>{
    toast("Updating app…");
    try{
      const regs=await navigator.serviceWorker?.getRegistrations?.()||[];
      await Promise.all(regs.map(r=>r.unregister()));
      const keys=await caches.keys();
      await Promise.all(keys.map(k=>caches.delete(k)));
    }catch(e){}
    location.reload();
  };
  if(rejected){
    $("setRetry").onclick=()=>{outbox.push(...failed.map(o=>({...o,tries:0})));failed=[];persistQueue();closeModal();sync();};
    $("setDiscard").onclick=()=>{if(confirm("Discard changes Google Sheets rejected? They will not be uploaded."))failed=[],persistQueue(),closeModal(),updateSyncUI();};
  }
  $("setClear").onclick=()=>{if(!confirm("Clear the saved copy on this device and reload from Google Sheets?"+(pending?` ${pending} change(s) waiting to upload are kept.`:"")))return;localStorage.removeItem(LS.cache);location.reload();};
}

/* ---------- launch shortcuts (?action=expense|income|transfer|goal) ---------- */
const launchAction=new URLSearchParams(location.search).get("action");
function runLaunchAction(){
  if(!launchAction) return;
  history.replaceState(null,"",location.pathname+location.hash);
  if(launchAction==="expense")txModal({type:"Expense"});
  else if(launchAction==="income")txModal({type:"Income"});
  else if(launchAction==="transfer")transferModal();
  else if(launchAction==="bill"){page("bills");const nb=nextManualBill();if(nb)logRecurringModal(nb);else recurringModal({type:"Expense",autoPost:false,frequency:"Monthly"});}
  else if(launchAction==="map")page("map");
  else if(launchAction==="goal"){page("goals");goalModal();}
  else if(launchAction==="debt"){page("debts");debtModal();}
}


/* ---------- v14 UX extras ---------- */
const LS_BACKUP="ledgerly-last-backup",LS_EXTRA="ledgerly-extra-pay";
const byRecent=(a,b)=>String(b.createdAt||b.date).localeCompare(String(a.createdAt||a.date));
function nextManualBill(){
  return state.recurring.filter(r=>isActiveRec(r)&&r.type==="Expense"&&!isAutoPost(r)&&toYmd(r.nextDate)).sort((a,b)=>toYmd(a.nextDate).localeCompare(toYmd(b.nextDate)))[0]||null;
}
/* item 2: remembered defaults */
function suggestFor(desc,type){
  const q=String(desc||"").trim().toLowerCase();if(q.length<2)return null;
  const rows=state.transactions.filter(t=>t.type===type&&t.description&&!isDebtPaymentTx(t));
  const exact=rows.filter(t=>String(t.description).trim().toLowerCase()===q).sort(byRecent)[0];
  if(exact)return {exact:true,category:exact.category,account:exact.account,amount:exact.amount,location:exact.location,lat:exact.lat,lng:exact.lng};
  const toks=q.split(/[^a-z0-9]+/).filter(w=>w.length>=3);if(!toks.length)return null;
  const tally={};rows.forEach(t=>{const d=String(t.description).toLowerCase();if(toks.some(w=>d.includes(w)))tally[t.category]=(tally[t.category]||0)+1;});
  const best=Object.entries(tally).sort((a,b)=>b[1]-a[1])[0];
  return best?{exact:false,category:best[0]}:null;
}
function wireSmartDefaults(){
  const desc=$("f_description"),cat=$("f_category"),acc=$("f_account"),amt=$("f_amount"),typ=$("f_type");if(!desc||!cat)return;
  let catDirty=false,accDirty=false;
  cat.addEventListener("change",()=>catDirty=true);if(acc)acc.addEventListener("change",()=>accDirty=true);
  const hint=document.createElement("div");hint.className="helper-note";hint.id="suggestHint";desc.parentElement.appendChild(hint);
  const apply=()=>{
    const sg=suggestFor(desc.value,typ.value);hint.textContent="";if(!sg)return;
    const parts=[];
    if(!catDirty&&[...cat.options].some(o=>o.value===sg.category)){cat.value=sg.category;parts.push(sg.category);}
    if(sg.exact){
      if(acc&&!accDirty&&[...acc.options].some(o=>o.value===sg.account)){acc.value=sg.account;parts.push(sg.account);}
      if(amt&&!amt.value&&sg.amount){amt.value=sg.amount;parts.push(money(sg.amount));}
      const loc=$("f_location");
      if(loc&&!loc.value&&sg.location&&sg.lat!==""&&sg.lat!=null&&Number(sg.lat)){loc.value=sg.location;$("f_lat").value=sg.lat;$("f_lng").value=sg.lng;parts.push("📍 "+sg.location);}
    }
    if(parts.length)hint.textContent="Filled from your history: "+parts.join(" · ")+" — change anything you like.";
  };
  desc.addEventListener("change",apply);desc.addEventListener("input",()=>{if(suggestFor(desc.value,typ.value)?.exact)apply();});desc.addEventListener("blur",apply);
}
/* item 11: place suggestions */
function savedPlaces(){
  const m=new Map();
  state.transactions.forEach(t=>{
    const la=Number(t.lat),ln=Number(t.lng);
    if(!t.location||t.lat===""||t.lat==null||!Number.isFinite(la)||(!la&&!ln))return;
    const k=String(t.location).trim().toLowerCase();
    if(!m.has(k))m.set(k,{name:String(t.location).trim(),lat:la,lng:ln,n:0});
    m.get(k).n++;
  });
  return [...m.values()].sort((a,b)=>b.n-a.n);
}
const distM=(a,b,c,d)=>{const R=6371000,r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b),h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h));};
function wirePlaceInput(){
  const loc=$("f_location");if(!loc)return;
  loc.addEventListener("change",()=>{
    const p=savedPlaces().find(x=>x.name.toLowerCase()===loc.value.trim().toLowerCase());
    if(p&&!$("f_lat").value){$("f_lat").value=p.lat;$("f_lng").value=p.lng;$("locationStatus").innerHTML=`Using saved pin for <strong>${esc(p.name)}</strong>.`;}
  });
}
async function suggestNearbyPlace(){
  try{
    if(!navigator.geolocation||!navigator.permissions||!savedPlaces().length)return;
    const perm=await navigator.permissions.query({name:"geolocation"});if(perm.state!=="granted")return;
    navigator.geolocation.getCurrentPosition(pos=>{
      const st=$("locationStatus"),loc=$("f_location");if(!st||!loc||loc.value)return;
      const here=[pos.coords.latitude,pos.coords.longitude];
      const near=savedPlaces().map(p=>({p,d:distM(here[0],here[1],p.lat,p.lng)})).filter(x=>x.d<=150).sort((a,b)=>a.d-b.d)[0];
      if(!near)return;
      st.innerHTML=`📍 Near <strong>${esc(near.p.name)}</strong> (${Math.round(near.d)} m) · <button type="button" class="text-btn" id="useNearPlace">Use this place</button>`;
      $("useNearPlace").onclick=()=>{loc.value=near.p.name;$("f_lat").value=near.p.lat;$("f_lng").value=near.p.lng;st.innerHTML=`Using saved pin for <strong>${esc(near.p.name)}</strong>.`;};
    },()=>{},{timeout:4000,maximumAge:60000});
  }catch{}
}
/* items 3, 7, 9, 10: notices on the dashboard */
function renderNotices(){
  const el=$("homeNotices");if(!el)return;
  const out=[],now=new Date(),t0=today();
  const pending=outbox.length,rejected=failed.length;
  if(rejected)out.push(`<div class="budget-alert critical"><div><strong>${rejected} change${rejected===1?" was":"s were"} rejected by Google Sheets</strong><span>They are saved on this device but not uploaded.</span></div><div class="row-actions"><button class="small-action" data-notice="retry">Retry</button><button class="small-action" data-notice="discard">Discard</button></div></div>`);
  if(pending&&!state.syncing){const off=!navigator.onLine||state.online===false;out.push(`<div class="budget-alert"><div><strong>${pending} change${pending===1?"":"s"} waiting to upload</strong><span>${off?"You're offline. They'll upload automatically when you're back online.":"Not uploaded yet."}</span></div><button class="small-action" data-notice="sync">Sync now</button></div>`);}
  const recap=monthRecap();if(recap)out.push(recap);
  if(state.transactions.length>=10){
    const lb=localStorage.getItem(LS_BACKUP),snooze=localStorage.getItem("ledgerly-backup-snooze")||"";
    const days=lb?Math.round((startOfToday()-new Date(lb+"T00:00:00"))/864e5):999;
    if(days>=30&&snooze<t0)out.push(`<div class="budget-alert"><div><strong>Time for a backup</strong><span>${lb?`Your last backup was ${days} days ago.`:"You haven't downloaded a backup yet."}</span></div><div class="row-actions"><button class="small-action" data-notice="backup">Back up now</button><button class="small-action" data-notice="snooze-backup">Later</button></div></div>`);
  }
  if(now.getHours()>=18&&state.transactions.length>=5&&!state.transactions.some(t=>toYmd(t.date)===t0)&&localStorage.getItem("ledgerly-log-reminder")!==t0)
    out.push(`<div class="budget-alert"><div><strong>Nothing logged today yet</strong><span>Add today's spending while you still remember it.</span></div><div class="row-actions"><button class="small-action primary" data-notice="add-expense">Add expense</button><button class="small-action" data-notice="dismiss-log">Dismiss</button></div></div>`);
  el.innerHTML=out.join("");
}
function prevMonthOf(m){const [y,mo]=m.split("-").map(Number),d=new Date(y,mo-2,1);return d.getFullYear()+"-"+pad(d.getMonth()+1);}
function monthRecap(){
  const cur=monthNow(),prev=prevMonthOf(cur);
  if(Number(today().slice(8,10))>10||localStorage.getItem("ledgerly-recap-"+cur))return "";
  const rows=monthTx(prev);if(!rows.length)return "";
  const sn=budgetSnapshot(prev),inc=sum(rows,"Income"),exp=sum(rows,"Expense");
  const bills=billsFor(prev),paid=bills.filter(b=>b.settled),varTot=round2(paid.reduce((a,b)=>a+b.variance,0));
  const overs=sn.items.filter(i=>i.spent>i.limit).sort((a,b)=>(b.spent-b.limit)-(a.spent-a.limit));
  const line=[];
  if(sn.hasBudget)line.push(sn.totalSpent>sn.totalLimit?`Spent ${money(sn.totalSpent)} against a ${money(sn.totalLimit)} budget (${money(sn.totalSpent-sn.totalLimit)} over).`:`Spent ${money(sn.totalSpent)} of ${money(sn.totalLimit)} — ${money(sn.totalLimit-sn.totalSpent)} left unspent.`);
  else line.push(`Spent ${money(exp)}, earned ${money(inc)}.`);
  if(overs.length)line.push(`Most over: ${esc(overs[0].category)} (+${money(overs[0].spent-overs[0].limit)}).`);
  if(paid.length)line.push(`Bills came in ${varTot===0?"on plan":money(Math.abs(varTot))+(varTot>0?" over":" under")+" plan"}.`);
  const canCopy=sn.hasBudget&&!state.budgets.some(b=>b.month===cur);
  return `<div class="budget-alert recap"><div><strong>${esc(monthLabel(prev))} recap</strong><span>${line.join(" ")}</span></div><div class="row-actions">${canCopy?`<button class="small-action primary" data-notice="copy-budget">Copy budget to ${esc(monthShort(cur))}</button>`:`<button class="small-action" data-notice="go-budgets">Review budgets</button>`}<button class="small-action" data-notice="dismiss-recap">Dismiss</button></div></div>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-notice]");if(!b)return;
  const a=b.dataset.notice,cur=monthNow();
  if(a==="sync"){sync();}
  else if(a==="retry"){outbox.push(...failed.map(o=>({...o,tries:0})));failed=[];persistQueue();updateSyncUI();sync();}
  else if(a==="discard"){if(confirm("Discard changes Google Sheets rejected? They will not be uploaded.")){failed=[];persistQueue();updateSyncUI();}}
  else if(a==="backup"){exportBackup();}
  else if(a==="snooze-backup"){const d=new Date();d.setDate(d.getDate()+7);localStorage.setItem("ledgerly-backup-snooze",ymd(d));renderNotices();}
  else if(a==="add-expense"){txModal({type:"Expense"});}
  else if(a==="dismiss-log"){localStorage.setItem("ledgerly-log-reminder",today());renderNotices();}
  else if(a==="dismiss-recap"){localStorage.setItem("ledgerly-recap-"+cur,"1");renderNotices();}
  else if(a==="go-budgets"){localStorage.setItem("ledgerly-recap-"+cur,"1");page("budgets");renderNotices();}
  else if(a==="copy-budget"){
    const items=effectiveBudgets(prevMonthOf(cur));
    mutate(items.map(i=>({op:"save",entity:"budget",record:{id:uid(),month:cur,category:i.category,limit:Number(i.limit)}})),"Budget copied to "+monthLabel(cur)+".");
    localStorage.setItem("ledgerly-recap-"+cur,"1");
  }
});
/* items 1, 5: quick add chips and bills coming up */
function renderHomeExtras(){
  renderNotices();
  const qa=$("homeQuickAdd");
  if(qa){
    const cutoff=new Date();cutoff.setDate(cutoff.getDate()-90);const cs=ymd(cutoff),map=new Map();
    state.transactions.filter(t=>t.description&&toYmd(t.date)>=cs&&!isDebtPaymentTx(t)&&!t.recurringId).sort(byRecent).forEach(t=>{
      const k=t.type+"|"+String(t.description).trim().toLowerCase();
      if(!map.has(k))map.set(k,{t,n:0});map.get(k).n++;
    });
    const top=[...map.values()].filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,4);
    qa.innerHTML=`<span class="hq-label">Quick add</span><button class="hq-chip" data-quick="Expense">＋ Expense</button><button class="hq-chip" data-quick="Income">＋ Income</button>`+top.map(x=>`<button class="hq-chip" data-quick-id="${esc(x.t.id)}">${esc(x.t.description)} <strong>${money(x.t.amount)}</strong></button>`).join("");
  }
  const bp=$("billsSoonList");
  if(bp){
    const sched=state.recurring.filter(r=>isActiveRec(r)&&r.type==="Expense"&&toYmd(r.nextDate));
    $("billsSoonPanel").classList.toggle("hidden",!sched.length);
    const rows=sched.map(r=>({r,d:toYmd(r.nextDate),days:daysUntilDate(toYmd(r.nextDate))})).filter(x=>x.days<=14).sort((a,b)=>a.days-b.days).slice(0,3);
    bp.innerHTML=rows.map(x=>{
      const when=x.days<0?`${-x.days} day${x.days===-1?"":"s"} overdue`:x.days===0?"due today":x.days===1?"due tomorrow":`due in ${x.days} days`;
      const act=isAutoPost(x.r)?`<span class="post-pill auto">Auto-posts</span>`:`<button class="small-action primary" data-log-rec="${esc(x.r.id)}">Log actual</button>`;
      return `<div class="soon-row ${x.days<0?"overdue":""}"><div><strong>${esc(x.r.description||x.r.category)}</strong><span class="tx-sub">${when} · ${fmtDate(x.d)} · ${esc(x.r.account)}</span></div><div class="soon-right"><strong>${money(x.r.amount)}</strong>${act}</div></div>`;
    }).join("")||`<div class="empty-state">No bills due in the next 14 days.</div>`;
  }
}
document.addEventListener("click",e=>{
  const q=e.target.closest("[data-quick],[data-quick-id]");if(!q)return;
  if(q.dataset.quick)txModal({type:q.dataset.quick});
  else{const t=state.transactions.find(x=>x.id===q.dataset.quickId);if(t)txModal({type:t.type,description:t.description,category:t.category,account:t.account,amount:t.amount,location:t.location,lat:t.lat,lng:t.lng});}
});
/* item 6: debt payoff planner */
function renderPayoffPlanner(){
  const host=$("payoffRows");if(!host)return;
  const inp=$("extraPay");if(inp&&document.activeElement!==inp)inp.value=localStorage.getItem(LS_EXTRA)||"";
  const extra=Math.max(0,Number(localStorage.getItem(LS_EXTRA))||0);
  const open=state.debts.filter(d=>Number(d.balance)>0.004);
  $("payoffPanel").classList.toggle("hidden",!open.length);
  if(!open.length)return;
  const target=[...open].sort((a,b)=>(Number(b.interestRate)||0)-(Number(a.interestRate)||0))[0];
  let saveI=0,saveM=0;
  host.innerHTML=open.map(d=>{
    const bal=Number(d.balance),apr=Number(d.interestRate)||0,min=Number(d.minimumPayment)||0,isT=d.id===target.id&&extra>0;
    const base=payoffEstimate(bal,apr,min),fast=isT?payoffEstimate(bal,apr,min+extra):base;
    let txt;
    if(!base&&!fast)txt=min<=0?"Set a minimum payment to estimate payoff.":"Minimum doesn't cover interest — pay more to make progress.";
    else if(isT&&fast){
      const m0=base?base.months:null;
      if(m0!=null){const dm=m0-fast.months,di=base.interest-fast.interest;saveM=Math.max(saveM,dm);saveI+=di;txt=`${fast.months} months instead of ${m0} (${dm} sooner) · saves ${money(di)} interest`;}
      else txt=`Paid off in about ${fast.months} months with the extra payment`;
    }else txt=`About ${base.months} month${base.months===1?"":"s"} at the minimum · ${money(base.interest)} interest`;
    return `<div class="payoff-row ${isT?"target":""}"><div><strong>${esc(d.name)}</strong><span class="tx-sub">${money(bal)} · ${apr}% APR · min ${money(min)}</span></div><div class="payoff-note">${isT?`<span class="post-pill auto">Extra goes here</span> `:""}${txt}</div></div>`;
  }).join("");
  $("payoffSummary").textContent=extra>0?(saveI>0?`Paying ${money(extra)} extra a month on ${target.name} (highest APR) saves about ${money(saveI)} in interest${saveM?` and finishes ${saveM} months sooner`:""}.`:`Extra goes to ${target.name}, your highest-APR debt.`):"Enter an extra monthly amount to see how much sooner you could finish and how much interest you'd save.";
}
document.addEventListener("input",e=>{if(e.target&&e.target.id==="extraPay"){localStorage.setItem(LS_EXTRA,String(Math.max(0,Number(e.target.value)||0)));renderPayoffPlanner();}});


/* ---------- wallet-style accounts page ---------- */
const LS_PHOTOS="ledgerly-card-photos";
let accountPhotos=readLS(LS_PHOTOS,{});
let walletFilter="all",walletView=localStorage.getItem("ledgerly-wallet-view")||"stack",hideBal=localStorage.getItem("ledgerly-hide-bal")==="1";
const walletOpen=new Set(),walletClosed=new Set(JSON.parse(localStorage.getItem("ledgerly-wallet-closed")||"[]"));
const WALLET_GROUPS=[{key:"Cash",label:"Cash",chip:"Cash"},{key:"E-wallet",label:"E-wallets",chip:"E-wallets"},{key:"Bank",label:"Bank accounts",chip:"Bank accounts"},{key:"Credit Card",label:"Credit cards",chip:"Credit cards"},{key:"Other",label:"Other accounts",chip:"Other"}];
const kindKey=a=>isCard(a)?"Credit Card":(["Cash","E-wallet","Bank"].includes(a.kind)?a.kind:"Other");
const wMoney=v=>hideBal?"₱ • • • •":money(v);
const isLightHex=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(h||""));if(!m)return false;const n=parseInt(m[1],16),r=n>>16,g=(n>>8)&255,b=n&255;return (0.299*r+0.587*g+0.114*b)>170;};
const KIND_SVG={
 "Cash":'<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.2"/></svg>',
 "E-wallet":'<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2"/><path d="M3 9.5h18"/></svg>',
 "Bank":'<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
 "Credit Card":'<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10.5h18M7 15h3"/></svg>',
 "Other":'<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="8"/></svg>'};
function resizePhoto(file){
  return new Promise((res,rej)=>{
    const fr=new FileReader();
    fr.onerror=rej;
    fr.onload=()=>{const img=new Image();img.onerror=rej;img.onload=()=>{
      const max=900,sc=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");
      c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",.72));};img.src=fr.result;};
    fr.readAsDataURL(file);
  });
}
function walletCard(a){
  const bal=accountBalance(a),card=isCard(a),col=accountColor(a),photo=accountPhotos[a.id],k=kindKey(a);
  const light=!photo&&isLightHex(col.from),due=card&&Number(a.dueDay)>0?` · due day ${Number(a.dueDay)}`:"";
  const bg=photo?`background-image:linear-gradient(180deg,rgba(0,0,0,.18),rgba(0,0,0,.6)),url('${photo}')`:`background:linear-gradient(135deg,${col.from},${col.to})`;
  const m=wMoney(Math.abs(bal));
  return `<article class="wcard ${light?"light":""} ${walletOpen.has(a.id)?"open":""}" data-wcard="${esc(a.id)}" style="${bg}"><div class="wc-top"><span class="wc-name"${brandOf(a)?` style="font-family:${brandOf(a).font}"`:""}>${brandBadge(a)||`<i>${KIND_SVG[k]}</i>`}${esc(a.name)}</span><span class="wc-strip-bal ${card?"owed":""}">${m}</span></div><div class="wc-bot"><div class="wc-bal ${card?"owed":""}">${m}<small>${card?(bal>0?"Outstanding balance":"Credit balance"):"Available balance"}${due}</small></div><div class="wc-actions"><button type="button" class="wc-btn" data-edit-account="${esc(a.id)}">Edit</button><button type="button" class="wc-btn main" data-open-account="${esc(a.id)}">Open account ›</button></div></div></article>`;
}
function walletRow(a){
  const bal=accountBalance(a),card=isCard(a),col=accountColor(a);
  return `<div class="wrow" data-row-acc="${esc(a.id)}" style="--acc-dot:${col.from}">${brandBadge(a)||`<span class="wr-dot"></span>`}<div><strong${brandOf(a)?` style="font-family:${brandOf(a).font}"`:""}>${esc(a.name)}</strong><small>${esc(card?"Credit card":(a.kind||"Account"))}${card&&Number(a.dueDay)>0?" · due day "+Number(a.dueDay):""}</small></div><span class="wr-bal ${card?"owed":""}">${wMoney(Math.abs(bal))}</span><button type="button" class="wc-btn" data-open-account="${esc(a.id)}">Open ›</button></div>`;
}
function renderWallet(){
  const host=$("accountGrid");if(!host)return;
  const accs=state.accounts;
  const assets=round2(accs.filter(a=>!isCard(a)).reduce((t,a)=>t+accountBalance(a),0));
  const debtTot=round2(state.debts.reduce((t,d)=>t+(Number(d.balance)>0?Number(d.balance):0),0));
  const liab=round2(cardOutstanding()+debtTot),net=round2(assets-liab);
  $("walletNet").textContent=(hideBal?"₱ • • • •":(net<0?"-":"")+money(Math.abs(net)));
  $("walletAssets").textContent=wMoney(assets);$("walletLiab").textContent=wMoney(liab);
  $("walletEye").innerHTML=hideBal?'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a12 12 0 0 1-2.6 3.3M6.4 7.6C4.3 9 3 11 2.5 12c1 2 4.5 6 9.5 6 1.5 0 2.9-.4 4.1-1M9.9 10a3 3 0 0 0 4.1 4.1"/></svg>':'<svg viewBox="0 0 24 24" width="20" height="20"><path d="M2.5 12c1-2 4.5-6 9.5-6s8.5 4 9.5 6c-1 2-4.5 6-9.5 6s-8.5-4-9.5-6z"/><circle cx="12" cy="12" r="3"/></svg>';
  $("walletEye").setAttribute("aria-label",hideBal?"Show balances":"Hide balances");
  const present=WALLET_GROUPS.filter(g=>accs.some(a=>kindKey(a)===g.key));
  if(walletFilter!=="all"&&!present.some(g=>g.key===walletFilter))walletFilter="all";
  $("walletChips").innerHTML=`<button class="wchip ${walletFilter==="all"?"active":""}" data-wfilter="all">All</button>`+present.map(g=>`<button class="wchip ${walletFilter===g.key?"active":""}" data-wfilter="${g.key}">${g.chip}</button>`).join("");
  const shown=walletFilter==="all"?accs:accs.filter(a=>kindKey(a)===walletFilter);
  $("walletCount").textContent=`${shown.length} account${shown.length===1?"":"s"}`;
  document.querySelectorAll("#walletViews [data-wview]").forEach(b=>b.classList.toggle("active",b.dataset.wview===walletView));
  host.className="wallet-groups view-"+walletView;
  host.innerHTML=present.filter(g=>walletFilter==="all"||walletFilter===g.key).map(g=>{
    const list=shown.filter(a=>kindKey(a)===g.key),closed=walletClosed.has(g.key);
    const tot=round2(list.reduce((t,a)=>t+(g.key==="Credit Card"?-1:1)*accountBalance(a),0));
    const body=walletView==="list"?`<div class="wlist">${list.map(walletRow).join("")}</div>`:`<div class="${walletView==="stack"?"wstack":walletView==="grid"?"wgrid":"wcards"}">${list.map(walletCard).join("")}</div>`;
    return `<section class="wgroup ${closed?"collapsed":""}"><button type="button" class="wg-head" data-wgroup="${g.key}"><span>${g.label}<svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 9l6 6 6-6"/></svg></span><strong>${g.key==="Credit Card"&&tot<0?"-":""}${wMoney(Math.abs(tot))}</strong></button>${closed?"":body}</section>`;
  }).join("")||'<div class="empty-state">No accounts yet. Tap ＋ to add one.</div>';
}
function addAccountModal(){
  openModal("Add account",
   field("Template","template",`<select id="f_template" name="template"><option value="">Custom account</option>${["E-wallets","Banks"].map(g=>`<optgroup label="${g}">${ACCOUNT_PALETTE.filter(c=>c.group===g&&BRAND_STYLE[c.name]).map(c=>`<option value="${esc(c.name)}">${esc(BRAND_STYLE[c.name].full)}</option>`).join("")}</optgroup>`).join("")}</select>`,true)+
   field("Name","name",input("name","","text",'required maxlength="40" placeholder="e.g. GoTyme, BDO Savings"'))+
   field("Type","kind",select("kind",["Cash","E-wallet","Bank","Credit Card"],"E-wallet"))+
   field("Opening balance (PHP)","openingBalance",input("openingBalance","0","number",'step="0.01" inputmode="decimal"'))+
   field("Payment due day (credit cards)","dueDay",input("dueDay","","number",'min="1" max="31" step="1" inputmode="numeric" placeholder="e.g. 15"')),
   async d=>{
    const name=String(d.name||"").trim();
    if(!name)throw new Error("Enter an account name.");
    if(state.accounts.some(a=>a.name.toLowerCase()===name.toLowerCase()))throw new Error("An account with that name already exists.");
    const card=d.kind==="Credit Card";
    save("account",{id:uid(),name,kind:d.kind,openingBalance:Number(d.openingBalance)||0,dueDay:card&&d.dueDay?Number(d.dueDay):""},"Account added.");
    closeModal();
  });
  const tpl=$("f_template");
  if(tpl)tpl.onchange=()=>{
    const p=ACCOUNT_PALETTE.find(c=>c.name===tpl.value);if(!p)return;
    $("f_name").value=BRAND_STYLE[p.name].full;$("f_kind").value=p.group==="Banks"?"Bank":"E-wallet";
  };
}
document.addEventListener("click",e=>{
  const t=e.target;
  const f=t.closest("[data-wfilter]");if(f){walletFilter=f.dataset.wfilter;renderWallet();return;}
  const v=t.closest("[data-wview]");if(v){walletView=v.dataset.wview;localStorage.setItem("ledgerly-wallet-view",walletView);renderWallet();return;}
  if(t.closest("#walletEye")){hideBal=!hideBal;localStorage.setItem("ledgerly-hide-bal",hideBal?"1":"0");renderWallet();return;}
  if(t.closest("#walletAdd")){addAccountModal();return;}
  const g=t.closest("[data-wgroup]");if(g){const k=g.dataset.wgroup;walletClosed.has(k)?walletClosed.delete(k):walletClosed.add(k);localStorage.setItem("ledgerly-wallet-closed",JSON.stringify([...walletClosed]));renderWallet();return;}
  const o=t.closest("[data-open-account]");
  if(o){const a=state.accounts.find(x=>x.id===o.dataset.openAccount);if(a){page("transactions");["transactionSearch","typeFilter","categoryFilter","transactionMonth"].forEach(id=>{const el=$(id);if(el)el.value="";});const sel=$("accountFilter");sel.value=a.name;renderTransactions();}return;}
  const wr=t.closest("[data-row-acc]");if(wr&&!t.closest("button")){const a=state.accounts.find(x=>x.id===wr.dataset.rowAcc);if(a)accountModal(a);return;}
  if(t.closest("[data-edit-account]"))return;
  const c=t.closest(".wstack .wcard");
  if(c){const id=c.dataset.wcard;walletOpen.has(id)?walletOpen.delete(id):walletOpen.add(id);c.classList.toggle("open",walletOpen.has(id));}
});

/* ---------- rendering ---------- */

/* ---------- calendar, history and "will my balance cover it?" ---------- */
const monthEnd=m=>{const [y,mo]=m.split("-").map(Number);return m+"-"+pad(new Date(y,mo,0).getDate());};
const calTypeClass=t=>t==="Income"?"in":t==="Expense"?"out":t==="Debt"?"debt":"card";
const calTypeLabel=e=>e.type==="Income"?"Income":e.type==="Debt"?"Debt payment":e.type==="Card"?"Credit card":(e.other?"Expense":"Bill");
const calStatusLabel=e=>e.status==="paid"?(e.type==="Income"?"Received":"Paid"):e.status==="overdue"?"Overdue":e.status==="auto"?"Auto-posts":(e.type==="Income"?"Expected":"Due");
function shortMoney(n){n=Math.abs(Number(n)||0);return "₱"+(n>=10000?(n/1000).toFixed(n%1000===0?0:1).replace(/\.0$/,"")+"k":Math.round(n).toLocaleString("en-PH"));}
function monthShort(m,withYear){return new Date(m+"-01T00:00:00").toLocaleDateString("en",withYear?{month:"short",year:"2-digit"}:{month:"short"});}
function dayLabel(d){return new Date(d+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric"});}

/* Everything that moves money in one month: scheduled items (with paid / due / overdue status), debt minimums, card payments. */
function calEvents(m,opts={}){
  const now=today(),start=m+"-01",end=monthEnd(m),txs=monthTx(m),used=new Set(),ev=[];
  state.recurring.forEach(r=>{
    if(r.type!=="Income"&&r.type!=="Expense")return;
    const act=isActiveRec(r);
    const linked=txs.filter(t=>t.recurringId&&String(t.recurringId)===String(r.id)&&t.type===r.type).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    if(!act&&!linked.length)return;
    let dates=billOccurrences(r,m);
    if(!act&&r.frequency!=="Once")dates=dates.slice(0,linked.length);
    const name=r.description||r.category||r.type,auto=isAutoPost(r),n=Math.max(dates.length,linked.length);
    for(let i=0;i<n;i++){
      const tx=linked[i],d=dates[i];
      if(tx){used.add(tx.id);ev.push({date:toYmd(tx.date),name,type:r.type,amount:Number(tx.amount)||0,status:"paid",txId:tx.id,rid:r.id,category:r.category,account:tx.account||r.account});}
      else if(d){ev.push({date:d,name,type:r.type,amount:Number(r.amount)||0,status:d>=now?"due":(auto?"auto":"overdue"),rid:r.id,manual:!auto,category:r.category,account:r.account});}
    }
  });
  txs.filter(t=>t.type==="Expense"&&isDebtPaymentTx(t)&&!used.has(t.id)).forEach(t=>{used.add(t.id);ev.push({date:toYmd(t.date),name:t.description||"Debt payment",type:"Debt",amount:Number(t.amount)||0,status:"paid",txId:t.id,category:"Debt payment",account:t.account});});
  if(m>=monthNow()){
    debtDueBetween(m===monthNow()?now:start,end).forEach(x=>ev.push({date:x.date,name:x.name+" (minimum)",type:"Debt",amount:x.amount,status:x.overdue?"overdue":"due",category:"Debt minimum"}));
    state.accounts.filter(a=>isCard(a)&&Number(a.dueDay)>=1&&Number(a.dueDay)<=31).forEach(a=>{
      const bal=accountBalance(a);if(bal<=0.005)return;
      const dd=ymd(nextDue(Number(a.dueDay)));
      if(dd>=start&&dd<=end)ev.push({date:dd,name:a.name+" payment",type:"Card",amount:round2(bal),status:"due",category:"Balance outstanding now",account:a.name,accId:a.id});
    });
  }
  if(opts.all)txs.forEach(t=>{if(used.has(t.id)||(t.type!=="Income"&&t.type!=="Expense"))return;ev.push({date:toYmd(t.date),name:t.description||t.category,type:t.type,amount:Number(t.amount)||0,status:"paid",txId:t.id,category:t.category,account:t.account,other:true});});
  return ev.filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date)||((a.type==="Income"?0:1)-(b.type==="Income"?0:1))||b.amount-a.amount);
}
/* Unpaid money still to move between two dates. Late manual bills count today; late income is NOT counted until it arrives. */
function forecastItems(from,through){
  const out=[];let m=from.slice(0,7),guard=0;
  while(m<=through.slice(0,7)&&guard++<14){
    calEvents(m).forEach(e=>{
      if(e.status!=="due"&&e.status!=="overdue")return;
      if(e.status==="overdue"&&e.type==="Income")return;
      const date=e.date<from?from:e.date;
      if(date>through)return;
      out.push({...e,date,late:e.status==="overdue"});
    });
    m=addMonths(m,1);
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date)||((a.type==="Income"?0:1)-(b.type==="Income"?0:1))||b.amount-a.amount);
}
function projectCash(through){
  const from=today(),items=forecastItems(from,through);
  let bal=liquidBalance();const start=bal,byDay=new Map();
  items.forEach(it=>{bal=round2(bal+(it.type==="Income"?it.amount:-it.amount));it.after=bal;byDay.set(it.date,bal);});
  return {from,through,start,items,end:bal,byDay};
}
function dailySeries(p){
  const out=[];let cur=p.start,d=p.from,guard=0;
  while(d<=p.through&&guard++<800){if(p.byDay.has(d))cur=p.byDay.get(d);out.push({date:d,bal:cur});d=addDaysYmd(d,1);}
  return out;
}
function coverAnalysis(days){
  const p=projectCash(addDaysYmd(today(),days));
  const outs=p.items.filter(i=>i.type!=="Income"),ins=p.items.filter(i=>i.type==="Income");
  const due=round2(outs.reduce((a,i)=>a+i.amount,0)),inc=round2(ins.reduce((a,i)=>a+i.amount,0));
  const series=dailySeries(p);
  let min=p.start,minDate=p.from,short=null;
  series.forEach(s=>{if(s.bal<min){min=s.bal;minDate=s.date;}if(!short&&s.bal<0)short=s;});
  const level=!p.items.length?"clear":min<0?"short":min<Math.max(500,due*0.1)?"tight":"ok";
  const trigger=short?p.items.find(i=>i.date===short.date&&i.type!=="Income"):null;
  const rescue=short?ins.find(i=>i.date>short.date):null;
  return {days,p,due,inc,series,min:round2(min),minDate,short,level,trigger,rescue,start:p.start,end:p.end,outs,ins};
}

/* ----- dashboard: will your balance cover it? ----- */
function renderCoverCard(){
  const panel=$("coverPanel");if(!panel)return;
  const days=state.coverDays||30;
  document.querySelectorAll("[data-cover]").forEach(b=>b.classList.toggle("active",Number(b.dataset.cover)===days));
  const a=coverAnalysis(days),pal=chartPalette();
  const badge=$("coverBadge"),names={ok:"Covered",tight:"Tight",short:"Short",clear:"Clear"};
  badge.textContent=names[a.level];badge.className="safe-badge"+(a.level==="ok"?" ok":a.level==="short"?" over":a.level==="tight"?" warn":"");
  $("coverSub").textContent=`Cash in your non-credit-card accounts vs what is due in the next ${days} days`;
  let msg;
  if(a.level==="clear")msg=`Nothing is scheduled in the next ${days} days, so your ${money(a.start)} is not committed.`;
  else if(a.level==="short"){
    msg=`Not on current numbers. You would be ${money(-a.min)} short around ${fmtDate(a.short.date)}${a.trigger?`, when ${a.trigger.name} (${money(a.trigger.amount)}) is due`:""}.`;
    msg+=a.rescue?` Income of ${money(a.rescue.amount)} (${a.rescue.name}) is not due until ${fmtDate(a.rescue.date)}, so it arrives after the gap.`:" No income is scheduled to fill the gap in this period.";
  }else if(a.level==="tight")msg=`Just about. You would dip to ${money(a.min)} on ${fmtDate(a.minDate)}, which leaves very little buffer.`;
  else msg=`Yes. Your ${money(a.start)} covers the ${money(a.due)} due${a.inc?`, and you would finish around ${money(a.end)} after ${money(a.inc)} of income`:""}. Lowest point: ${money(a.min)} on ${fmtDate(a.minDate)}.`;
  const bs=budgetSnapshot(monthNow());
  if(bs.hasBudget&&bs.safe>0&&a.min<bs.safe&&a.level!=="clear")msg+=` Note: safe-to-spend shows ${money(bs.safe)}, but your lowest projected cash is ${money(a.min)}, so spend by cash, not only by budget.`;
  const v=$("coverVerdict");v.textContent=msg;v.className="cover-verdict "+a.level;
  $("coverCash").textContent=money(a.start);$("coverDue").textContent=money(a.due);$("coverIncome").textContent=money(a.inc);
  $("coverLow").textContent=money(a.min);$("coverLow").classList.toggle("negative",a.min<0);
  const sc=$("safeCover");
  if(sc){
    sc.className="safe-cover "+a.level;
    sc.textContent=a.level==="short"?`Cash check: ${money(-a.min)} short by ${fmtDate(a.short.date)}. See the forecast below.`:a.level==="tight"?`Cash check: tight. Lowest projected cash ${money(a.min)}.`:a.level==="ok"?`Cash check: your balance covers everything due in ${days} days.`:"";
    sc.classList.toggle("hidden",a.level==="clear");
  }
  const zero=a.series.map(()=>0),bad=a.min<0;
  chart("coverChart","line",{labels:a.series.map(s=>dayLabel(s.date)),datasets:[
    {label:"Projected cash",data:a.series.map(s=>s.bal),borderColor:bad?pal.expense:pal.income,backgroundColor:(bad?pal.expense:pal.income)+"18",fill:true,tension:0,stepped:true,pointRadius:0,borderWidth:2},
    {label:"Zero",data:zero,borderColor:getComputedStyle(document.body).getPropertyValue("--muted").trim()||"#888",borderDash:[4,4],borderWidth:1,pointRadius:0,fill:false}]});
  const rows=a.p.items.slice(0,6);
  $("coverList").innerHTML=rows.length?`<div class="cover-row head"><span>DATE</span><span>WHAT</span><span>AMOUNT</span><span>CASH AFTER</span></div>`+rows.map(it=>`<div class="cover-row ${it.after<0?"neg":""}"><span class="cover-date">${esc(dayLabel(it.date))}</span><span class="cover-name"><strong>${esc(it.name)}</strong><small>${esc(calTypeLabel(it))}${it.late?" · overdue":""}</small></span><span class="amount ${it.type==="Income"?"income":"expense"}">${it.type==="Income"?"+":"−"}${money(it.amount)}</span><span class="cover-after ${it.after<0?"neg":""}">${money(it.after)}</span></div>`).join("")+(a.p.items.length>rows.length?`<div class="cover-more">+${a.p.items.length-rows.length} more in the calendar</div>`:""):"";
}

/* ----- calendar page ----- */
function renderCalendarPage(){
  if(state.page!=="calendar")return;
  const view=state.calView||"calendar";
  $("calViewCalendar").classList.toggle("hidden",view!=="calendar");
  $("calViewHistory").classList.toggle("hidden",view!=="history");
  document.querySelectorAll("[data-calview]").forEach(b=>b.classList.toggle("active",b.dataset.calview===view));
  if(view==="calendar")renderCalendarView();else renderHistoryView();
}
function renderCalendarView(){
  const m=state.calMonth||(state.calMonth=monthNow()),now=today(),end=monthEnd(m),cur=monthNow();
  $("calMonthLabel").textContent=monthLabel(m);$("calAll").checked=!!state.calAll;
  const ev=calEvents(m,{all:!!state.calAll}),byDate=new Map();
  ev.forEach(e=>{if(!byDate.has(e.date))byDate.set(e.date,[]);byDate.get(e.date).push(e);});
  const series=m>=cur?new Map(dailySeries(projectCash(end)).map(s=>[s.date,s.bal])):new Map();
  const isIn=e=>e.type==="Income",tot=f=>round2(ev.filter(f).reduce((a,e)=>a+e.amount,0));
  const inAll=tot(isIn),inPaid=tot(e=>isIn(e)&&e.status==="paid"),outAll=tot(e=>!isIn(e)),outPaid=tot(e=>!isIn(e)&&e.status==="paid");
  $("calIn").textContent=money(inAll);$("calInNote").textContent=`${money(inPaid)} received · ${money(round2(inAll-inPaid))} to come`;
  $("calOut").textContent=money(outAll);$("calOutNote").textContent=`${money(outPaid)} paid · ${money(round2(outAll-outPaid))} still due`;
  $("calNet").textContent=money(round2(inAll-outAll));$("calNet").classList.toggle("negative",inAll-outAll<0);
  let low=null;series.forEach((b,d)=>{if(d<=end&&d.startsWith(m)&&(!low||b<low.bal))low={date:d,bal:b};});
  $("calLow").textContent=low?money(low.bal):"—";$("calLow").classList.toggle("negative",!!low&&low.bal<0);
  $("calLowNote").textContent=low?`Lowest cash, ${dayLabel(low.date)}`:(m<cur?"Past month":"No forecast yet");
  const [y,mo]=m.split("-").map(Number),first=new Date(y,mo-1,1).getDay(),days=new Date(y,mo,0).getDate();
  if(!state.calSel||!state.calSel.startsWith(m))state.calSel=(m===cur?now:m+"-01");
  let cells="";
  for(let i=0;i<first;i++)cells+='<span class="cal-cell blank"></span>';
  for(let d=1;d<=days;d++){
    const date=m+"-"+pad(d),list=byDate.get(date)||[],bal=series.get(date);
    const chips=list.slice(0,2).map(e=>`<span class="cal-chip ${calTypeClass(e.type)} ${e.status}"><span class="nm">${e.status==="paid"?"✓ ":""}${esc(e.name)}</span><b>${shortMoney(e.amount)}</b></span>`).join("")+(list.length>2?`<span class="cal-more">+${list.length-2} more</span>`:"");
    const dots=list.slice(0,5).map(e=>`<i class="cal-dot ${calTypeClass(e.type)} ${e.status}"></i>`).join("");
    const cls=["cal-cell",date===now?"today":"",date===state.calSel?"sel":"",bal!=null&&bal<0?"short":"",list.length?"has":""].filter(Boolean).join(" ");
    cells+=`<button type="button" class="${cls}" data-cal-day="${date}"><span class="cal-num">${d}</span><span class="cal-chips">${chips}</span><span class="cal-dots">${dots}</span>${list.length&&bal!=null?`<span class="cal-bal ${bal<0?"neg":""}">${shortMoney(bal)}</span>`:""}</button>`;
  }
  $("calGrid").innerHTML=cells;
  renderCalDay(state.calSel,byDate,series);
}
function renderCalDay(date,byDate,series){
  const list=byDate.get(date)||[],isIn=e=>e.type==="Income";
  const inn=round2(list.filter(isIn).reduce((a,e)=>a+e.amount,0)),out=round2(list.filter(e=>!isIn(e)).reduce((a,e)=>a+e.amount,0));
  const title=new Date(date+"T00:00:00").toLocaleDateString("en-PH",{weekday:"long",month:"long",day:"numeric"});
  const bal=series.get(date);
  const rows=list.map(e=>{
    let act="";
    if(e.txId)act=`<button class="small-action" data-edit-tx="${esc(e.txId)}">Edit</button>`;
    else if(e.rid&&e.manual&&(e.status==="due"||e.status==="overdue"))act=`<button class="small-action primary" data-log-rec="${esc(e.rid)}">Log</button>`;
    else if(e.accId)act=`<button class="small-action primary" data-pay-card="${esc(e.accId)}">Pay</button>`;
    return `<div class="cal-item ${e.status}"><i class="cal-dot ${calTypeClass(e.type)} ${e.status}"></i><div class="cal-item-main"><strong>${esc(e.name)}</strong><small>${esc(calTypeLabel(e))}${e.category?" · "+esc(e.category):""}${e.account?" · "+esc(e.account):""}</small></div><div class="cal-item-side"><strong class="amount ${isIn(e)?"income":"expense"}">${isIn(e)?"+":"−"}${money(e.amount)}</strong><span class="cal-status ${e.status}">${calStatusLabel(e)}</span></div>${act}</div>`;
  }).join("");
  $("calDay").innerHTML=`<div class="panel-heading"><div><h3>${esc(title)}</h3><p>${list.length?`${money(inn)} in · ${money(out)} out`:"Nothing scheduled"}</p></div>${bal!=null?`<span class="safe-badge ${bal<0?"over":"ok"}" title="Projected cash at the end of this day">Cash ${money(bal)}</span>`:""}</div>${rows||`<div class="empty-state">No bills, income or payments on this day.${state.calAll?"":" Turn on “Show all transactions” to include everyday spending."}</div>`}`;
}

/* ----- history ----- */
function liquidAt(date){
  const dt=t=>String(t.date).slice(0,10);
  if(!state.accounts.length)return state.transactions.filter(t=>dt(t)<=date).reduce((a,t)=>a+(t.type==="Income"?1:-1)*Number(t.amount||0),0);
  let tot=0;
  state.accounts.filter(a=>!isCard(a)).forEach(a=>{
    const tx=state.transactions.filter(t=>t.account===a.name&&dt(t)<=date);
    const tin=state.transfers.filter(t=>t.toAccount===a.name&&String(t.date).slice(0,10)<=date).reduce((s,t)=>s+Number(t.amount||0),0);
    const tout=state.transfers.filter(t=>t.fromAccount===a.name&&String(t.date).slice(0,10)<=date).reduce((s,t)=>s+Number(t.amount||0),0);
    tot+=Number(a.openingBalance||0)+sum(tx,"Income")-sum(tx,"Expense")+tin-tout;
  });
  return tot;
}
function renderHistoryView(){
  const n=state.histRange||6,cur=monthNow(),months=Array.from({length:n},(_,i)=>addMonths(cur,i-n+1));
  document.querySelectorAll("[data-hist]").forEach(b=>b.classList.toggle("active",Number(b.dataset.hist)===n));
  const withYear=n>6||months[0].slice(0,4)!==cur.slice(0,4),labels=months.map(m=>monthShort(m,withYear)),pal=chartPalette();
  const inc=months.map(m=>round2(sum(monthTx(m),"Income"))),exp=months.map(m=>round2(sum(monthTx(m),"Expense"))),net=inc.map((v,i)=>round2(v-exp[i]));
  const prim=getComputedStyle(document.body).getPropertyValue("--primary").trim()||"#5367e8";
  chart("histFlowChart","bar",{labels,datasets:[
    {label:"Income",data:inc,backgroundColor:pal.income,borderRadius:4},
    {label:"Expenses",data:exp,backgroundColor:pal.expense,borderRadius:4},
    {type:"line",label:"Net",data:net,borderColor:"#d9962b",backgroundColor:"#d9962b",tension:.3,pointRadius:3,borderWidth:2,fill:false}]});
  const bal=months.map(m=>round2(liquidAt(m===cur?today():monthEnd(m))));
  chart("histBalanceChart","line",{labels,datasets:[{label:"Cash on hand",data:bal,borderColor:prim,backgroundColor:prim+"22",fill:true,tension:.3,pointRadius:3,borderWidth:2}]});
  // what's paid: bills x months
  const per=months.map(m=>billsFor(m)),rows=new Map();
  per.forEach((bills,i)=>bills.forEach(b=>{const id=b.schedule.id;if(!rows.has(id))rows.set(id,{name:b.name,amount:Number(b.schedule.amount)||0,freq:b.schedule.frequency,cells:Array(n).fill(null)});rows.get(id).cells[i]=b;}));
  $("paidHead").innerHTML=`<tr><th>BILL</th>${labels.map(l=>`<th>${esc(l)}</th>`).join("")}</tr>`;
  const cell=(b,m)=>{
    if(!b)return '<td class="pm none">·</td>';
    if(b.status==="paid")return `<td class="pm paid">✓ ${money(b.actual)}</td>`;
    if(b.status==="partial")return `<td class="pm partial">part ${money(b.actual)}<small>of ${money(b.planned)}</small></td>`;
    if(b.status==="overdue")return `<td class="pm missed">✕ not paid<small>${money(b.planned)}</small></td>`;
    if(m===cur)return `<td class="pm upcoming">due ${b.due?Number(b.due.slice(8,10)):""}<small>${money(b.planned)}</small></td>`;
    return '<td class="pm none">—</td>';
  };
  const list=[...rows.values()].sort((a,b)=>a.name.localeCompare(b.name));
  $("paidBody").innerHTML=list.length?list.map(r=>`<tr><td><strong>${esc(r.name)}</strong><small class="pm-sub">${money(r.amount)} · ${esc(r.freq||"")}</small></td>${r.cells.map((b,i)=>cell(b,months[i])).join("")}</tr>`).join("")+
    `<tr class="pm-foot"><td>Planned</td>${per.map(b=>`<td>${money(round2(b.reduce((a,x)=>a+x.planned,0)))}</td>`).join("")}</tr><tr class="pm-foot"><td>Paid</td>${per.map(b=>`<td>${money(round2(b.reduce((a,x)=>a+x.actual,0)))}<small>${b.filter(x=>x.settled).length} of ${b.length} bills</small></td>`).join("")}</tr>`
    :`<tr><td colspan="${n+1}" class="empty-state">No bills to show yet. Add recurring expenses to track what is paid.</td></tr>`;
  // what changed: month to date vs same days last month
  const prev=addMonths(cur,-1),cut=Number(today().slice(8,10)),dayOf=t=>Number(String(t.date).slice(8,10));
  const curTx=monthTx(cur).filter(t=>dayOf(t)<=cut),prevTx=monthTx(prev).filter(t=>dayOf(t)<=cut);
  $("changeSub").textContent=`${monthShort(cur)} 1–${cut} compared with ${monthShort(prev)} 1–${cut}`;
  const billsCur=round2(billsFor(cur).reduce((a,b)=>a+b.planned,0)),billsPrev=round2(billsFor(prev).reduce((a,b)=>a+b.planned,0));
  const stat=(label,c,p,goodUp)=>{const d=round2(c-p),pc=p?Math.abs(d)/Math.abs(p)*100:null,up=d>0;return `<div class="change-stat"><span>${label}</span><strong>${money(c)}</strong><small class="${d===0?"":(up===goodUp?"good":"bad")}">${d===0?"No change":`${up?"▲":"▼"} ${money(Math.abs(d))}${pc!=null?` (${pc.toFixed(0)}%)`:""}`} <em>vs ${money(p)}</em></small></div>`;};
  const ci=sum(curTx,"Income"),pi=sum(prevTx,"Income"),ce=sum(curTx,"Expense"),pe=sum(prevTx,"Expense");
  $("changeSummary").innerHTML=stat("Income",ci,pi,true)+stat("Expenses",ce,pe,false)+stat("Net",ci-ce,pi-pe,true)+stat("Bills scheduled (whole month)",billsCur,billsPrev,false);
  const cc=catTotals(curTx),pc2=catTotals(prevTx),cats=[...new Set([...cc.keys(),...pc2.keys()])].map(c=>({c,cur:cc.get(c)||0,prev:pc2.get(c)||0})).map(x=>({...x,d:round2(x.cur-x.prev)})).filter(x=>Math.abs(x.d)>=0.5).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,6);
  $("changeList").innerHTML=cats.length?cats.map(x=>`<div class="change-row"><span class="change-cat">${esc(x.c)}${!x.prev?' <em>new</em>':!x.cur?' <em>none this month</em>':""}</span><span class="change-vals">${money(x.prev)} → ${money(x.cur)}</span><strong class="${x.d>0?"bad":"good"}">${x.d>0?"▲":"▼"} ${money(Math.abs(x.d))}</strong></div>`).join(""):'<div class="empty-state">No category changes to show yet for this period.</div>';
}

document.addEventListener("click",e=>{
  const b=e.target.closest("[data-calview],[data-hist],[data-cover],[data-cal-day],[data-cal-nav],[data-scroll]");
  if(!b)return;
  if(b.dataset.calview){state.calView=b.dataset.calview;renderCalendarPage();}
  else if(b.dataset.hist){state.histRange=Number(b.dataset.hist);renderHistoryView();}
  else if(b.dataset.cover){state.coverDays=Number(b.dataset.cover);renderCoverCard();}
  else if(b.dataset.calDay){state.calSel=b.dataset.calDay;renderCalendarView();}
  else if(b.dataset.calNav){
    const k=b.dataset.calNav;
    if(k==="today"){state.calMonth=monthNow();state.calSel=today();}
    else{state.calMonth=addMonths(state.calMonth||monthNow(),k==="prev"?-1:1);state.calSel="";}
    renderCalendarView();
  }
  else if(b.dataset.scroll){const t=$(b.dataset.scroll);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});}
});
$("calAll")&&$("calAll").addEventListener("change",e=>{state.calAll=e.target.checked;renderCalendarView();});

function renderAll(){
  [renderDashboard,renderCoverCard,renderCalendarPage,renderTransactions,renderAccounts,renderCardReminders,renderBudgets,renderBills,renderMap,renderHomeExtras,renderPayoffPlanner,renderGoals,renderDebts,renderRecurring,renderCategories,renderReports].forEach(fn=>{try{fn();}catch(e){console.error(fn.name,e);}});
}

/* ---------- swipe to edit/delete (mobile transaction list) ---------- */
let lastSwipe=0;
function initSwipe(container){
  const W=132;let item=null,content=null,sx=0,sy=0,base=0,lock=null,x=0;
  container.addEventListener("touchstart",e=>{
    const it=e.target.closest(".swipe-item");if(!it||e.target.closest(".swipe-actions"))return;
    container.querySelectorAll(".swipe-item.open").forEach(o=>{if(o!==it)o.classList.remove("open");});
    item=it;content=it.querySelector(".swipe-content");const t=e.touches[0];sx=t.clientX;sy=t.clientY;lock=null;base=it.classList.contains("open")?-W:0;x=base;
  },{passive:true});
  container.addEventListener("touchmove",e=>{
    if(!item)return;const t=e.touches[0],dx=t.clientX-sx,dy=t.clientY-sy;
    if(lock===null&&(Math.abs(dx)>8||Math.abs(dy)>8)){lock=Math.abs(dx)>Math.abs(dy)?"x":"y";if(lock==="x")item.classList.add("dragging");}
    if(lock!=="x")return;x=Math.max(-W,Math.min(0,base+dx));content.style.transform=`translateX(${x}px)`;
  },{passive:true});
  const end=()=>{
    if(!item)return;
    if(lock==="x"){lastSwipe=Date.now();item.classList.toggle("open",x<-W/2);content.style.transform="";item.classList.remove("dragging");}
    item=null;content=null;lock=null;
  };
  container.addEventListener("touchend",end);container.addEventListener("touchcancel",end);
}

/* ---------- events ---------- */
document.addEventListener("click",e=>{
  const mr=e.target.closest(".map-row");
  if(mr&&leafMap&&leafLayer){
    const id=mr.dataset.mapTx,row=mapRows.find(t=>t.id===id);
    if(row){
      const open=()=>leafLayer.eachLayer(l=>{if(l._txId&&String(l._txId).split(",").includes(id)){if(l.openPopup)l.openPopup();}});
      leafMap.setView([Number(row.lat),Number(row.lng)],17,{animate:false});
      setTimeout(open,80);$("mapCanvas").scrollIntoView({behavior:"smooth",block:"center"});
    }
  }
  const sc=e.target.closest(".swipe-content");
  if(sc&&!e.target.closest("button")){
    if(Date.now()-lastSwipe<350)return;
    const it=sc.parentElement;
    if(it.classList.contains("open")){it.classList.remove("open");return;}
    const t=state.transactions.find(x=>x.id===sc.dataset.tapTx);if(t)txModal(t);return;
  }
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.page)page(b.dataset.page);if(b.dataset.goto)page(b.dataset.goto);
  if(b.dataset.editAccount){const a=state.accounts.find(x=>x.id===b.dataset.editAccount);if(a)accountModal(a);}
  if(b.dataset.payCard){
    const card=state.accounts.find(x=>x.id===b.dataset.payCard);
    const from=state.accounts.find(x=>!isCard(x)&&x.name==="Bank Account")||state.accounts.find(x=>!isCard(x));
    if(card&&from)transferModal({fromAccount:from.name,toAccount:card.name,amount:Math.max(0,round2(accountBalance(card))),description:"Credit card payment"});
  }
  if(b.dataset.editTransfer){const t=state.transfers.find(x=>x.id===b.dataset.editTransfer);if(t)transferModal(t);}
  if(b.dataset.deleteTransfer)remove("transfer",b.dataset.deleteTransfer);
  if(b.dataset.editTx){const t=state.transactions.find(x=>x.id===b.dataset.editTx);if(t)txModal(t);}
  if(b.dataset.deleteTx)remove("transaction",b.dataset.deleteTx);
  if(b.dataset.editBudget){const x=state.budgets.find(y=>y.id===b.dataset.editBudget);if(x)budgetModal(x);}
  if(b.dataset.deleteBudget)remove("budget",b.dataset.deleteBudget);
  if(b.dataset.setBudget){const cat=b.dataset.setBudget,m=$("budgetMonth")?.value||monthNow();const x=state.budgets.find(y=>y.month===m&&y.category===cat)||effectiveBudgetFor(m,cat);budgetModal(x||{category:cat,month:m});}
  if(b.dataset.logRec){const x=state.recurring.find(y=>y.id===b.dataset.logRec);if(x)logRecurringModal(x);}
  if(b.dataset.editRec){const x=state.recurring.find(y=>y.id===b.dataset.editRec);if(x)recurringModal(x);}
  if(b.dataset.deleteRec)remove("recurring",b.dataset.deleteRec);
  if(b.dataset.editCat){const x=state.categories.find(y=>y.id===b.dataset.editCat);if(x)categoryModal(x);}
  if(b.dataset.deleteCat)remove("category",b.dataset.deleteCat);
  if(b.dataset.editGoal){const x=state.goals.find(y=>y.id===b.dataset.editGoal);if(x)goalModal(x);}
  if(b.dataset.deleteGoal)remove("goal",b.dataset.deleteGoal);
  if(b.dataset.fundGoal){const x=state.goals.find(y=>y.id===b.dataset.fundGoal);if(x)fundModal(x);}
  if(b.dataset.editDebt){const x=state.debts.find(y=>y.id===b.dataset.editDebt);if(x)debtModal(x);}
  if(b.dataset.deleteDebt)remove("debt",b.dataset.deleteDebt);
  if(b.dataset.payDebt){const x=state.debts.find(y=>y.id===b.dataset.payDebt);if(x)debtPaymentModal(x);}
});
$("quickAdd").onclick=$("addTransaction").onclick=$("bnAdd").onclick=()=>txModal();
$("quickTransfer").onclick=$("accountTransfer").onclick=()=>transferModal();
$("backupExport").onclick=exportBackup;
$("backupImportBtn").onclick=()=>$("backupFile").click();
$("backupFile").onchange=e=>{const f=e.target.files[0];if(f)restoreBackup(f);e.target.value="";};
$("addBudget").onclick=()=>budgetModal({month:$("budgetMonth")?.value||monthNow()});$("addRecurring").onclick=()=>recurringModal();if($("addBill"))$("addBill").onclick=()=>recurringModal({type:"Expense",autoPost:false,frequency:"Monthly"});$("addCategory").onclick=()=>categoryModal();$("addGoal").onclick=()=>goalModal();$("addDebt").onclick=()=>debtModal();
$("closeModal").onclick=$("cancelModal").onclick=closeModal;
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
$("dashMonth").value=monthNow();$("reportMonth").value=monthNow();const budgetMonthEl=$("budgetMonth");if(budgetMonthEl)budgetMonthEl.value=monthNow();
$("dashMonth").onchange=renderDashboard;
["mapMonth","mapType","mapAccount"].forEach(id=>{const el=$(id);if(el)el.addEventListener("input",renderMap);});
const billsMonthEl=$("billsMonth");if(billsMonthEl){billsMonthEl.value=monthNow();billsMonthEl.addEventListener("change",renderBills);}
if(budgetMonthEl)budgetMonthEl.addEventListener("change",()=>{renderBudgets();renderCategories();});
["reportMode","reportMonth","reportYear"].forEach(id=>$(id).addEventListener("change",renderReports));
["transactionSearch","typeFilter","accountFilter","categoryFilter","transactionMonth"].forEach(id=>["input","change"].forEach(ev=>$(id).addEventListener(ev,renderTransactions)));
$("clearFilters").onclick=()=>{["transactionSearch","typeFilter","accountFilter","categoryFilter","transactionMonth"].forEach(id=>$(id).value="");renderTransactions();};
$("exportCsv").onclick=exportCsv;$("exportPdf").onclick=exportPdf;
function applyTheme(){
  document.documentElement.dataset.theme=state.theme;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.content=state.theme==="dark"?"#090909":state.theme==="light"?"#f4f4f2":(prefersDark()?"#141218":"#FEF7FF");
}
function toggleTheme(){
  state.theme=THEMES[(THEMES.indexOf(state.theme)+1)%THEMES.length];
  localStorage.setItem(LS.theme,state.theme);
  applyTheme();
  renderAll();updateMoreSheet();
}
if(window.matchMedia)matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",()=>{if(state.theme==="material"){applyTheme();renderAll();}});
$("themeToggle").onclick=toggleTheme;
$("moreTheme").onclick=toggleTheme;
/* ---------- AI review: build a prompt from my data and copy it ---------- */
function buildAiPrompt(){
  const P=n=>money(n),t0=today(),cur=t0.slice(0,7);
  const perMonth={Daily:365/12,Weekly:52/12,Biweekly:26/12,Monthly:1,Yearly:1/12};
  const mult=f=>perMonth[f]??0;
  const recs=state.recurring.filter(isActiveRec);
  const incRecs=recs.filter(r=>r.type==="Income"&&r.frequency!=="Once"),billRecs=recs.filter(r=>r.type==="Expense"&&r.frequency!=="Once");
  const onceRecs=recs.filter(r=>r.frequency==="Once");
  const dueDay=r=>{const d=toYmd(r.nextDate);return d?Number(d.slice(8,10)):"";};
  // last 3 full months of transactions
  const months=[];for(let i=1;i<=3;i++){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);months.push(ymd(d).slice(0,7));}
  const inWin=state.transactions.filter(t=>months.includes(String(t.date).slice(0,7)));
  const activeMonths=new Set(inWin.map(t=>String(t.date).slice(0,7))).size||1;
  const isDebtPay=t=>/^debt payment\b/i.test(String(t.notes||"").trim())||/^debt payment\b/i.test(String(t.description||"").trim());
  const avgIncome=inWin.filter(t=>t.type==="Income").reduce((a,t)=>a+(Number(t.amount)||0),0)/activeMonths;
  let L=[];
  // income
  const recIncome=incRecs.reduce((a,r)=>a+(Number(r.amount)||0)*mult(r.frequency),0);
  L.push("## My monthly income");
  if(incRecs.length){
    incRecs.forEach(r=>L.push(`- ${r.description||r.category}: ${P(r.amount)} ${String(r.frequency).toLowerCase()} (next ${toYmd(r.nextDate)||"n/a"}, into ${r.account||"n/a"})`));
    L.push(`- Estimated monthly income from schedules: ${P(round2(recIncome))}`);
  }
  if(avgIncome>0)L.push(`- Average income actually recorded over the last ${activeMonths} month(s): ${P(round2(avgIncome))}`);
  if(!incRecs.length&&!(avgIncome>0))L.push("- (No income recorded in the app. Please ask me for my monthly take-home pay.)");
  // bills
  const billTotal=billRecs.reduce((a,r)=>a+(Number(r.amount)||0)*mult(r.frequency),0);
  L.push("","## Fixed monthly obligations (recurring bills)");
  if(billRecs.length){
    billRecs.forEach(r=>L.push(`- ${r.description||r.category} (${r.category}): ${P(r.amount)} ${String(r.frequency).toLowerCase()}, due around day ${dueDay(r)||"?"}, ${isAutoPost(r)?"auto-posted":"manual"}`));
    L.push(`- Total recurring bills per month: ${P(round2(billTotal))}`);
  }else L.push("- (No recurring bills recorded.)");
  if(onceRecs.length){L.push("- One-time scheduled items:");onceRecs.forEach(r=>L.push(`  - ${r.description||r.category}: ${P(r.amount)} on ${toYmd(r.nextDate)||"n/a"} (${r.type})`));}
  // debts
  const debts=state.debts.filter(d=>Number(d.balance)>0);
  const minTotal=debts.reduce((a,d)=>a+(Number(d.minimumPayment)||0),0),debtTotal=debts.reduce((a,d)=>a+(Number(d.balance)||0),0);
  L.push("","## Debts");
  if(debts.length){
    debts.forEach(d=>L.push(`- ${d.name} (${d.type||"Debt"}${d.lender?", "+d.lender:""}): balance ${P(d.balance)}${Number(d.originalBalance)>0?" of original "+P(d.originalBalance):""}, interest ${Number(d.interestRate)||0}% per year, minimum payment ${P(d.minimumPayment)}/month, due day ${Number(d.dueDay)||"?"}${d.notes?", note: "+d.notes:""}`));
    L.push(`- Total debt: ${P(round2(debtTotal))}; total minimum payments per month: ${P(round2(minTotal))}`);
  }else L.push("- No active debts recorded.");
  // credit cards (accounts)
  const cards=state.accounts.filter(isCard).map(a=>({a,o:accountBalance(a)})).filter(x=>x.o>0);
  if(cards.length){L.push("- Credit card outstanding (from accounts):");cards.forEach(x=>L.push(`  - ${x.a.name}: ${P(x.o)}${Number(x.a.dueDay)>0?", payment due day "+Number(x.a.dueDay):""}`));}
  // goals
  L.push("","## Savings goals");
  if(state.goals.length)state.goals.forEach(g=>{const tgt=Number(g.target)||0,sv=Number(g.saved)||0;L.push(`- ${g.name}: target ${P(tgt)}, saved ${P(sv)} (${tgt>0?Math.round(sv/tgt*100):0}%)${g.deadline?", deadline "+toYmd(g.deadline):""}${g.note?", note: "+g.note:""}`);});
  else L.push("- No goals recorded.");
  // account balances
  L.push("","## Current account balances");
  const liquid=state.accounts.filter(a=>!isCard(a));
  liquid.forEach(a=>L.push(`- ${a.name} (${a.kind||"Account"}): ${P(accountBalance(a))}`));
  if(liquid.length)L.push(`- Total liquid balance: ${P(round2(liquid.reduce((a,x)=>a+accountBalance(x),0)))}`);
  // variable spending
  const byCat={};
  inWin.filter(t=>t.type==="Expense"&&!t.recurringId&&!isDebtPay(t)).forEach(t=>{byCat[t.category||"Others"]=(byCat[t.category||"Others"]||0)+(Number(t.amount)||0);});
  const cats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]);
  L.push("","## Typical monthly spending (variable, last "+activeMonths+" month(s), excluding recurring bills and debt payments)");
  if(cats.length){cats.forEach(([c,v])=>L.push(`- ${c}: ${P(round2(v/activeMonths))}`));L.push(`- Total variable spending per month: ${P(round2(cats.reduce((a,x)=>a+x[1],0)/activeMonths))}`);}
  else L.push("- Not enough transaction history yet.");
  // budgets
  const latest={};state.budgets.filter(b=>b.month&&b.month<=cur).forEach(b=>{if(!latest[b.category]||b.month>latest[b.category].month)latest[b.category]=b;});
  const bl=Object.values(latest).filter(b=>Number(b.limit)>0);
  if(bl.length){L.push("","## My budget limits (per month)");bl.forEach(b=>L.push(`- ${b.category}: ${P(b.limit)}`));}
  const head=`You are a practical personal finance advisor. Analyze my finances using the data below and give me a clear, realistic plan. I live in the Philippines and all amounts are in PHP (₱). Today is ${t0}. The data comes from my own tracker, so tell me if something looks missing or inconsistent.\n\n`;
  const tail=`

## What I want from you
1. Compute my total monthly obligations (bills + minimum debt payments), what is left of my income, and my debt-to-income ratio.
2. Tell me whether my finances are healthy, tight, or at risk, and explain why in plain language.
3. Show me a month-by-month cash flow around my due dates and warn me about any periods where I might run short.
4. Recommend a debt payoff order (compare avalanche vs snowball for my numbers) and how much extra I should put toward debt each month.
5. Tell me how to split my leftover money between debt payoff, my emergency fund, and my other goals, and estimate when I would reach each goal and become debt-free.
6. Point out my biggest risks and the 3 most impactful changes I could make right now.
7. Give me a simple monthly budget I can follow (needs / debt / goals / spending).

Show your calculations in a table, state any assumptions you make, and ask me questions if any important information is missing. Do not give generic advice; base everything on my numbers.`;
  return head+L.join("\n")+tail;
}
async function copyAiPrompt(){
  closeMoreSheet();closeSidebar();
  let text;
  try{text=buildAiPrompt();}catch(e){console.error(e);toast("Could not build the prompt.");return;}
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}catch{}
  if(!ok){
    try{const ta=document.createElement("textarea");ta.value=text;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,text.length);ok=document.execCommand("copy");ta.remove();}catch{}
  }
  if(ok)toast("Prompt copied. Paste it into your AI chat.");
  else openModal("Copy this prompt",`<div class="field full"><label for="f_aiprompt">Select all and copy</label><textarea id="f_aiprompt" rows="14" readonly>${esc(text)}</textarea></div>`,async()=>{closeModal();});
}
["aiPromptSide","aiPromptMore"].forEach(id=>{const el=$(id);if(el)el.onclick=copyAiPrompt;});

applyTheme();
$("mobileMenu").onclick=()=>$("sidebar").classList.contains("open")?closeSidebar():openSidebar();
$("bnMore").onclick=()=>$("moreSheet").classList.contains("hidden")?openMoreSheet():closeMoreSheet();
$("closeMore").onclick=closeMoreSheet;
$("moreSheetBackdrop").onclick=closeMoreSheet;
$("moreSettings").onclick=()=>{closeMoreSheet();settingsModal();};
$("moreTransfer").onclick=()=>{closeMoreSheet();transferModal();};
$("scrim").onclick=closeSidebar;
$("settingsBtn").onclick=settingsModal;
$("syncChip").onclick=settingsModal;
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  if(!$("moreSheet").classList.contains("hidden"))closeMoreSheet();
  else if(!$("modalBackdrop").classList.contains("hidden"))closeModal();
});
initSwipe($("transactionCards"));

window.addEventListener("online",()=>{toast("Back online — syncing…");sync();});
window.addEventListener("offline",()=>{updateSyncUI();toast("You're offline. Changes are saved on this device.");});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&navigator.onLine&&(!state.lastSync||Date.now()-new Date(state.lastSync)>60000))sync({silent:true});});
setInterval(()=>{if(document.visibilityState==="visible"&&navigator.onLine)sync({silent:true});},5*60*1000);

/* ---------- start: show saved copy instantly, then refresh in the background ---------- */
normalizeDates();persistCache();renderAll();updateSyncUI();syncNav();updateMoreSheet();
if(launchAction){ if(cached&&state.categories.length) runLaunchAction(); else pendingLaunch=true; }
sync();
})();
