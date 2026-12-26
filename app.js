import { openDatabase, Repository } from "./db.js";
import { CATEGORIES, CATEGORY_META, uid, money, monthKey, totals, categoryTotals, validateTransaction } from "./finance.js";

const $ = selector => document.querySelector(selector);
const content = $("#page-content");
const currencyOptions = ["INR","USD","EUR","GBP","CAD","AUD"];
let repo, state = {transactions:[],budgets:[],goals:[],settings:{id:"main",currency:"INR",theme:"light"}};
let page = "overview", calendarDate = new Date(), toastTimer;

const today = () => new Date().toISOString().slice(0,10);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = n => money(n,state.settings.currency);
const sorted = rows => [...rows].sort((a,b)=>b.date.localeCompare(a.date) || (b.createdAt||0)-(a.createdAt||0));
const currentMonth = monthKey(today());
const monthName = (key=currentMonth) => new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined,{month:"long",year:"numeric"});
function notify(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
async function refresh(){[state.transactions,state.budgets,state.goals]=await Promise.all(["transactions","budgets","goals"].map(s=>repo.all(s)));state.settings=await repo.get("settings","main")||state.settings;document.body.classList.toggle("dark",state.settings.theme==="dark");render();}
function icon(category){return CATEGORY_META[category]?.[0]||"•";}
function txRow(t, actions=false){return `<div class="transaction-row"><div class="tx-icon">${icon(t.category)}</div><div class="tx-main"><div class="tx-title">${escapeHTML(t.description)}</div><div class="tx-meta">${escapeHTML(t.category)} · ${new Date(`${t.date}T12:00:00`).toLocaleDateString(undefined,{day:"numeric",month:"short"})}</div></div><div class="tx-amount ${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"}${fmt(t.amount)}</div>${actions?`<div class="actions"><button class="small-btn" data-edit-tx="${t.id}">Edit</button><button class="small-btn" data-delete-tx="${t.id}">Delete</button></div>`:""}</div>`;}
function empty(title,desc){return `<div class="empty"><strong>${title}</strong>${desc}</div>`;}
function stat(label,value,foot,mark){return `<article class="stat-card"><div class="stat-top">${label}<span class="stat-icon">${mark}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`;}
function renderOverview(){
 const t=totals(state.transactions), prevKey=monthKey(new Date(new Date().getFullYear(),new Date().getMonth()-1,1).toISOString()), prev=totals(state.transactions,prevKey);
 const change=prev.expenses?((t.expenses-prev.expenses)/prev.expenses*100):0;
 const cats=categoryTotals(state.transactions,currentMonth), max=Math.max(1,...cats.map(c=>c.amount));
 return `<div class="grid stats">${stat("Total income",fmt(t.income),"This month","↗")}${stat("Total expenses",fmt(t.expenses),"This month","↘")}${stat("Net cash flow",fmt(t.balance),t.balance>=0?"Income exceeds spending":"Spending exceeds income","⌁")}${stat("Expense change",`${change>0?"+":""}${change.toFixed(1)}%`,prev.expenses?"Compared with last month":"No previous-month data","%")}</div>
 <div class="grid two-col"><section class="panel"><div class="panel-head"><div><h3>Cash flow</h3><div class="panel-sub">${monthName()} · daily spending and income</div></div><span class="pill">This month</span></div><div class="chart-wrap"><canvas id="cashflow-chart" aria-label="Cash flow chart"></canvas></div><div class="legend"><span><i style="background:#70a982"></i>Income</span><span><i style="background:#d58b7d"></i>Expenses</span></div></section>
 <section class="panel"><div class="panel-head"><div><h3>Spending by category</h3><div class="panel-sub">Where your money goes</div></div><button class="text-btn" data-go="insights">Details →</button></div>${cats.length?cats.slice(0,5).map(c=>`<div class="category-row"><div class="cat-icon">${icon(c.category)}</div><div class="cat-info"><div class="cat-name">${escapeHTML(c.category)}</div><div class="cat-track"><span style="width:${c.amount/max*100}%"></span></div></div><div class="cat-amount">${fmt(c.amount)}</div></div>`).join(""):empty("No spending yet","Add a transaction to see your category breakdown.")}</section></div>
 <section class="panel"><div class="panel-head"><div><h3>Recent transactions</h3><div class="panel-sub">Your latest activity</div></div><button class="text-btn" data-go="transactions">View all →</button></div><div class="transaction-list">${sorted(state.transactions).slice(0,5).map(t=>txRow(t)).join("")||empty("Nothing here yet","Your transactions will appear here.")}</div></section>`;
}
function renderTransactions(){
 return `<section class="panel"><div class="panel-head"><div><h3>All transactions</h3><div class="panel-sub">${state.transactions.length} records stored on this device</div></div><button class="primary-btn" id="quick-add-inline">＋ Add transaction</button></div><div class="toolbar"><input id="tx-search" placeholder="Search transactions…" aria-label="Search transactions"><select id="tx-filter"><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select><select id="tx-category-filter"><option value="all">All categories</option>${CATEGORIES.map(c=>`<option>${escapeHTML(c)}</option>`).join("")}</select></div><div id="transaction-results" class="transaction-list">${transactionRows(state.transactions)}</div></section>`;
}
function transactionRows(rows){return rows.length?sorted(rows).map(t=>txRow(t,true)).join(""):empty("No matching transactions","Try changing your filters or add a transaction.");}
function renderBudgets(){
 const cards=state.budgets.map(b=>{const spent=sum(state.transactions.filter(t=>t.type==="expense"&&t.category===b.category&&monthKey(t.date)===currentMonth));const pct=spent/b.limit*100;return `<div class="budget-card"><div class="budget-line"><div class="budget-title">${icon(b.category)} ${escapeHTML(b.category)}</div><span class="pill ${pct>=100?"muted-pill":""}">${pct.toFixed(0)}%</span></div><div class="budget-meta">${fmt(spent)} spent of ${fmt(b.limit)}</div><div class="progress-track"><span style="width:${Math.min(100,pct)}%;background:${pct>=100?"#c65b54":"#70a982"}"></span></div><div class="budget-line budget-meta"><span>${fmt(Math.max(0,b.limit-spent))} remaining</span><span>${pct>=100?"Limit reached": "Monthly budget"}</span></div><div class="budget-actions"><button class="small-btn" data-edit-budget="${b.id}">Edit limit</button><button class="small-btn" data-delete-budget="${b.id}">Remove</button></div></div>`;}).join("");
 return `<section class="panel"><div class="panel-head"><div><h3>Monthly budgets</h3><div class="panel-sub">Set category limits and keep spending intentional.</div></div><button class="primary-btn" id="add-budget">＋ Set budget</button></div><div class="grid budget-grid">${cards||empty("No budgets set","Create your first category budget to track your limits.")}</div></section>`;
}
function renderGoals(){
 const cards=state.goals.map(g=>{const pct=Math.min(100,g.saved/g.target*100);return `<div class="goal-card"><div class="goal-line"><strong>${escapeHTML(g.name)}</strong><span class="pill">${pct.toFixed(0)}%</span></div><div class="budget-meta">${fmt(g.saved)} saved of ${fmt(g.target)}</div><div class="progress-track"><span style="width:${pct}%"></span></div><div class="budget-line budget-meta"><span>${fmt(Math.max(0,g.target-g.saved))} to go</span><span>${g.date?`Target ${escapeHTML(g.date)}`:"No target date"}</span></div><div class="budget-actions"><button class="small-btn" data-contribute="${g.id}">＋ Add savings</button><button class="small-btn" data-edit-goal="${g.id}">Edit</button><button class="small-btn" data-delete-goal="${g.id}">Delete</button></div></div>`;}).join("");
 return `<section class="panel"><div class="panel-head"><div><h3>Your savings goals</h3><div class="panel-sub">Turn future plans into visible progress.</div></div><button class="primary-btn" id="add-goal">＋ New goal</button></div><div class="grid goal-grid">${cards||empty("Start with a goal","Create a savings goal and track your progress.")}</div></section>`;
}
function renderCalendar(){
 const year=calendarDate.getFullYear(),month=calendarDate.getMonth(),first=new Date(year,month,1),days=new Date(year,month+1,0).getDate(),offset=(first.getDay()+6)%7;
 let cells=Array.from({length:offset},()=>'<div></div>').join("");
 for(let d=1;d<=days;d++){const date=`${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`,rows=state.transactions.filter(t=>t.date===date),expense=sum(rows.filter(t=>t.type==="expense"));cells+=`<div class="calendar-cell ${date===today()?"today":""}"><strong>${d}</strong>${rows.length?`<small>${rows.length} txn · ${fmt(expense)}</small>`:""}</div>`;}
 return `<section class="panel"><div class="calendar-head"><button class="secondary-btn" id="cal-prev">←</button><h3>${calendarDate.toLocaleDateString(undefined,{month:"long",year:"numeric"})}</h3><button class="secondary-btn" id="cal-next">→</button></div><div class="calendar-grid">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>`<div class="calendar-day">${d}</div>`).join("")}${cells}</div></section>`;
}
function renderInsights(){
 const cats=categoryTotals(state.transactions),total=sum(cats.map(c=>({amount:c.amount}))),largest=cats[0],t=totals(state.transactions);
 const recurring=state.transactions.filter(x=>x.recurring).length;
 return `<div class="grid insight-grid"><div class="insight-card"><div class="eyebrow">TOTAL SPENDING · THIS MONTH</div><strong>${fmt(t.expenses)}</strong><p>Recorded expenses for ${monthName()}.</p></div><div class="insight-card"><div class="eyebrow">TOP SPENDING CATEGORY</div><strong>${largest?escapeHTML(largest.category):"—"}</strong><p>${largest?`${fmt(largest.amount)} across all recorded transactions.`:"Add expenses to discover your top category."}</p></div><div class="insight-card"><div class="eyebrow">SAVINGS RATE</div><strong>${t.income>0?Math.max(0,(t.income-t.expenses)/t.income*100).toFixed(1)+"%":"—"}</strong><p>Calculated as income minus expenses divided by income. This is an estimate based on entered data.</p></div><div class="insight-card"><div class="eyebrow">BUDGET COVERAGE</div><strong>${state.budgets.length} categories</strong><p>Budget limits are compared against expenses in the current month.</p></div></div>
 <section class="panel"><div class="panel-head"><div><h3>Category breakdown</h3><div class="panel-sub">All-time recorded expenses</div></div></div>${cats.length?cats.map(c=>`<div class="category-row"><div class="cat-icon">${icon(c.category)}</div><div class="cat-info"><div class="cat-name">${escapeHTML(c.category)}</div><div class="cat-track"><span style="width:${total?c.amount/total*100:0}%"></span></div></div><div class="cat-amount">${fmt(c.amount)}</div></div>`).join(""):empty("No insights yet","Add transactions to generate spending insights.")}</section>`;
}
function renderSettings(){
 return `<div class="grid settings-grid"><section class="panel"><h3>Preferences</h3><div class="setting-row"><div><strong>Currency</strong><p>Used to format amounts across the app.</p></div><select id="currency-select">${currencyOptions.map(c=>`<option ${state.settings.currency===c?"selected":""}>${c}</option>`).join("")}</select></div><div class="setting-row"><div><strong>Appearance</strong><p>Choose a comfortable interface theme.</p></div><select id="theme-select"><option value="light" ${state.settings.theme==="light"?"selected":""}>Light</option><option value="dark" ${state.settings.theme==="dark"?"selected":""}>Dark</option></select></div></section>
 <section class="panel"><h3>Data & privacy</h3><div class="setting-row"><div><strong>Export backup</strong><p>Download transactions, budgets and goals as JSON.</p></div><button class="secondary-btn" id="export-data">Export JSON</button></div><div class="setting-row"><div><strong>Restore backup</strong><p>Replace local data from a Pocketwise JSON backup.</p></div><button class="secondary-btn" id="import-data">Import JSON</button><input id="import-file" type="file" accept="application/json,.json" hidden></div><div class="setting-row"><div><strong>Delete all data</strong><p>Permanently clear this browser's Pocketwise data.</p></div><button class="small-btn" id="clear-data">Clear data</button></div></section></div>
 <section class="panel"><h3>Privacy promise</h3><p class="panel-sub" style="line-height:1.8">Pocketwise stores financial records in IndexedDB on this browser. It does not create an account, send transactions to a server, or include analytics. Browser data can be cleared by the user or browser settings. Export backups regularly, especially before changing devices or clearing site data.</p><span class="pill">Local-first · No backend · Offline capable</span></section>
 <section class="panel"><h3>About this project</h3><p class="panel-sub" style="line-height:1.8">Pocketwise is an open-source portfolio project demonstrating modular frontend architecture, local persistence, offline support, validation, data portability and privacy-conscious product design.</p><p class="panel-sub">Version 1.0.0 · Built for GitHub Pages</p></section>`;
}
const pageInfo={overview:["YOUR FINANCES AT A GLANCE","Overview"],transactions:["YOUR MONEY, ORGANIZED","Transactions"],budgets:["SPEND WITH INTENTION","Budgets"],goals:["PLAN FOR WHAT MATTERS","Savings goals"],calendar:["YOUR FINANCIAL TIMELINE","Calendar"],insights:["UNDERSTAND YOUR HABITS","Insights"],settings:["YOUR DATA, YOUR CONTROL","Settings & backup"]};
function render(){
 const [eyebrow,title]=pageInfo[page];$("#page-eyebrow").textContent=eyebrow;$("#page-title").textContent=title;
 const views={overview:renderOverview,transactions:renderTransactions,budgets:renderBudgets,goals:renderGoals,calendar:renderCalendar,insights:renderInsights,settings:renderSettings};
 content.innerHTML=views[page]();
 document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 if(page==="overview")drawChart();
}
function drawChart(){
 const canvas=$("#cashflow-chart");if(!canvas)return;
 const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;canvas.width=rect.width*dpr;canvas.height=rect.height*dpr;
 const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);const w=rect.width,h=rect.height,pad={l:8,r:8,t:12,b:23},innerW=w-pad.l-pad.r,innerH=h-pad.t-pad.b;
 const n=new Date().getDate(),inc=Array(n).fill(0),exp=Array(n).fill(0);
 state.transactions.filter(t=>monthKey(t.date)===currentMonth).forEach(t=>{const day=Number(t.date.slice(8,10))-1;if(day>=0&&day<n)(t.type==="income"?inc:exp)[day]+=Number(t.amount);});
 const max=Math.max(100,...inc,...exp)*1.15;ctx.font="10px DM Sans";ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--muted");ctx.strokeStyle=getComputedStyle(document.body).getPropertyValue("--line");
 for(let i=0;i<4;i++){const y=pad.t+innerH*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();}
 const bw=Math.max(2,Math.min(8,innerW/n*.28)),step=innerW/n;
 for(let i=0;i<n;i++){const x=pad.l+i*step+step*.2;const ih=inc[i]/max*innerH,eh=exp[i]/max*innerH;ctx.fillStyle="#70a982";ctx.fillRect(x,pad.t+innerH-ih,bw,ih);ctx.fillStyle="#d58b7d";ctx.fillRect(x+bw+2,pad.t+innerH-eh,bw,eh);}
 [1,Math.ceil(n/2),n].forEach(d=>{const x=pad.l+(d-.5)*step;ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--muted");ctx.fillText(String(d),x-4,h-5);});
}
function openTransaction(t=null){
 $("#transaction-form").reset();$("#transaction-id").value=t?.id||"";$("#transaction-dialog-title").textContent=t?"Edit transaction":"Add transaction";
 $("#tx-description").value=t?.description||"";$("#tx-amount").value=t?.amount??"";$("#tx-date").value=t?.date||today();$("#tx-note").value=t?.note||"";$("#tx-method").value=t?.method||"Card";
 $("#tx-category").innerHTML=CATEGORIES.map(c=>`<option ${c===(t?.category||"Food & dining")?"selected":""}>${escapeHTML(c)}</option>`).join("");
 document.querySelector(`input[name="type"][value="${t?.type||"expense"}"]`).checked=true;$("#transaction-dialog").showModal();
}
function openGoal(g=null){$("#goal-form").reset();$("#goal-id").value=g?.id||"";$("#goal-dialog-title").textContent=g?"Edit savings goal":"New savings goal";$("#goal-name").value=g?.name||"";$("#goal-target").value=g?.target??"";$("#goal-saved").value=g?.saved??0;$("#goal-date").value=g?.date||"";$("#goal-dialog").showModal();}
function drawTransactionResults(){const q=$("#tx-search")?.value.toLowerCase()||"",type=$("#tx-filter")?.value||"all",cat=$("#tx-category-filter")?.value||"all";const rows=state.transactions.filter(t=>(type==="all"||t.type===type)&&(cat==="all"||t.category===cat)&&`${t.description} ${t.category} ${t.note||""}`.toLowerCase().includes(q));$("#transaction-results").innerHTML=transactionRows(rows);}
function downloadJSON(data,name){const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
async function exportBackup(){downloadJSON({app:"Pocketwise",version:1,exportedAt:new Date().toISOString(),transactions:state.transactions,budgets:state.budgets,goals:state.goals,settings:state.settings},"pocketwise-backup.json");notify("Backup exported.");}
async function importBackup(file){const data=JSON.parse(await file.text());if(data.app!=="Pocketwise"||!Array.isArray(data.transactions)||!Array.isArray(data.budgets)||!Array.isArray(data.goals))throw new Error("This does not look like a valid Pocketwise backup.");if(!confirm("Importing replaces the current Pocketwise data in this browser. Continue?"))return;await repo.replaceAll("transactions",data.transactions.map(validateTransaction));await repo.replaceAll("budgets",data.budgets);await repo.replaceAll("goals",data.goals);await repo.put("settings",{id:"main",currency:currencyOptions.includes(data.settings?.currency)?data.settings.currency:"INR",theme:data.settings?.theme==="dark"?"dark":"light"});await refresh();notify("Backup restored.");}
async function addBudget(existing=null){const category=prompt("Category for this monthly budget:",existing?.category||CATEGORIES[0]);if(!category)return;if(!CATEGORIES.includes(category))return notify("Choose a category from the app's category list.");const raw=prompt("Monthly limit amount:",existing?.limit||"");if(raw===null)return;const limit=Number(raw);if(!Number.isFinite(limit)||limit<=0)return notify("Enter a valid limit greater than zero.");await repo.put("budgets",{id:existing?.id||uid(),category,limit});await refresh();notify("Budget saved.");}
content.addEventListener("click",async e=>{
 const go=e.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}
 const edit=e.target.closest("[data-edit-tx]");if(edit){openTransaction(state.transactions.find(t=>t.id===edit.dataset.editTx));return;}
 const del=e.target.closest("[data-delete-tx]");if(del&&confirm("Delete this transaction?")){await repo.delete("transactions",del.dataset.deleteTx);await refresh();notify("Transaction deleted.");return;}
 const eb=e.target.closest("[data-edit-budget]");if(eb){await addBudget(state.budgets.find(b=>b.id===eb.dataset.editBudget));return;}
 const db=e.target.closest("[data-delete-budget]");if(db&&confirm("Remove this budget?")){await repo.delete("budgets",db.dataset.deleteBudget);await refresh();return;}
 const eg=e.target.closest("[data-edit-goal]");if(eg){openGoal(state.goals.find(g=>g.id===eg.dataset.editGoal));return;}
 const dg=e.target.closest("[data-delete-goal]");if(dg&&confirm("Delete this goal?")){await repo.delete("goals",dg.dataset.deleteGoal);await refresh();return;}
 const contribute=e.target.closest("[data-contribute]");if(contribute){const g=state.goals.find(x=>x.id===contribute.dataset.contribute),amount=Number(prompt(`How much are you adding to ${g.name}?`));if(Number.isFinite(amount)&&amount>0){await repo.put("goals",{...g,saved:g.saved+amount});await refresh();notify("Savings progress updated.");}return;}
 if(e.target.closest("#quick-add-inline"))openTransaction();
 if(e.target.closest("#add-budget"))await addBudget();
 if(e.target.closest("#add-goal"))openGoal();
 if(e.target.closest("#cal-prev")){calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()-1,1);render();}
 if(e.target.closest("#cal-next")){calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()+1,1);render();}
 if(e.target.closest("#export-data"))await exportBackup();
 if(e.target.closest("#import-data"))$("#import-file").click();
 if(e.target.closest("#clear-data")&&confirm("This permanently deletes all Pocketwise data in this browser. Export a backup first if you may need it. Continue?")){for(const s of ["transactions","budgets","goals"])await repo.replaceAll(s,[]);await refresh();notify("Local data cleared.");}
});
content.addEventListener("input",e=>{if(["tx-search"].includes(e.target.id))drawTransactionResults();});
content.addEventListener("change",e=>{if(["tx-filter","tx-category-filter"].includes(e.target.id))drawTransactionResults();if(e.target.id==="currency-select")saveSettings({currency:e.target.value});if(e.target.id==="theme-select")saveSettings({theme:e.target.value});});
async function saveSettings(patch){state.settings={...state.settings,...patch,id:"main"};await repo.put("settings",state.settings);await refresh();}
function navigate(next){page=next;render();}
document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$("#quick-add").addEventListener("click",()=>openTransaction());
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.close).close()));
$("#transaction-form").addEventListener("submit",async e=>{e.preventDefault();try{const id=$("#transaction-id").value;const tx=validateTransaction({id:id||uid(),type:document.querySelector('input[name="type"]:checked').value,description:$("#tx-description").value,amount:$("#tx-amount").value,date:$("#tx-date").value,category:$("#tx-category").value,method:$("#tx-method").value,note:$("#tx-note").value,createdAt:Date.now()});await repo.put("transactions",tx);$("#transaction-dialog").close();await refresh();notify(id?"Transaction updated.":"Transaction saved.");}catch(err){notify(err.message);}});
$("#goal-form").addEventListener("submit",async e=>{e.preventDefault();const target=Number($("#goal-target").value),saved=Number($("#goal-saved").value);if(target<=0||saved<0||!Number.isFinite(target)||!Number.isFinite(saved))return notify("Enter valid goal amounts.");const id=$("#goal-id").value;await repo.put("goals",{id:id||uid(),name:$("#goal-name").value.trim(),target,saved,date:$("#goal-date").value});$("#goal-dialog").close();await refresh();notify("Savings goal saved.");});
$("#import-file").addEventListener("change",async e=>{try{if(e.target.files[0])await importBackup(e.target.files[0]);}catch(err){notify(err.message||"Could not import backup.");}finally{e.target.value="";}});
$("#theme-toggle").addEventListener("click",()=>saveSettings({theme:state.settings.theme==="dark"?"light":"dark"}));
window.addEventListener("resize",()=>{if(page==="overview")drawChart();});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>notify("Offline cache could not be enabled.")));
try{repo=new Repository(await openDatabase());await refresh();}catch(error){content.innerHTML=`<section class="panel">${empty("Local database unavailable",escapeHTML(error.message))}</section>`;}
