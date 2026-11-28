(() => {
  "use strict";
  const STORAGE_KEY = "dukaandost_transactions_v1";
  const $ = (id) => document.getElementById(id);
  const rupees = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);
  const todayKey = () => new Date().toLocaleDateString("en-CA");
  const todayPretty = () => new Intl.DateTimeFormat("en-IN", { weekday:"long", day:"numeric", month:"short", year:"numeric" }).format(new Date());
  const typeLabels = { sale:"Sale received", expense:"Shop expense", udhaar:"Udhaar given", payment:"Udhaar payment" };
  const typeIcons = { sale:"↗", expense:"↙", udhaar:"◎", payment:"₹" };
  let transactions = load();
  let pendingEntry = null;
  let recognition = null;
  let currentView = "overview";

  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }
  function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
  function toast(message) {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
  }
  function openModal(id) { $(id).classList.add("open"); $(id).setAttribute("aria-hidden","false"); }
  function closeModal(id) { $(id).classList.remove("open"); $(id).setAttribute("aria-hidden","true"); }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
  function normalise(text) {
    return String(text).toLowerCase().replace(/[₹,]/g," ").replace(/\b(rupees|rupee|rs|रुपये|रुपया|रु)\b/g," ").replace(/\s+/g," ").trim();
  }
  function parseAmount(text) {
    const t = normalise(text);
    const match = t.match(/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/);
    if (match) return Number(match[1]);
    const words = { ek:1, एक:1, do:2, दो:2, teen:3, तीन:3, char:4, चार:4, paanch:5, पांच:5, पाच:5, das:10, दस:10, bees:20, बीस:20, pachas:50, पचास:50, sau:100, सौ:100, hazaar:1000, हजार:1000 };
    const tokens = t.split(" ");
    let total = 0, current = 0;
    tokens.forEach(w => { if (words[w] != null) { const n=words[w]; if(n>=100){current=Math.max(1,current)*n;total+=current;current=0;}else current+=n; } });
    return total + current;
  }
  function parseCommand(raw) {
    const text = String(raw || "").trim();
    if (!text) return { error:"Please say or type a command first." };
    const t = normalise(text);
    const amount = parseAmount(text);
    if (!amount || amount <= 0 || !Number.isFinite(amount)) return { error:"I couldn't find the amount. Try: “Aaj 500 rupaye ki sales hui”." };
    let kind;
    if (/(udhaar|credit| उधार|khata|खाता)/i.test(text) && /(wapas|jama|paid|payment|bhar|मिला|वापस|जमा)/i.test(text)) kind = "payment";
    else if (/(udhaar|credit| उधार|khata|खाते|खाता|diya|दिया)/i.test(text)) kind = "udhaar";
    else if (/(expense|kharcha| खर्च|bill|bijli|kiraya|rent|खर्च|बिल)/i.test(text)) kind = "expense";
    else if (/(sale|sales|bikri|becha|बेचा|बिक्री|कमai|कमाई|h हुई|hui|हुई)/i.test(text)) kind = "sale";
    else return { error:"I understood the amount, but not the entry type. Mention sale, expense or udhaar." };

    const nameMatch = text.match(/(?:customer\s+)?([A-Za-z][A-Za-z'-]{1,24}|[\u0900-\u097F]{2,20})\s+(?:ko|के|की|ka|का|ne|ने)/i);
    let customer = nameMatch ? nameMatch[1] : "";
    if ((kind === "udhaar" || kind === "payment") && !customer) {
      const words = text.split(/\s+/);
      const excluded = new Set(["aaj","kal","udhaar","diya","di","jama","wapas","payment","credit","rupaye","rupees","ko","ka","ke","ki","hai","है","आज","उधार","दिया","को","रुपये"]);
      customer = words.find(w => /^[A-Za-z\u0900-\u097F]{2,20}$/.test(w) && !excluded.has(w.toLowerCase())) || "";
    }
    const description = kind === "sale" ? "Daily sale" : kind === "expense" ? (/(bijli|electricity)/i.test(text) ? "Electricity bill" : /(rent|kiraya)/i.test(text) ? "Shop rent" : "Shop expense") : kind === "udhaar" ? "Customer credit" : "Customer payment";
    if ((kind === "udhaar" || kind === "payment") && !customer) return { error:"Please include the customer's name, for example: “Ramesh ko 300 rupaye udhaar diya”." };
    return { kind, amount, customer: customer ? customer.replace(/[.,!?]$/,"") : "", note: description, raw:text };
  }
  function requestConfirmation(entry) {
    pendingEntry = { ...entry, id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), createdAt:new Date().toISOString(), date:todayKey() };
    const labels = { sale:"Record this sale?", expense:"Record this expense?", udhaar:"Add this customer udhaar?", payment:"Record this udhaar payment?" };
    $("confirmTitle").textContent = labels[entry.kind] || "Confirm entry";
    $("confirmDescription").textContent = entry.raw ? `I understood: “${entry.raw}”` : "Please check the details before saving.";
    $("confirmBadge").textContent = typeIcons[entry.kind];
    const details = [
      ["Entry type", typeLabels[entry.kind]],
      ...(entry.customer ? [["Customer", entry.customer]] : []),
      ["Description", entry.note || typeLabels[entry.kind]]
    ];
    $("parsedSummary").innerHTML = details.map(([k,v]) => `<div class="summary-line"><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`).join("") + `<div class="summary-line total"><span>Amount</span><b>${rupees(entry.amount)}</b></div>`;
    closeModal("commandModal"); closeModal("entryModal"); openModal("confirmModal");
  }
  function savePending() {
    if (!pendingEntry) return;
    if (!Number.isFinite(Number(pendingEntry.amount)) || Number(pendingEntry.amount) <= 0) return toast("Please enter a valid amount.");
    transactions.unshift(pendingEntry); persist(); pendingEntry = null; closeModal("confirmModal"); render();
    toast("Entry saved. Your hisaab is updated!");
  }
  function totalsForToday() {
    const rows = transactions.filter(t => t.date === todayKey());
    const sum = kind => rows.filter(t=>t.kind===kind).reduce((a,t)=>a+Number(t.amount),0);
    return { sales:sum("sale"), expenses:sum("expense"), udhaarGiven:sum("udhaar"), payments:sum("payment") };
  }
  function customerBalances() {
    const map = new Map();
    transactions.forEach(t => {
      if (!t.customer) return;
      const key=t.customer.toLowerCase();
      const item=map.get(key)||{name:t.customer,balance:0};
      if(t.kind==="udhaar") item.balance+=Number(t.amount);
      if(t.kind==="payment") item.balance-=Number(t.amount);
      map.set(key,item);
    });
    return [...map.values()].filter(x=>x.balance>0.005);
  }
  function render() {
    const t=totalsForToday(), pending=customerBalances();
    $("totalSales").textContent=rupees(t.sales);
    $("totalExpenses").textContent=rupees(t.expenses);
    $("netCash").textContent=rupees(t.sales-t.expenses);
    $("pendingUdhaar").textContent=rupees(pending.reduce((a,c)=>a+c.balance,0));
    $("customerCount").textContent=`${pending.length} customer${pending.length===1?"":"s"}`;
    $("salesNavCount").textContent=transactions.filter(x=>x.kind==="sale").length;
    $("cashProgress").style.width=(t.sales+t.expenses ? Math.max(0,Math.min(100,((t.sales-t.expenses)/(t.sales+t.expenses))*100)) : 0)+"%";
    $("todayLabel").textContent=todayPretty();
    renderTransactions();
    if(currentView==="udhaar") renderUdhaar();
  }
  function renderTransactions(list=transactions.slice(0,5)) {
    const host=$("recentTransactions");
    if(!list.length){host.innerHTML='<div class="empty-state"><span>▤</span><b>No transactions yet</b><p>Your recorded sales and expenses will appear here.</p></div>';return;}
    host.innerHTML=list.map(t=>{
      const sign=["sale","payment"].includes(t.kind)?"+":"−";
      const positive=["sale","payment"].includes(t.kind);
      const date=new Date(t.createdAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"});
      return `<div class="transaction-row"><div class="transaction-icon ${t.kind}">${typeIcons[t.kind]}</div><div class="transaction-info"><b>${escapeHtml(t.customer ? `${t.customer} · ${typeLabels[t.kind]}` : (t.note||typeLabels[t.kind]))}</b><small>${escapeHtml(typeLabels[t.kind])} · ${date}</small></div><div class="transaction-amount ${positive?"positive":"negative"}">${sign}${rupees(t.amount)}</div></div>`;
    }).join("");
  }
  function renderUdhaar() {
    const host=$("recentTransactions"), balances=customerBalances();
    if(!balances.length){host.innerHTML='<div class="empty-state"><span>◎</span><b>No pending udhaar</b><p>Customer balances will appear here when you record credit.</p></div>';return;}
    host.innerHTML=balances.map(c=>`<div class="transaction-row"><div class="transaction-icon udhaar">${escapeHtml(c.name.slice(0,1).toUpperCase())}</div><div class="transaction-info"><b>${escapeHtml(c.name)}</b><small>Outstanding customer balance</small></div><div class="transaction-amount negative">${rupees(c.balance)}</div></div>`).join("");
  }
  function switchView(view) {
    currentView=view;
    document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    const names={overview:"Overview",sales:"Sales",expenses:"Expenses",udhaar:"Udhaar book"};
    $("breadcrumbCurrent").textContent=names[view]||"Overview";
    $("pageTitle").innerHTML=view==="overview"?'Good morning, shopkeeper <span>✦</span>':names[view];
    $("pageSubtitle").textContent=view==="overview"?"Here's what's happening at Krishna General Store today.":view==="udhaar"?"Keep track of customer credit and outstanding balances.":`Your ${view} activity, all in one place.`;
    if(view==="sales") renderTransactions(transactions.filter(t=>t.kind==="sale"));
    else if(view==="expenses") renderTransactions(transactions.filter(t=>t.kind==="expense"));
    else if(view==="udhaar") renderUdhaar();
    else renderTransactions();
    $("sidebar").classList.remove("open");
  }
  function startCommand(text="") { $("commandInput").value=text; openModal("commandModal"); setTimeout(()=>$("commandInput").focus(),100); }
  function beginVoice() {
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){toast("Voice input isn't supported here. Please use Type a command.");startCommand();return;}
    if(recognition){try{recognition.stop();}catch{}}
    recognition=new SpeechRecognition(); recognition.lang="hi-IN"; recognition.interimResults=false; recognition.maxAlternatives=1;
    $("micStatus").textContent="Listening…";$("micBtn").classList.add("listening");
    recognition.onresult=(event)=>{const spoken=event.results[0][0].transcript; $("micStatus").textContent=`Heard: ${spoken}`;const result=parseCommand(spoken);if(result.error){toast(result.error);startCommand(spoken);}else requestConfirmation(result);};
    recognition.onerror=(event)=>{ $("micStatus").textContent="Tap to speak";toast(event.error==="not-allowed"?"Microphone permission was blocked. You can type instead.":"Couldn't hear that clearly. Please try again or type.");};
    recognition.onend=()=>{$("micBtn").classList.remove("listening");if($("micStatus").textContent==="Listening…")$("micStatus").textContent="Tap to speak";};
    try{recognition.start();}catch{$("micStatus").textContent="Tap to speak";$("micBtn").classList.remove("listening");toast("Voice input could not start. Try typing instead.");}
  }
  function openEntry(kind="sale") {
    $("entryKind").value=kind;$("entryAmount").value="";$("entryNote").value="";$("entryCustomer").value="";
    $("customerField").classList.toggle("hidden",!["udhaar","payment"].includes(kind));
    $("entryTitle").textContent=kind==="sale"?"Record a sale":kind==="expense"?"Add an expense":kind==="udhaar"?"Add customer udhaar":"Record udhaar payment";
    openModal("entryModal");
  }
  function exportCsv() {
    if(!transactions.length){toast("No transactions to export yet.");return;}
    const rows=[["Date","Time","Type","Amount (INR)","Customer","Description"],...transactions.map(t=>[t.date,new Date(t.createdAt).toLocaleTimeString("en-IN"),typeLabels[t.kind],t.amount,t.customer||"",t.note||""])];
    const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
    const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8;"}));
    const a=document.createElement("a");a.href=url;a.download="dukaandost-transactions.csv";a.click();URL.revokeObjectURL(url);toast("Your transaction CSV is ready.");
  }

  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
  document.querySelectorAll(".modal-backdrop").forEach(back=>back.addEventListener("click",e=>{if(e.target===back)closeModal(back.id);}));
  document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
  document.querySelectorAll(".example-command,.suggestion-row button").forEach(b=>b.addEventListener("click",()=>startCommand(b.dataset.command)));
  document.querySelectorAll(".quick-action").forEach(b=>b.addEventListener("click",()=>openEntry(b.dataset.kind)));
  $("micBtn").addEventListener("click",beginVoice);$("tryVoiceSide").addEventListener("click",beginVoice);
  $("typeCommandBtn").addEventListener("click",()=>startCommand());
  $("commandForm").addEventListener("submit",e=>{e.preventDefault();const result=parseCommand($("commandInput").value);if(result.error){toast(result.error);return;}requestConfirmation(result);});
  $("saveConfirm").addEventListener("click",savePending);
  $("cancelConfirm").addEventListener("click",()=>{pendingEntry=null;closeModal("confirmModal");toast("No changes made.");});
  $("entryKind").addEventListener("change",()=> $("customerField").classList.toggle("hidden",!["udhaar","payment"].includes($("entryKind").value)));
  $("entryForm").addEventListener("submit",e=>{e.preventDefault();const kind=$("entryKind").value,amount=Number($("entryAmount").value),customer=$("entryCustomer").value.trim();if(!amount||amount<=0)return toast("Enter an amount greater than zero.");if(["udhaar","payment"].includes(kind)&&!customer)return toast("Please enter the customer's name.");requestConfirmation({kind,amount,customer,note:$("entryNote").value.trim()||typeLabels[kind],raw:"Manual entry"});});
  $("quickAddBtn").addEventListener("click",()=>openEntry("sale"));
  $("viewAllBtn").addEventListener("click",()=>switchView("sales"));
  $("exportBtn").addEventListener("click",exportCsv);
  $("settingsBtn").addEventListener("click",()=>openModal("settingsModal"));
  $("resetDemoBtn").addEventListener("click",()=>{if(confirm("Delete all DukaanDost demo transactions from this browser?")){transactions=[];persist();render();closeModal("settingsModal");switchView("overview");toast("Demo data has been reset.");}});
  $("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal-backdrop.open").forEach(m=>closeModal(m.id));});
  $("todayLabel").textContent=todayPretty();render();
})();