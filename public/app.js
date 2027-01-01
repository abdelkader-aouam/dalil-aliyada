"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0,10);
const addDays = (d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const money = n => (Number(n)||0).toLocaleString("fr-FR") + " درهم";
const SPECIALTIES = {generale:"طب عام",dentaire:"طب الأسنان",pediatrie:"طب الأطفال",gyneco:"النساء والتوليد",ophtalmo:"طب العيون",dermato:"الجلد",cardio:"القلب",ortho:"العظام",autre:"تخصص آخر"};
const TYPES = {dentaire:["Consultation","Détartrage","Soin / Carie","Extraction","Prothèse","Orthodontie","Implant"],
 default:["Consultation","Contrôle","Suivi","Urgence","Bilan","Vaccination","Petite chirurgie"]};
const STATUS = {scheduled:"مجدول",arrived:"وصل — كيتسنى",in_chair:"في الكرسي",done:"سالا",no_show:"ما جاش",cancelled:"ملغي",pending_online:"حجز أونلاين — كينتظر التأكيد"};

const ICON_PATHS={
home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/><path d="M10 19v-5h4v5"/>',
calendar:'<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M8 17.5h6"/>',
folder:'<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="2.2"/><path d="M8.8 17c.7-1.2 1.8-1.8 3.2-1.8s2.5.6 3.2 1.8"/>',
chat:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-5 4z"/><path d="M8 8.5h8M8 12h5"/>',
user:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.6"/><path d="M16.5 15c2 .2 3.4 1.5 4 4"/>',
bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/><path d="M18.5 3.5v5M16 6h5"/>',
users:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.6"/><path d="M16.5 15c2 .2 3.4 1.5 4 4"/>',
clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
chev:'<path d="m14.5 5.5-6 6.5 6 6.5"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
wa:'<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5z"/><path d="M9 8.8c.3 2.6 3.6 5.9 6.2 6.2l1.3-1.6-2.3-1.1-1 .8c-.8-.5-1.6-1.3-2-2l.8-1L11 8z"/>'};
const icon=(n,cls)=>`<svg class="ic ${cls||""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n]||""}</svg>`;
let S = null, tab = "today", calDate = today(), search = "", docFilter = "all";
// قاعدة الديمو: كل زر خدام بمعلومات fake واضحة، والحفظ/التعديل محلي في هاد الجهاز فقط —
// حتى حاجة ما كتوصل للسيرفر، لا بيانات حقيقية لا حسابات حقيقية.
const isDemo = () => !!(S && S.clinic && S.clinic.isDemo);
let demoSeed = null;
const DEMO_COLLS = ["patients","appointments","works","payments","expenses","documents","messages","families","labOrders","consultations","prescriptions","stockItems","cashClosures","auditLog"];
function captureDemoSeed(){
  if(!isDemo()){ demoSeed=null; return; }
  docFilter="all"; search="";
  demoSeed = {};
  for(const k of DEMO_COLLS) demoSeed[k] = structuredClone(S[k]||[]);
  if(!S.queue || !(S.queue.tickets||[]).length){
    const now=Date.now();
    S.queue={current:3,waiting:3,next:[4,5,6],avgMinutes:15,tickets:[
      {id:"dq1",number:1,status:"done",createdAt:new Date(now-50*60000).toISOString(),calledAt:new Date(now-45*60000).toISOString()},
      {id:"dq2",number:2,status:"done",createdAt:new Date(now-40*60000).toISOString(),calledAt:new Date(now-30*60000).toISOString()},
      {id:"dq3",number:3,status:"called",createdAt:new Date(now-25*60000).toISOString(),calledAt:new Date(now-8*60000).toISOString()},
      {id:"dq4",number:4,status:"waiting",createdAt:new Date(now-18*60000).toISOString()},
      {id:"dq5",number:5,status:"waiting",createdAt:new Date(now-11*60000).toISOString()},
      {id:"dq6",number:6,status:"waiting",createdAt:new Date(now-4*60000).toISOString()}]};
  }
  if(S.account.role==="admin" && !(S.pending||[]).length)
    S.pending = [{id:-1,clinic_name:"مثال — عيادة النور (fake)",display_name:"مثال — د. سارة",specialty:"generale"}];
}
function demoAct(kind,op,item){
  const coll = COLLECTIONS[kind];
  if(kind==="appointment" && ["add","update"].includes(op) && !["cancelled","no_show","done"].includes(item.status||"scheduled")){
    const clash=(S.appointments||[]).find(a=>a.id!==item.id&&a.date===item.date&&a.time===item.time&&!["cancelled","no_show","done"].includes(a.status));
    if(clash){ alert("تعارض: كاين موعد آخر في نفس الوقت ("+clash.time+" — "+clash.patientName+"). اختار وقت آخر."); return; }
  }
  if(op==="clearDemo"){ for(const k of DEMO_COLLS) S[k]=[]; }
  else if(op==="restoreDemo"){ if(demoSeed) for(const k of DEMO_COLLS) S[k]=structuredClone(demoSeed[k]||[]); }
  else if(coll){
    if(!Array.isArray(S[coll])) S[coll]=[];
    if(op==="add") S[coll]=[...S[coll],{...item,id:"demo-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),isDemo:true}];
    else if(op==="update") S[coll]=S[coll].map(x=>x.id===item.id?{...x,...item}:x);
    else if(op==="delete") S[coll]=S[coll].filter(x=>x.id!==item.id);
  }
  if(!["clearDemo","restoreDemo"].includes(op) && Array.isArray(S.auditLog))
    S.auditLog=[{id:"demo-au-"+Date.now(),at:new Date().toISOString(),actor:S.account.displayName,role:S.account.role,
      action:op==="add"?"زاد":op==="update"?"بدل":"مسح",kind,itemId:item.id||"",
      label:item.name||item.patientName||item.title||item.body||""},...S.auditLog].slice(0,500);
  render(false,true);
  toast("تسجل في المثال ✓","ok");
}
async function copyText(t){
  try{ await navigator.clipboard.writeText(t); toast("تنسخ ✓"); }
  catch(e){ const ta=document.createElement("textarea"); ta.value=t; document.body.appendChild(ta);
    ta.select(); try{document.execCommand("copy"); toast("تنسخ ✓");}catch(_){ toast("ما تنسخش — كتبو بيدك","bad"); } ta.remove(); }
}
const encArg = t => encodeURIComponent(String(t)).replace(/'/g,"%27");
function demoWa(name,text){
  modal(`<h2>رسالة واتساب — مثال fake</h2>
  <p class="muted">في المثال ما كنصيفطو حتى رسالة لرقم حقيقي. هادي هي الرسالة اللي غادي توصل للمريض في العيادة الحقيقية:</p>
  <div class="notice"><b>${esc(name)}</b><br>${esc(text)}</div>
  <div class="row"><button onclick="copyText(decodeURIComponent('${encArg(text)}'))">نسخ الرسالة</button>
  <button class="ghost" onclick="closeModal()">سد</button></div>`);
}
const waBtn = (phone,name,text,label,cls,style) => isDemo()
  ? `<button class="${cls||"btn small ghost"}" ${style?`style="${style}"`:""} onclick="demoWa(decodeURIComponent('${encArg(name)}'),decodeURIComponent('${encArg(text)}'))">${label}</button>`
  : `<a class="${cls||"btn small ghost"}" ${style?`style="${style}"`:""} target="_blank" href="${wa(phone,text)}">${label}</a>`;
let token = localStorage.getItem("iyada-token") || "";

async function api(body){
  const r = await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,token})});
  const j = await r.json().catch(()=>({ok:false,error:"خطأ في الاتصال"}));
  if(!j.ok) throw new Error(j.error||"وقع مشكل");
  return j;
}
const COLLECTIONS={patient:"patients",appointment:"appointments",work:"works",payment:"payments",expense:"expenses",document:"documents",message:"messages",family:"families",lab:"labOrders",consultation:"consultations",prescription:"prescriptions",stock:"stockItems",cashClosure:"cashClosures"};
let toastTimer=null;
function toast(msg,cls){
  let el=document.querySelector("#toast");
  if(!el){ el=document.createElement("div"); el.id="toast"; document.body.appendChild(el); }
  el.className="toast show "+(cls||""); el.innerHTML=msg;
  clearTimeout(toastTimer);
  if(cls!=="busy") toastTimer=setTimeout(()=>{ el.className="toast"; },2600);
}
function optimistic(kind,op,item){
  const coll=COLLECTIONS[kind]; if(!coll||!S||!Array.isArray(S[coll])) return false;
  if(op==="add"){ S[coll]=[...S[coll],{...item,id:item.id||"tmp-"+Date.now()}]; return true; }
  if(op==="update"){ let hit=false; S[coll]=S[coll].map(x=>x.id===item.id?(hit=true,{...x,...item}):x); return hit; }
  if(op==="delete"){ S[coll]=S[coll].filter(x=>x.id!==item.id); return true; }
  return false;
}
async function act(kind,op,item){
  if(isDemo()){ demoAct(kind,op,item); return; }
  const snapshot=S?structuredClone(S):null;
  const applied=optimistic(kind,op,item);
  if(applied) render(false,true);
  toast('<span class="spin"></span> كنسجل…',"busy");
  try{
    S = await api({action:"act",kind,op,item});
    render(false,true);
    toast("تسجل ✓","ok");
  }catch(e){
    if(snapshot){ S=snapshot; render(false,true); }
    toast("ما تسجلش — عاود المحاولة","bad");
    throw e;
  }
}
function types(){ return TYPES[S.clinic.specialty] || TYPES.default; }
function patient(id){ return (S.patients||[]).find(p=>p.id===id); }
function remaining(pid){
  const works=(S.works||[]).filter(w=>w.patientId===pid).reduce((a,w)=>a+ +w.amountTotal,0);
  const paid=(S.payments||[]).filter(p=>p.patientId===pid).reduce((a,p)=>a+ +p.amount,0);
  return works-paid;
}
function wa(phone,text){ const n=String(phone||"").replace(/\D/g,"").replace(/^0/,"212"); return "https://wa.me/"+n+"?text="+encodeURIComponent(text); }
function modal(html){ $("#modal").innerHTML = `<div class="overlay" onclick="if(event.target===this)closeModal()"><div class="sheet">${html}</div></div>`; }
function closeModal(){ $("#modal").innerHTML=""; }
function err(e){ alert(e.message||e); }
const canClinical=()=>["admin","doctor","assistant"].includes(S.account.role);
const canFinance=()=>["admin","doctor","reception"].includes(S.account.role);
const ageOf=p=>{ if(!p.birthDate) return ""; const d=new Date(p.birthDate),n=new Date(); let a=n.getFullYear()-d.getFullYear(); if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--; return a+" سنة"; };
const medicalAlerts=p=>[p.allergies?"حساسية: "+p.allergies:"",p.chronic?"مرض مزمن: "+p.chronic:"",p.medications?"أدوية: "+p.medications:"",p.pregnant?"حامل":""].filter(Boolean);
const noShows=pid=>(S.appointments||[]).filter(a=>a.patientId===pid&&a.status==="no_show").length;


// ---------- كود التفعيل: غير صاحب التطبيق ----------
let actCodeTimer=null;
function ownerCodeCard(){
  if(!(S.account&&(S.account.isAppOwner||(isDemo()&&S.account.role==="admin")))) return "";
  return `<div class="card"><h2>كود تفعيل لكليان جديد${isDemo()?" — مثال fake":""}</h2>
  <p class="muted">${isDemo()?"هكا كيبان عند صاحب التطبيق: كيصايب كود لكليان جديد. الكود هنا مثال fake وما كيفتح حتى حساب.":"ملي يتصل بيك كليان بغا يدخل، صايب ليه كود وصيفطو ليه وانت معاه على اتصال. الكود صالح 15 دقيقة وكيستعمل مرة وحدة، وملي تصايب كود جديد القديم كيتلغى."}</p>
  <button class="big" onclick="makeActivationCode()">صايب كود تفعيل</button>
  <div id="act-code-box"></div></div>`;
}
async function makeActivationCode(){
  try{
    const j=isDemo()
      ? {code:"BC-DEMO-"+Math.random().toString(36).slice(2,6).toUpperCase()+"-FAKE",expiresInSeconds:900}
      : await api({action:"ownercode"});
    let left=j.expiresInSeconds||900;
    const box=document.querySelector("#act-code-box");
    const msg=(isDemo()?"مثال fake — ":"")+"السلام، هادا كود التفعيل ديال Baron Clinique: CODE — صالح 15 دقيقة، عمر المعلومات هي اللولة ودخلو في الآخر.".replace("CODE",j.code);
    box.innerHTML=`<p style="text-align:center;font-size:26px;font-weight:bold;letter-spacing:1px" dir="ltr">${esc(j.code)}</p>
    <p class="muted" style="text-align:center" id="act-code-count"></p>
    <div class="row"><button class="ghost" onclick="copyText('${j.code}')">نسخ الكود</button>
    <a class="btn ghost" style="text-align:center" target="_blank" href="https://wa.me/?text=${encodeURIComponent(msg)}">صيفط في واتساب</a></div>`;
    clearInterval(actCodeTimer);
    const tick=()=>{ const el=document.querySelector("#act-code-count"); if(!el){clearInterval(actCodeTimer);return;}
      el.textContent=left>0?("الكود كيسالي في "+Math.floor(left/60)+":"+String(left%60).padStart(2,"0")+" — صيفطو دابا"):"سالى هاد الكود، صايب كود جديد";
      if(left--<=0) clearInterval(actCodeTimer); };
    tick(); actCodeTimer=setInterval(tick,1000);
  }catch(e){ err(e); }
}

function loginView(msg){
  $("#app").innerHTML = `<main><div class="login">
    <img class="hero" src="icon-512.png?v=1.8" alt="دليل العيادة — براند البارون">
    <h1>دليل العيادة</h1>
    <p class="muted">المواعيد، قاعة الانتظار، ملفات المرضى، الراديوات، وثائق CNSS وCNOPS، الحجز أونلاين والإحصائيات — كلشي في بلاصة وحدة، لأي عيادة.</p>
    ${msg?`<div class="err">${esc(msg)}</div>`:""}
    <div class="card"><h2>ما عندكش عيادة؟ دخل للتجربة نيشان</h2>
      <button class="big" onclick="demoLogin('doctor')">دخل للتجربة بلا كلمة سر — طبيب</button>
      <div class="row"><button class="ghost" onclick="demoLogin('reception')">تجربة كسكرتيرة</button>
      <button class="ghost" onclick="demoLogin('assistant')">تجربة كمساعدة</button></div>
      <p class="muted">عيادة مثال ببيانات fake موسومة. ما تحطش فيها بيانات حقيقية.</p></div>
    <div class="card"><h2>عندك حساب؟ دخل</h2>
      <input id="li-user" placeholder="اسم المستخدم" autocomplete="username">
      <input id="li-pass" type="password" placeholder="كلمة السر" autocomplete="current-password">
      <button class="big" onclick="login()">دخول</button></div>
    <div class="card"><h2>عندك عيادة؟ حل حسابك</h2>
      <input id="su-name" placeholder="الاسم الكامل *">
      <input id="su-clinic" placeholder="اسم العيادة (اختياري)">
      <select id="su-spec">${Object.entries(SPECIALTIES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
      <input id="su-user" placeholder="اسم المستخدم (اختياري)">
      <input id="su-pass" type="password" placeholder="كلمة السر">
      <input id="su-code" placeholder="كود التفعيل من عند صاحب التطبيق" autocomplete="off">
      <label><input type="checkbox" id="su-consent" style="width:auto"> كنوافق على الشروط وحماية المعطيات (قانون 09-08)</label>
      <button class="big" onclick="signup()">حل الحساب</button>
      <p class="muted">تصايب عيادة حقيقية خاصو كود تفعيل من عند صاحب التطبيق. الكود صالح 15 دقيقة: عمّر المعلومات أولا، وطلب الكود ودخّلو في الآخر.</p></div>
    <div class="card"><h2>عطاك أدمين العيادة كود فريق؟</h2>
      <input id="jt-name" placeholder="الاسم الكامل"><input id="jt-user" placeholder="اسم المستخدم">
      <input id="jt-pass" type="password" placeholder="كلمة السر">
      <input id="jt-code" placeholder="كود الفريق من عند أدمين العيادة" autocomplete="off">
      <button class="big" onclick="joinTeam()">دخل للفريق</button>
      <p class="muted">الكود صالح 15 دقيقة: عمر المعلومات أولا، وطلب الكود ودخّلو في الآخر.</p></div>
    <div class="card"><h2>حجز موعد أونلاين</h2><div id="booking"></div></div>
    <p class="muted">أداة مستقلة لتسيير العيادات، ماشي جهة رسمية. البيانات الصحية حساسة: قبل البيع الواسع خاص تصريح CNDP ومراجعة قانون 09-08.</p>
  </div></main>`;
  loadBooking();
}
async function loadBooking(){
  try{
    const j = await api({action:"publicclinics"});
    const el = $("#booking"); if(!el) return;
    if(!j.clinics.length){ el.innerHTML = `<p class="muted">ما كاينة حتى عيادة مفعلة للحجز دابا.</p>`; return; }
    el.innerHTML = `<select id="bk-clinic">${j.clinics.map(c=>`<option value="${c.id}">${esc(c.name)} — ${esc(SPECIALTIES[c.specialty]||c.specialty)}</option>`).join("")}</select>
      <input id="bk-name" placeholder="الاسم الكامل"><input id="bk-phone" placeholder="الهاتف">
      <div class="row"><input id="bk-date" type="date" value="${addDays(today(),1)}" onchange="loadSlots()">
      <select id="bk-time"></select></div>
      <button class="big" onclick="bookOnline()">طلب الحجز</button><div id="bk-msg"></div>`;
    loadSlots();
  }catch(e){}
}
async function loadSlots(){
  const cid=$("#bk-clinic")?.value, date=$("#bk-date")?.value; if(!cid||!date) return;
  const j = await api({action:"getslots",clinicId:+cid,date});
  const hours=["09:00","09:30","10:00","10:30","11:00","11:30","14:00","14:30","15:00","15:30","16:00","16:30"];
  $("#bk-time").innerHTML = hours.filter(h=>!j.busy.includes(h)).map(h=>`<option>${h}</option>`).join("") || `<option value="">ما كاين وقت خاوي</option>`;
}
async function bookOnline(){
  try{
    const j = await api({action:"onlinebooking",clinicId:+$("#bk-clinic").value,name:$("#bk-name").value,phone:$("#bk-phone").value,date:$("#bk-date").value,time:$("#bk-time").value});
    $("#bk-msg").innerHTML = `<div class="notice">${esc(j.message)}</div>`;
  }catch(e){ $("#bk-msg").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
async function demoLogin(role){ try{ const j=await api({action:"demologin",role:role||'doctor'}); token=j.token; localStorage.setItem("iyada-token",token); S=j; captureDemoSeed(); render(); }catch(e){ loginView(e.message); } }
async function login(){ try{ const j=await api({action:"login",username:$("#li-user").value,password:$("#li-pass").value}); token=j.token; localStorage.setItem("iyada-token",token); S=j; render(); }catch(e){ loginView(e.message); } }
async function signup(){
  try{
    const j=await api({action:"signup",displayName:$("#su-name").value,clinicName:$("#su-clinic").value,specialty:$("#su-spec").value,username:$("#su-user").value,password:$("#su-pass").value,activationCode:$("#su-code").value,consent:$("#su-consent").checked});
    token=j.token; localStorage.setItem("iyada-token",token); S=j; render();
  }catch(e){ loginView(e.message); }
}
async function logout(){ if(!isDemo()){ try{ await api({action:"logout"}); }catch(e){} } token=""; localStorage.removeItem("iyada-token"); S=null; demoSeed=null; loginView(); }

function apptItem(a, showDate){
  const wait = a.arrivedAt ? Math.max(0,Math.round((Date.now()-a.arrivedAt)/60000)) : null;
  return `<div class="item"><div class="row"><div>
    <b>${esc(a.patientName)}</b> <span class="badge">${esc(a.type)}</span>
    <span class="badge ${a.status==="pending_online"?"warn":a.status==="done"?"ok":""}">${STATUS[a.status]||a.status}</span>
    <div class="muted">${showDate?esc(a.date)+" · ":""}${esc(a.time)}${a.chair?" · "+esc(a.chair):""}${wait!==null?" · كيتسنى منذ "+wait+" دقيقة":""} ${esc(a.phone||"")}</div></div>
    <div class="fix row" style="flex-wrap:nowrap">
      ${a.status==="pending_online"?`<button class="small" onclick="setStatus('${a.id}','scheduled')">أكد الحجز</button>`:""}
      ${a.status==="scheduled"?`<button class="small" onclick="setStatus('${a.id}','arrived')">وصل</button><button class="small ghost" onclick="setStatus('${a.id}','no_show')">ما جاش</button>`:""}
      ${a.status==="arrived"?`<button class="small ghost" onclick="setStatus('${a.id}','no_show')">ما جاش</button>`:""}
      ${a.status==="arrived"?`<button class="small" onclick="setStatus('${a.id}','in_chair')">دخل للكرسي</button>`:""}
      ${a.status==="in_chair"?`<button class="small" onclick="setStatus('${a.id}','done')">سالا</button>`:""}
      ${a.patientId?`<button class="small ghost" onclick="openPatient('${a.patientId}')">الملف</button>`:""}
      ${a.phone?waBtn(a.phone,a.patientName,"السلام "+a.patientName+"، كنذكروك بالموعد ديالك في "+S.clinic.name+" نهار "+a.date+" مع "+a.time,"واتساب"):""}
    </div></div></div>`;
}
async function setStatus(id,status){
  const a=S.appointments.find(x=>x.id===id); if(!a) return;
  const item={...a,status};
  if(status==="arrived") item.arrivedAt=Date.now();
  if(status==="in_chair") item.chair=item.chair||"Salle 1";
  try{ await act("appointment","update",item); }catch(e){ err(e); }
}
function viewToday(){
  const t=today(), list=S.appointments.filter(a=>a.date===t).sort((a,b)=>a.time.localeCompare(b.time));
  const waiting=list.filter(a=>a.status==="arrived"), chair=list.filter(a=>a.status==="in_chair");
  const pending=S.appointments.filter(a=>a.status==="pending_online");
  const unread=S.messages.filter(m=>!m.isRead&&m.role!==(S.account.role==="reception"?"reception":"doctor")).length;
  const next=list.find(a=>["scheduled","arrived","in_chair"].includes(a.status));
  const dateAr=new Intl.DateTimeFormat("ar-MA",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());
  const service=(tabName,ic,title,sub,chip)=>`<button class="service" onclick="tab='${tabName}';render()">
    <span class="service-ic">${icon(ic)}</span>
    <span class="service-tx"><b>${title}</b><small>${sub}</small></span>
    <span class="service-side"><span class="service-chev">${icon("chev")}</span><span class="chip">${chip}</span></span></button>`;
  const doctors=(S.team||[]).filter(m=>["admin","doctor","assistant"].includes(m.role));
  const docCols=doctors.length?doctors:[{display_name:S.clinic.doctorName||S.account.displayName,role:"doctor"}];
  const newPatients=S.patients.filter(p=>String(p.createdAt||"").startsWith(t.slice(0,7))).length;
  const waitMins=a=>a.arrivedAt?Math.max(0,Math.round((Date.now()-a.arrivedAt)/60000)):null;
  return `
  <div class="desk-dash desktop-only">
    <div class="desk-top">
      <div class="desk-search">${icon("search")}<input placeholder="قلب على مريض، موعد، طبيب…" oninput="search=this.value" onkeydown="if(event.key==='Enter'){tab='patients';render(true)}"></div>
      <span class="desk-date">${icon("calendar")} ${esc(dateAr)}</span>
      <button class="desk-today" onclick="tab='today';render()">اليوم</button>
      <button class="bell-btn" aria-label="الرسائل" onclick="tab='messages';render()">${icon("bell")}${unread?`<span class="dot">${unread}</span>`:""}</button>
      <button class="desk-new" onclick="apptForm()">+ موعد جديد</button>
      <span class="desk-user"><b>${esc(S.account.displayName)}</b><small>${esc(S.clinic.address||"المغرب")}</small></span>
    </div>
    <div class="desk-title"><div><h2>المواعيد والمرضى</h2><p>نظرة شاملة على الكشوفات وقاعة الانتظار${S.clinic.isDemo?" — مثال، بيانات للتجربة فقط":""}</p></div>
      <span class="desk-tabs"><b>النهار</b><button onclick="tab='calendar';render()">الأسبوع</button></span></div>
    <div class="desk-grid">
      <div class="desk-main">
        <div class="desk-stats">
          <div class="desk-stat"><span>مواعيد اليوم</span>${icon("calendar")}<b>${list.length}</b><small>سالا ${list.filter(a=>a.status==="done").length}</small></div>
          <div class="desk-stat"><span>كيتناو</span>${icon("clock")}<b>${waiting.length}</b><small>${waiting.length?"أقدم واحد منذ "+Math.max(...waiting.map(a=>waitMins(a)||0))+" دقيقة":"قاعة الانتظار خاوية"}</small></div>
          <div class="desk-stat"><span>في الكشف</span>${icon("users")}<b>${chair.length}</b><small>${docCols.length} طبيب/مساعد في الفريق</small></div>
          <div class="desk-stat"><span>مرضى جداد</span>${icon("users")}<b>${S.patients.length}</b><small>مجموع الملفات${newPatients?" · "+newPatients+" هاد الشهر":""}</small></div>
        </div>
        <div class="card desk-plan"><h2>البلانينغ حسب الطبيب <button class="small ghost" style="float:left" onclick="tab='calendar';render()">شوف الكل</button></h2>
          <div class="doc-cols">${docCols.map((d,i)=>`<div class="doc-col">
            <div class="doc-head"><span class="next-avatar">${esc(String(d.display_name||"؟").trim().charAt(0))}</span>
            <div><b>${esc(d.display_name)}</b><small>${esc(SPECIALTIES[S.clinic.specialty]||"")} · ${i===0&&chair.length?"في الكشف":"متوفر"}</small></div></div>
            ${(i===0?list:[]).map(a=>`<button class="slot ${a.status==="in_chair"?"on":""}" onclick="${a.patientId?`openPatient('${a.patientId}')`:"tab='calendar';render()"}">
              <span class="slot-time">${esc(a.time)}</span><span><b>${esc(a.patientName)}</b><small>${esc(a.type)} · ${STATUS[a.status]||a.status}</small></span></button>`).join("")||`<p class="muted">ما كاين حتى موعد مسند.</p>`}
            <button class="slot-add" onclick="apptForm()">+ زيد موعد</button></div>`).join("")}</div></div>
      </div>
      <aside class="card desk-wait"><h2>${icon("clock")} قاعة الانتظار</h2><p class="muted">الحالة في الوقت الحقيقي · <span class="live-dot"></span> مباشر</p>
        ${waiting.concat(chair).map((a,i)=>`<div class="wait-row"><span class="wait-num">A${i+1}</span>
          <div><b>${esc(a.patientName)}</b><small>${esc(a.time)} · ${esc(a.type)}</small></div>
          <span class="badge ${a.status==="in_chair"?"ok":"warn"}">${a.status==="in_chair"?"في الكشف":"كيتنى"}</span>
          <small>${waitMins(a)!==null?waitMins(a)+" دق":""}</small></div>`).join("")||`<p class="muted">حتى واحد ما كيتنى دابا.</p>`}
        ${next?`<button class="big" onclick="${next.patientId?`openPatient('${next.patientId}')`:"tab='calendar';render()"}">عيط للمريض الجاي — ${esc(next.patientName)}</button>`:""}
      </aside>
    </div>
    <div style="grid-column:1/-1">${queueCard()}</div>
    <div class="card desk-patients"><h2>لائحة المرضى <span class="badge">${S.patients.length} مريض</span>
      <button class="small" style="float:left" onclick="patientForm()">+ زيد مريض</button></h2>
      <div class="tbl-wrap"><table class="tbl patients-tbl">
      <thead><tr><th>المريض</th><th>الهاتف</th><th>التغطية</th><th>الساعة</th><th>النوع</th><th>الحالة</th><th>المتبقي</th></tr></thead>
      <tbody>${S.patients.slice(0,8).map(p=>{const a=list.find(x=>x.patientId===p.id);return `<tr onclick="openPatient('${p.id}')" style="cursor:pointer">
        <td><b>${esc(p.name)}</b></td><td>${esc(p.phone||"")}</td><td><span class="badge">${esc(p.insurer||"")}</span></td>
        <td>${a?esc(a.time):"—"}</td><td>${a?esc(a.type):"—"}</td>
        <td>${a?`<span class="badge ${a.status==="done"?"ok":a.status==="arrived"?"warn":""}">${STATUS[a.status]||a.status}</span>`:"—"}</td>
        <td><b>${money(remaining(p.id))}</b></td></tr>`}).join("")||`<tr><td colspan="7" class="muted">ما كاين حتى مريض.</td></tr>`}</tbody></table></div></div>
  </div>
  <div class="mobile-only">
  <div class="hero">
    <span class="date-pill">${icon("calendar")}${esc(dateAr)}${S.clinic.address?" · "+esc(S.clinic.address):""}</span>
    <h2 class="hero-title">شنو عندك <span>اليوم؟</span></h2>
    <p class="hero-sub">مرحباً ${esc(S.account.displayName)}، نهارك منظم وجاهز</p>
    ${S.clinic.isDemo?`<span class="demo-pill">مثال — بيانات للتجربة فقط</span>`:""}
  </div>
  <div class="stat3">
    <div class="stat-card">${icon("calendar")}<b>${list.length}</b><span>مواعيد اليوم</span><small>سالا ${list.filter(a=>a.status==="done").length}</small></div>
    <div class="stat-card">${icon("users")}<b>${waiting.length}</b><span>مرضى كيتسناو</span><small><i class="dot-live"></i>في القاعة${chair.length?" · "+chair.length+" في الكرسي":""}</small></div>
    <div class="stat-card">${icon("bell")}<b>${pending.length}</b><span>حجوزات جديدة</span><small><i class="dot-new"></i>جديدة</small></div>
  </div>
  <div class="services">
    ${service("calendar","calendar","المواعيد والحجز","شوف، زيد ولا بدّل المواعيد","اليوم "+list.length)}
    ${service("patients","folder","ملفات المرضى",canClinical()?"السجلات الطبية والمعلومات":"المواعيد والخلاص — التشخيص محجوب","+"+S.patients.length+" مريض")}
    ${service("messages","wa","الرسائل والواتساب","تواصل سريع مع المرضى",unread?unread+" جديد":"حتى جديد")}
  </div>
  ${next?`<div class="next-card"><span class="next-avatar">${esc(String(next.patientName||"؟").trim().charAt(0))}</span><div class="next-tx"><small>الموعد الجاي</small><b>${esc(next.patientName)}</b>
    <span>${icon("clock")} ${esc(next.time)} · ${esc(next.type)}${next.chair?" · "+esc(next.chair):""}</span></div>
    ${next.patientId?`<button class="ghost" onclick="openPatient('${next.patientId}')">التفاصيل ${icon("chev")}</button>`
      :`<button class="ghost" onclick="tab='calendar';render()">التفاصيل ${icon("chev")}</button>`}</div>`
    :`<div class="next-card"><div class="next-tx"><small>الموعد الجاي</small><b>ما كاين حتى موعد جاي اليوم</b></div></div>`}
  <button class="cta-gold" onclick="apptForm()"><span class="cta-plus">+</span> زيد موعد جديد</button>
  ${pending.length?`<div class="card"><h2>طلبات حجز أونلاين (${pending.length})</h2>${pending.map(a=>apptItem(a,true)).join("")}</div>`:""}
  <div class="card"><h2>قاعة الانتظار — وصل / كيتسنى / في الكرسي / سالا</h2>
    ${waiting.length?waiting.map(a=>apptItem(a)).join(""):`<p class="muted">حتى واحد ما كيتسنى دابا.</p>`}
    ${chair.length?`<h3>في الكرسي (${chair.length})</h3>${chair.map(a=>apptItem(a)).join("")}`:""}
    <p class="muted">سالا اليوم: ${list.filter(a=>a.status==="done").length} · ما جاش اليوم: ${list.filter(a=>a.status==="no_show").length} · ما جاش هاد الشهر: ${S.appointments.filter(a=>a.status==="no_show"&&String(a.date).startsWith(t.slice(0,7))).length}</p></div>
  ${queueCard()}
  <div class="card"><h2>مواعيد اليوم <button class="small fix" style="float:left" onclick="apptForm()">+ موعد</button></h2>
    ${list.length?list.map(a=>apptItem(a)).join(""):`<p class="muted">ما كاين حتى موعد اليوم.</p>`}</div></div>`;
}
function viewCalendar(){
  const days=[0,1,2,3,4,5,6].map(i=>addDays(calDate,i));
  return `<div class="card"><h2>التقويم</h2>
    <div class="row"><button class="ghost fix" onclick="calDate=addDays(calDate,-7);render()">الأسبوع اللي فات</button>
    <input type="date" value="${calDate}" onchange="calDate=this.value;render()">
    <button class="ghost fix" onclick="calDate=addDays(calDate,7);render()">الأسبوع الجاي</button>
    <button class="fix" onclick="apptForm()">+ موعد</button></div></div>
  <div class="card desktop-only"><h2>أجندة الأسبوع</h2><div class="tbl-wrap"><table class="tbl agenda-tbl">
    <thead><tr><th>النهار</th><th>الساعة</th><th>المريض</th><th>النوع</th><th>الحالة</th><th>الهاتف</th><th></th></tr></thead>
    <tbody>${days.flatMap(d=>S.appointments.filter(a=>a.date===d).sort((a,b)=>a.time.localeCompare(b.time)).map(a=>`<tr>
      <td>${esc(d)}${d===today()?" — اليوم":""}</td><td><b>${esc(a.time)}</b></td><td><b>${esc(a.patientName)}</b></td>
      <td>${esc(a.type)}</td><td><span class="badge ${a.status==="pending_online"?"warn":a.status==="done"?"ok":""}">${STATUS[a.status]||a.status}</span></td>
      <td>${esc(a.phone||"")}</td>
      <td>${a.patientId?`<button class="small ghost" onclick="openPatient('${a.patientId}')">الملف</button>`:""}</td></tr>`)).join("")||`<tr><td colspan="7" class="muted">ما كاين حتى موعد هاد الأسبوع.</td></tr>`}</tbody></table></div></div>
  <div class="mobile-only">${days.map(d=>{const l=S.appointments.filter(a=>a.date===d).sort((a,b)=>a.time.localeCompare(b.time));
    return `<div class="card"><h3>${d}${d===today()?" — اليوم":""} (${l.length})</h3>${l.length?l.map(a=>apptItem(a)).join(""):`<p class="muted">خاوي</p>`}</div>`}).join("")}</div>`;
}
function apptForm(patientId){
  const sel=patientId?patient(patientId):null;
  modal(`<h2>موعد جديد</h2>
    <label>المريض</label><select id="af-patient" onchange="apptPatientChanged()"><option value="">— زائر / جديد —</option>
    ${S.patients.map(p=>`<option value="${p.id}" ${sel&&p.id===sel.id?"selected":""}>${esc(p.name)}</option>`).join("")}</select>
    ${sel?`<div class="notice">الموعد غادي يتسجل لـ<b>${esc(sel.name)}</b> — المريض مختار بوحدو من الملف ديالو.</div>`:""}
    <input id="af-name" placeholder="الاسم إلا كان زائر" value="${sel?esc(sel.name):""}" ${sel?"disabled":""}><input id="af-phone" placeholder="الهاتف" value="${sel?esc(sel.phone||""):""}" ${sel?"disabled":""}>
    <div class="row"><input id="af-date" type="date" value="${today()}"><input id="af-time" type="time" value="09:00"></div>
    <select id="af-type">${types().map(t=>`<option>${t}</option>`).join("")}</select>
    <div class="row"><button onclick="saveAppt()">حفظ الموعد</button><button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function apptPatientChanged(){
  const p=patient($("#af-patient").value);
  $("#af-name").value=p?p.name:""; $("#af-name").disabled=!!p;
  $("#af-phone").value=p?(p.phone||""):""; $("#af-phone").disabled=!!p;
}
async function saveAppt(){
  const p=patient($("#af-patient").value);
  const item={patientId:p?p.id:"",patientName:p?p.name:$("#af-name").value,phone:p?p.phone:$("#af-phone").value,
    date:$("#af-date").value,time:$("#af-time").value,type:$("#af-type").value,status:"scheduled",chair:"",arrivedAt:null,notes:""};
  if(!item.patientName) return alert("اختار مريض ولا كتب الاسم");
  try{ closeModal(); await act("appointment","add",item); }catch(e){ err(e); }
}
function viewPatients(){
  const q=search.trim();
  const list=S.patients.filter(p=>!q||p.name.includes(q)||(p.phone||"").includes(q)||(p.insuranceNumber||"").includes(q));
  return `<div class="card"><h2>المرضى (${S.patients.length}) <button class="small" style="float:left" onclick="patientForm()">+ مريض جديد</button></h2>
    <input placeholder="قلب بالاسم ولا الهاتف ولا رقم التغطية…" value="${esc(search)}" oninput="search=this.value;render(true)">
    <div class="tbl-wrap desktop-only"><table class="tbl patients-tbl">
      <thead><tr><th>المريض</th><th>الهاتف</th><th>التغطية</th><th>العمر</th><th>تنبيهات</th><th>المتبقي</th></tr></thead>
      <tbody>${list.map(p=>`<tr onclick="openPatient('${p.id}')" style="cursor:pointer"><td><b>${esc(p.name)}</b></td>
        <td>${esc(p.phone||"")}</td><td><span class="badge">${esc(p.insurer||"")}</span></td><td>${ageOf(p)||"—"}</td>
        <td>${canClinical()&&medicalAlerts(p).length?`<span class="badge warn">تنبيه: ${esc(medicalAlerts(p)[0])}</span>`:""}${noShows(p.id)?`<span class="badge warn">ما جاش ${noShows(p.id)} مرة</span>`:""}</td>
        <td><b>${money(remaining(p.id))}</b></td></tr>`).join("")||`<tr><td colspan="6" class="muted">ما لقينا حتى مريض.</td></tr>`}</tbody></table></div>
    <div class="mobile-only">${list.map(p=>`<div class="item" onclick="openPatient('${p.id}')" style="cursor:pointer"><b>${esc(p.name)}</b>
      <span class="badge">${esc(p.insurer||"")}</span>${ageOf(p)?`<span class="badge">${ageOf(p)}</span>`:""}
      ${canClinical()&&medicalAlerts(p).length?`<span class="badge warn">تنبيه: ${esc(medicalAlerts(p)[0])}</span>`:""}
      ${noShows(p.id)?`<span class="badge warn">ما جاش ${noShows(p.id)} مرة</span>`:""}
      <div class="muted">${esc(p.phone||"")} · المتبقي: ${money(remaining(p.id))}</div></div>`).join("")||`<p class="muted">ما لقينا حتى مريض.</p>`}</div></div>`;
}
function patientForm(prefill){
  const p=prefill||{};
  modal(`<h2>مريض جديد</h2>
    <div class="notice"><b>صوّرها وخلي التطبيق يقراها ويعمّر بوحدو</b><br>
    بطاقة CNSS/CNOPS ولا بطاقة تعريف ولا ورقة علاج:
    <input type="file" accept="image/*" onchange="ocrPaper(this)">
    <div id="ocr-msg" class="muted"></div></div>
    <label>الاسم الكامل</label><input id="pf-name" value="${esc(p.name||"")}">
    <label>الهاتف</label><input id="pf-phone" value="${esc(p.phone||"")}">
    <div class="row"><div><label>التغطية</label><select id="pf-insurer">
      ${["CNSS","AMO","CNOPS","خاصة","بدون تغطية"].map(x=>`<option ${p.insurer===x?"selected":""}>${x}</option>`).join("")}</select></div>
    <div><label>رقم التغطية</label><input id="pf-insnum" value="${esc(p.insuranceNumber||"")}"></div></div>
    <div class="row"><div><label>تاريخ الولادة</label><input id="pf-birth" type="date" value="${esc(p.birthDate||"")}"></div>
    <div><label>رقم البطاقة الوطنية</label><input id="pf-cin" value="${esc(p.cin||"")}"></div></div>
    ${canClinical()?`<label>الحساسية</label><input id="pf-allergies" value="${esc(p.allergies||"")}">
    <label>الأمراض المزمنة</label><input id="pf-chronic" value="${esc(p.chronic||"")}" placeholder="السكري، الضغط…">
    <label>الأدوية الحالية</label><input id="pf-meds" value="${esc(p.medications||"")}">
    <label><input type="checkbox" id="pf-pregnant" style="width:auto" ${p.pregnant?"checked":""}> حامل</label>`:""}
    <label>العائلة</label><select id="pf-family"><option value="">— بلا عائلة —</option>
      ${S.families.map(f=>`<option value="${f.id}" ${p.familyId===f.id?"selected":""}>${esc(f.name)}</option>`).join("")}</select>
    ${canClinical()?`<label>ملاحظات</label><textarea id="pf-notes">${esc(p.notes||"")}</textarea>`:""}
    <div class="row"><button onclick="savePatient('${p.id||""}')">حفظ المريض</button><button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
async function savePatient(id){
  const item={id:id||undefined,name:$("#pf-name").value,phone:$("#pf-phone").value,insurer:$("#pf-insurer").value,
    insuranceNumber:$("#pf-insnum").value,birthDate:$("#pf-birth").value,cin:$("#pf-cin").value,
    familyId:$("#pf-family").value,
    teeth:(patient(id)||{}).teeth||{}};
  if(canClinical()) Object.assign(item,{allergies:$("#pf-allergies").value,chronic:$("#pf-chronic").value,
    medications:$("#pf-meds").value,pregnant:$("#pf-pregnant").checked,notes:$("#pf-notes").value});
  if(!item.name.trim()) return alert("الاسم ضروري");
  try{ closeModal(); await act("patient",id?"update":"add",item); if(id) openPatient(id); }catch(e){ err(e); }
}

const isPdf = d => String(d.url||"").startsWith("data:application/pdf");
function docFigure(d){
  return `<figure>${isPdf(d)
    ? `<button class="ghost" style="width:100%;min-height:90px" onclick="viewDoc('${d.id}')">PDF — ضغط باش تشوف</button>`
    : `<img src="${d.url}" alt="${esc(d.title)}" onclick="viewDoc('${d.id}')">`}
    <figcaption>${esc(d.title)}<br><span class="muted">${esc((patient(d.patientId)||{}).name||"")}</span></figcaption></figure>`;
}
function viewDoc(id){
  const docs=S.documents.filter(d=>docFilter==="all"||d.kind===docFilter);
  const i=docs.findIndex(d=>d.id===id), d=docs[i]||S.documents.find(x=>x.id===id); if(!d) return;
  window._docList=docs.map(x=>x.id); window._docIdx=Math.max(0,i);
  modal(`<h2>${esc(d.title)}</h2><p class="muted">${esc((patient(d.patientId)||{}).name||"")} · ${esc(String(d.createdAt||"").slice(0,10))}</p>
    ${isPdf(d)?`<p class="notice">ملف PDF — نزّلو باش تقراه كامل.</p>
    <a class="btn big" style="text-align:center" href="${d.url}" download="${esc(d.title||"document.pdf")}">نزل الـPDF</a>`
    :`<img src="${d.url}" style="width:100%;border-radius:14px;background:#10222b" id="doc-img">`}
    <div class="row" style="margin-top:10px">
      <button class="ghost" onclick="navDoc(-1)">السابق</button>
      ${isPdf(d)?"":`<button class="ghost" onclick="zoomDoc()">تكبير</button>`}
      <button class="ghost" onclick="navDoc(1)">التالي</button>
      <button onclick="closeModal()">سد</button></div>`);
}
function navDoc(step){
  const list=window._docList||[]; if(!list.length) return;
  window._docIdx=(window._docIdx+step+list.length)%list.length;
  viewDoc(list[window._docIdx]);
}
function zoomDoc(){ const img=$("#doc-img"); img.style.transform=img.style.transform?"":"scale(1.8)"; img.style.transition="transform .2s"; }
function openPatient(id){
  const p=patient(id); if(!p) return;
  if(isDemo()){ if(Array.isArray(S.auditLog)) S.auditLog=[{id:"demo-au-"+Date.now(),at:new Date().toISOString(),actor:S.account.displayName,role:S.account.role,action:"شاف ملف مريض",kind:"patient",itemId:id,label:p.name},...S.auditLog].slice(0,500); }
  else api({action:"auditview",patientId:id}).catch(()=>{});
  const docs=S.documents.filter(d=>d.patientId===id);
  const radios=docs.filter(d=>d.kind==="radio"), other=docs.filter(d=>d.kind!=="radio");
  const works=S.works.filter(w=>w.patientId===id), pays=S.payments.filter(x=>x.patientId===id);
  const appts=S.appointments.filter(a=>a.patientId===id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const isDental=S.clinic.specialty==="dentaire";
  const teethNums=[...Array(16)].map((_,i)=>18-i).concat([...Array(16)].map((_,i)=>31+i));
  const cons=(S.consultations||[]).filter(x=>x.patientId===id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const rxs=(S.prescriptions||[]).filter(x=>x.patientId===id).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  modal(`<h2>${esc(p.name)} ${ageOf(p)?`<span class="badge">${ageOf(p)}</span>`:""}</h2>
    ${canClinical()&&medicalAlerts(p).length?`<div class="redalert">تنبيه: ${medicalAlerts(p).map(esc).join(" · ")}</div>`:""}
    ${!canClinical()?`<div class="notice">السكرتيرة كتشوف غير المواعيد والخلاص — التشخيص محجوب.</div>`:""}
    <p><span class="badge">${esc(p.insurer||"")}</span> <span class="badge">${esc(p.insuranceNumber||"")}</span>
    ${p.allergies?`<span class="badge warn">حساسية: ${esc(p.allergies)}</span>`:""}</p>
    <p class="muted">الهاتف: ${esc(p.phone||"—")} · الولادة: ${esc(p.birthDate||"—")} · CIN: ${esc(p.cin||"—")}<br>${esc(p.notes||"")}</p>
    <div class="row">
      <button class="small ghost" onclick="patientForm(S.patients.find(x=>x.id==='${id}'))">عدّل</button>
      ${p.phone?waBtn(p.phone,p.name,"السلام "+p.name,"واتساب"):""}
      <button class="small ghost" onclick="apptForm('${id}')">+ موعد</button>
      ${S.account.role!=="reception"?`<button class="small danger" onclick="if(confirm('تحذف المريض؟')){closeModal();act('patient','delete',{id:'${id}'})}">حذف</button>`:""}
    </div>
    ${canClinical()?`<h3>الكشف — علاش جا / التشخيص / شنو تدار</h3>
    ${cons.map(x=>`<div class="item"><b>${esc(x.date)}</b> — ${esc(x.reason||"")}<div>التشخيص: <b>${esc(x.diagnosis||"")}</b></div><div class="muted">تدار: ${esc(x.done||"")} · ${esc(x.doctorName||"")}</div></div>`).join("")||`<p class="muted">ما كاين حتى كشف مسجل.</p>`}
    <button class="small" onclick="consultForm('${id}')">+ كشف جديد</button>
    <h3>الوصفات الموقعة (${rxs.length})</h3>
    ${rxs.map(x=>`<div class="item"><b>${esc(x.date)}</b> <span class="badge ok">${x.confirmed?"مؤكدة وموقعة":"مسودة"}</span>
      <div class="muted" style="white-space:pre-line">${esc(x.items||"")}</div>
      <button class="small ghost" onclick="printRx('${x.id}')">طبع الوصفة A4</button></div>`).join("")||`<p class="muted">ما كاينة حتى وصفة.</p>`}
    <button class="small" onclick="rxForm('${id}')">+ وصفة جديدة — تأكيد وتوقيع الطبيب</button>`:""}
    <h3>الوثائق الجاهزة للطباعة A4</h3>
    <div class="row">${["CNSS","CNOPS","Devis","Facture","Certificat","Lettre","Assurance"].map(k=>`<button class="small ghost" onclick="printForm('${k}','${id}')">${k}</button>`).join("")}</div>
    <p class="muted">نماذج مساعدة كتعمر من ملف المريض، ماشي وثائق رسمية.</p>
    ${isDental&&canClinical()?`<h3>مخطط الأسنان</h3><div class="teeth">${teethNums.map(n=>`<button class="${(p.teeth||{})[n]||""}" onclick="cycleTooth('${id}',${n})">${n}</button>`).join("")}</div>
    <p class="muted">ضغط على السن: معالج ← تاج ← مفقود ← خاوي</p>`:""}
    ${canClinical()?`<h3>Radios (${radios.length})</h3>
    ${radios.length?`<div class="docgrid">${radios.map(docFigure).join("")}</div>`:`<p class="muted">ما كاين حتى راديو.</p>`}`:""}
    <h3>الوثائق والتحاليل (${other.length})</h3>
    ${other.length?`<div class="docgrid">${other.map(docFigure).join("")}</div>`:`<p class="muted">ما كاينة حتى وثيقة.</p>`}
    <label>زيد راديو / وثيقة / تحاليل لملف المريض</label>
    <div class="row"><select id="up-kind">${canClinical()?`<option value="radio">Radio</option>`:""}<option value="document">وثيقة</option>${canClinical()?`<option value="lab">تحاليل</option>`:""}</select>
    <input type="file" accept="image/*,.pdf" onchange="uploadDoc(this,'${id}')"></div>
    <h3>الأعمال والدفعات — المتبقي: ${money(remaining(id))}</h3>
    ${works.map(w=>`<div class="item"><b>${esc(w.title)}</b> <span class="badge">${esc(w.status)}</span>
      <div class="muted">${esc(w.date)} · ${money(w.amountTotal)} · ${esc(w.detail||"")}${w.sessionsTotal?` · خطة العلاج: حصة ${w.sessionsDone||0}/${w.sessionsTotal}`:""}</div></div>`).join("")||`<p class="muted">ما كاين حتى عمل.</p>`}
    ${pays.map(x=>`<div class="item">قسط/دفعة ${money(x.amount)} <span class="muted">${esc(x.date)} · ${esc(x.method)} · ${esc(x.note||"")}</span>
      <button class="small ghost" style="float:left" onclick="printReceipt('${x.id}')">توصيل</button></div>`).join("")}
    <div class="row"><button class="small" onclick="workForm('${id}')">+ عمل</button>
    ${canFinance()?`<button class="small ghost" onclick="payForm('${id}')">+ دفعة</button>`:""}</div>
    <h3>المواعيد</h3>${appts.slice(0,8).map(a=>apptItem(a,true)).join("")||`<p class="muted">ما كاين حتى موعد.</p>`}
    <button class="big ghost" onclick="closeModal()">سد الملف</button>`);
}
async function cycleTooth(pid,n){
  const p=patient(pid); const teeth={...(p.teeth||{})};
  const order=["","treated","crown","missing"];
  teeth[n]=order[(order.indexOf(teeth[n]||"")+1)%4]; if(!teeth[n]) delete teeth[n];
  try{ await act("patient","update",{...p,teeth}); openPatient(pid); }catch(e){ err(e); }
}
function workForm(pid){
  modal(`<h2>عمل جديد</h2><select id="wf-title">${types().map(t=>`<option>${t}</option>`).join("")}</select>
  <input id="wf-amount" type="number" placeholder="الثمن بالدرهم (devis)"><input id="wf-detail" placeholder="تفاصيل">
  <label>خطة العلاج — عدد الحصص</label><input id="wf-sessions" type="number" value="1" min="1">
  <div class="row"><button onclick="saveWork('${pid}')">حفظ</button><button class="ghost" onclick="openPatient('${pid}')">رجع</button></div>`);
}
async function saveWork(pid){
  try{ await act("work","add",{patientId:pid,title:$("#wf-title").value,amountTotal:+$("#wf-amount").value||0,detail:$("#wf-detail").value,date:today(),status:"en_cours",sessionsTotal:+$("#wf-sessions").value||1,sessionsDone:0}); openPatient(pid); }catch(e){ err(e); }
}
function payForm(pid){
  modal(`<h2>قسط / دفعة جديدة</h2><p>المتبقي قبل الخلاص: <b>${money(Math.max(0,remaining(pid)))}</b></p><input id="pay-amount" type="number" placeholder="المبلغ بالدرهم">
  <select id="pay-method"><option>Espèces</option><option>Carte</option><option>Virement</option><option>Chèque</option></select>
  <input id="pay-note" placeholder="ملاحظة">
  <div class="row"><button onclick="savePay('${pid}')">حفظ</button><button class="ghost" onclick="openPatient('${pid}')">رجع</button></div>`);
}
async function savePay(pid){
  try{ await act("payment","add",{patientId:pid,workId:"",familyId:"",amount:+$("#pay-amount").value||0,method:$("#pay-method").value,note:$("#pay-note").value,date:today()}); openPatient(pid); }catch(e){ err(e); }
}
function fileToDataUrl(file,max=1100){
  return new Promise((res,rej)=>{
    if(!file.type.startsWith("image/")){ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); return; }
    const img=new Image(); img.onload=()=>{
      const scale=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement("canvas"); c.width=img.width*scale; c.height=img.height*scale;
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);
      res(c.toDataURL("image/jpeg",0.82));
    }; img.onerror=rej; img.src=URL.createObjectURL(file);
  });
}
async function uploadDoc(input,pid){
  const f=input.files[0]; if(!f) return;
  try{
    const url=await fileToDataUrl(f);
    if(url.length>2500000) return alert("الملف كبير بزاف، صغر الصورة");
    await act("document","add",{patientId:pid,kind:$("#up-kind").value,title:f.name,url,createdAt:new Date().toISOString()});
    openPatient(pid);
  }catch(e){ err(e); }
}
function consultForm(pid){
  modal(`<h2>كشف جديد</h2><label>علاش جا؟</label><input id="cf-reason">
  <label>التشخيص</label><input id="cf-diag"><label>شنو تدار؟</label><textarea id="cf-done"></textarea>
  <div class="row"><button onclick="saveConsult('${pid}')">حفظ الكشف</button><button class="ghost" onclick="openPatient('${pid}')">رجع</button></div>`);
}
async function saveConsult(pid){
  try{ await act("consultation","add",{patientId:pid,date:today(),reason:$("#cf-reason").value,diagnosis:$("#cf-diag").value,done:$("#cf-done").value,doctorName:S.clinic.doctorName||S.account.displayName}); openPatient(pid); }catch(e){ err(e); }
}
let sigCtx=null;
function rxForm(pid){
  modal(`<h2>وصفة جديدة</h2><label>الأدوية (سطر لكل دواء: الاسم، الجرعة، المدة)</label>
  <textarea id="rx-items" rows="5" placeholder="Paracétamol 1g — 3 مرات في اليوم بعد الأكل"></textarea>
  <label><input type="checkbox" id="rx-confirm" style="width:auto"> الطبيب أكد الوصفة بنفسو</label>
  <label>توقيع الطبيب — سني بصبعك هنا</label>
  <canvas id="sig" width="640" height="200" style="width:100%;border:1px solid #bcd4d9;border-radius:12px;touch-action:none;background:#fff"></canvas>
  <div class="row"><button class="ghost" onclick="clearSig()">مسح التوقيع</button>
  <button onclick="saveRx('${pid}')">حفظ الوصفة</button><button class="ghost" onclick="openPatient('${pid}')">رجع</button></div>`);
  const c=$("#sig"); sigCtx=c.getContext("2d"); sigCtx.lineWidth=3; sigCtx.lineCap="round"; sigCtx.strokeStyle="#17323a";
  let drawing=false;
  const pos=e=>{const r=c.getBoundingClientRect();const t=e.touches?e.touches[0]:e;return[(t.clientX-r.left)*c.width/r.width,(t.clientY-r.top)*c.height/r.height];};
  const start=e=>{drawing=true;const[x,y]=pos(e);sigCtx.beginPath();sigCtx.moveTo(x,y);e.preventDefault();};
  const move=e=>{if(!drawing)return;const[x,y]=pos(e);sigCtx.lineTo(x,y);sigCtx.stroke();e.preventDefault();};
  c.addEventListener("mousedown",start);c.addEventListener("mousemove",move);window.addEventListener("mouseup",()=>drawing=false);
  c.addEventListener("touchstart",start,{passive:false});c.addEventListener("touchmove",move,{passive:false});c.addEventListener("touchend",()=>drawing=false);
}
function clearSig(){ const c=$("#sig"); if(c) sigCtx.clearRect(0,0,c.width,c.height); }
async function saveRx(pid){
  if(!$("#rx-items").value.trim()) return alert("كتب الأدوية");
  if(!$("#rx-confirm").checked) return alert("خاص الطبيب يؤكد الوصفة قبل الحفظ");
  const sig=$("#sig").toDataURL("image/png");
  try{ await act("prescription","add",{patientId:pid,date:today(),items:$("#rx-items").value,doctorName:S.clinic.doctorName||S.account.displayName,confirmed:true,signature:sig}); openPatient(pid); }catch(e){ err(e); }
}
function printRx(id){
  const x=(S.prescriptions||[]).find(r=>r.id===id); if(!x) return;
  const p=patient(x.patientId)||{}, c=S.clinic;
  const w=window.open("","_blank");
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Ordonnance</title>
  <style>body{font-family:Arial;padding:40px;color:#17323a}h1{color:#0a5c66;border-bottom:3px solid #0e7c86;padding-bottom:10px}
  .meds{font-size:18px;line-height:2;white-space:pre-line;margin:30px 0}.sig{margin-top:50px;text-align:right}</style></head><body>
  <h1>${esc(c.name)}</h1><p>${esc(x.doctorName||c.doctorName||"")} — ${esc(SPECIALTIES[c.specialty]||"")}<br>${esc(c.address||"")} ${esc(c.phone||"")}</p>
  <h2>Ordonnance — ${esc(x.date)}</h2>
  <p>Patient : <b>${esc(isDemo()?(p.name||""):String(p.name||"").replace(/^مثال — /,""))}</b> ${ageOf(p)?"("+ageOf(p)+")":""}</p>
  <div class="meds">${esc(x.items||"")}</div>
  <div class="sig">Signature du praticien<br>${x.signature?`<img src="${x.signature}" style="width:260px">`:""}</div>
  <script>window.print()<\/script></body></html>`);
  w.document.close();
}
function printReceipt(payId){
  const x=S.payments.find(p=>p.id===payId); if(!x) return;
  const p=patient(x.patientId)||{}, c=S.clinic;
  const w=window.open("","_blank");
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Reçu</title>
  <style>body{font-family:Arial;padding:40px;color:#17323a}h1{color:#0a5c66}table{width:100%;border-collapse:collapse}td{border:1px solid #bcd4d9;padding:10px}</style></head><body>
  <h1>${esc(c.name)}</h1><h2>Reçu de paiement — توصيل خلاص</h2>
  <table><tr><td>Patient</td><td><b>${esc(isDemo()?(p.name||""):String(p.name||"").replace(/^مثال — /,""))}</b></td></tr>
  <tr><td>Date</td><td>${esc(x.date)}</td></tr><tr><td>Montant reçu</td><td><b>${money(x.amount)}</b></td></tr>
  <tr><td>Mode</td><td>${esc(x.method||"")}</td></tr>
  <tr><td>Reste à payer</td><td>${money(Math.max(0,remaining(x.patientId)))}</td></tr></table>
  <p style="margin-top:50px">Signature et cachet</p><script>window.print()<\/script></body></html>`);
  w.document.close();
}
function printForm(kind,pid){
  const p=patient(pid), c=S.clinic;
  const w=window.open("","_blank");
  w.document.write(`<!doctype html><html lang="fr" dir="ltr"><head><meta charset="utf-8"><title>${kind}</title>
  <style>body{font-family:Arial;padding:40px;color:#17323a}h1{color:#0a5c66;border-bottom:3px solid #0e7c86;padding-bottom:10px}
  table{width:100%;border-collapse:collapse;margin:20px 0}td{border:1px solid #bcd4d9;padding:10px}
  .sig{margin-top:70px;display:flex;justify-content:space-between}</style></head><body>
  <h1>${esc(c.name)}</h1><p>${esc(c.doctorName||"")} — ${esc(SPECIALTIES[c.specialty]||"")}<br>${esc(c.address||"")} ${esc(c.phone||"")}</p>
  <h2>${{CNSS:"Feuille de soins CNSS",CNOPS:"Feuille de soins CNOPS",Certificat:"Certificat médical",Lettre:"Lettre à un confrère",Assurance:"Feuille d'assurance"}[kind]||kind}</h2>
  <table><tr><td>Patient</td><td><b>${esc(isDemo()?p.name:p.name.replace(/^مثال — /,""))}</b></td></tr>
  <tr><td>Téléphone</td><td>${esc(p.phone||"")}</td></tr>
  <tr><td>Couverture</td><td>${esc(p.insurer||"")} — ${esc(p.insuranceNumber||"")}</td></tr>
  <tr><td>CIN</td><td>${esc(p.cin||"")}</td></tr>
  <tr><td>Date de naissance</td><td>${esc(p.birthDate||"")}</td></tr>
  <tr><td>Date</td><td>${today()}</td></tr>
  <tr><td>Acte / Détail</td><td style="height:90px"></td></tr>
  <tr><td>Montant</td><td></td></tr></table>
  <p><i>Modèle d'aide au remplissage — document non officiel, à compléter et signer par le praticien.</i></p>
  <div class="sig"><span>Signature du patient</span><span>Cachet et signature du praticien</span></div>
  <script>window.print()<\/script></body></html>`);
  w.document.close();
}
async function ocrPaper(input){
  const f=input.files[0]; if(!f) return;
  const msg=$("#ocr-msg"); msg.textContent="كنقرا الورقة…";
  try{
    if(!window.Tesseract){
      await new Promise((res,rej)=>{ const s=document.createElement("script");
        s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"; s.onload=res; s.onerror=rej; document.head.appendChild(s); });
    }
    const url=await fileToDataUrl(f,1600);
    const {data}=await Tesseract.recognize(url,"fra+ara");
    const text=data.text||"";
    const phone=(text.match(/(?:\+212|0)[6-7](?:[\s.-]?\d{2}){4}/)||[])[0];
    const cin=(text.match(/\b[A-Z]{1,2}\d{5,6}\b/)||[])[0];
    const ins=(text.match(/\b\d{9}\b/)||[])[0];
    const birth=(text.match(/\b(19|20)\d{2}[-/]\d{2}[-/]\d{2}\b/)||[])[0];
    if(phone) $("#pf-phone").value=phone.replace(/[\s.-]/g,"");
    if(cin) $("#pf-cin").value=cin;
    if(ins) $("#pf-insnum").value=ins;
    if(birth) $("#pf-birth").value=birth.replace(/\//g,"-");
    if(/CNOPS/i.test(text)) $("#pf-insurer").value="CNOPS";
    else if(/CNSS/i.test(text)) $("#pf-insurer").value="CNSS";
    const nameLine=text.split("\n").map(x=>x.trim()).filter(x=>/^[A-Za-zÀ-ÿ' -]{5,40}$/.test(x)&&x.split(" ").length>=2)[0];
    if(nameLine && !$("#pf-name").value) $("#pf-name").value=nameLine;
    msg.innerHTML="قرينا الورقة واقترحنا المعلومات لتحت — <b>راجع وصحح قبل ما تحفظ</b>.";
  }catch(e){
    msg.textContent="ما قدرناش نقراو الورقة (صورة ضعيفة ولا خط يد). عمر المعلومات بيدك.";
  }
}
function viewMessages(){
  const msgs=[...S.messages].sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));
  const myRole=S.account.role==="reception"?"reception":"doctor";
  return `<div class="card"><h2>الرسائل — الطبيب والسكرتيرة</h2>
    <div class="chatbox">${msgs.map(m=>`<div class="bubble ${m.role===myRole?"me":"them"}">
      <b>${esc(m.fromName)}</b><br>${esc(m.body)}
      <div class="muted" style="color:inherit;opacity:.75">${esc(String(m.createdAt||"").slice(11,16))} · ${m.isRead?"تقرات ✓ — محفوظة هنا":"جديدة"}
      ${!m.isRead&&m.role!==myRole?`<button class="small" onclick="readMsg('${m.id}')">OK</button>`:""}</div></div>`).join("")||`<p class="muted">ما كاينة حتى رسالة.</p>`}</div>
    <div class="row"><input id="msg-body" placeholder="كتب رسالة…" onkeydown="if(event.key==='Enter')sendMsg()">
    <button class="fix" onclick="sendMsg()">صيفط</button></div></div>`;
}
async function sendMsg(){
  const body=$("#msg-body").value.trim(); if(!body) return;
  const role=S.account.role==="reception"?"reception":"doctor";
  try{ await act("message","add",{fromName:S.account.displayName,role,body,createdAt:new Date().toISOString(),isRead:false}); }catch(e){ err(e); }
}
async function readMsg(id){
  const m=S.messages.find(x=>x.id===id);
  try{ await act("message","update",{...m,isRead:true}); }catch(e){ err(e); }
}

function viewMore(){
  const docs=S.documents.filter(d=>docFilter==="all"||d.kind===docFilter);
  const late=S.labOrders.filter(l=>!l.returnedDate&&l.expectedDate<today());
  const months=[...Array(6)].map((_,i)=>{ const d=new Date(); d.setMonth(d.getMonth()-(5-i)); return d.toISOString().slice(0,7); });
  const income=m=>S.payments.filter(p=>String(p.date).startsWith(m)).reduce((a,p)=>a+ +p.amount,0);
  const expense=m=>S.expenses.filter(p=>String(p.date).startsWith(m)).reduce((a,p)=>a+ +p.amount,0);
  const max=Math.max(1,...months.map(income));
  const tomorrow=S.appointments.filter(a=>a.date===addDays(today(),1)&&a.status==="scheduled");
  const t=today();
  const todayIncome=S.payments.filter(p=>p.date===t).reduce((a,p)=>a+ +p.amount,0);
  const todayCash=S.payments.filter(p=>p.date===t&&/Espèces|كاش/.test(p.method||"")).reduce((a,p)=>a+ +p.amount,0);
  const todayExp=S.expenses.filter(p=>p.date===t).reduce((a,p)=>a+ +p.amount,0);
  const expectedCash=todayCash-todayExp;
  const stock=S.stockItems||[];
  return `
  ${canFinance()?`<div class="card"><h2>الخلاص وسد الصندوق — اليوم</h2>
    <div class="grid"><div class="stat"><b>${money(todayIncome)}</b>مداخيل اليوم</div>
    <div class="stat"><b>${money(todayExp)}</b>مصاريف اليوم</div>
    <div class="stat"><b>${money(expectedCash)}</b>الكاش المنتظر في الصندوق</div></div>
    <div class="row"><input id="cc-counted" type="number" placeholder="الكاش المحسوب بيدك">
    <button class="fix" onclick="closeCash(${expectedCash},${todayIncome},${todayExp})">سد الصندوق</button></div>
    ${(S.cashClosures||[]).slice(0,5).map(x=>`<div class="item"><b>${esc(x.date)}</b> منتظر ${money(x.expectedCash)} · محسوب ${money(x.countedCash)} ·
      <span class="badge ${x.difference?"warn":"ok"}">الفرق ${money(x.difference)}</span> <span class="muted">${esc(x.closedBy||"")}</span></div>`).join("")}
    <button class="small ghost" onclick="expenseForm()">+ مصروف</button></div>`:""}
  ${S.account.role!=="reception"?`<div class="card"><h2>السطوك — المواد وتاريخ الصلاحية <button class="small" style="float:left" onclick="stockForm()">+ مادة</button></h2>
    ${stock.map(x=>{const expired=x.expiry&&x.expiry<t, soon=x.expiry&&x.expiry<=addDays(t,30), low=+x.qty<=+x.lowAt;
      return `<div class="item"><b>${esc(x.name)}</b> — بقا <b>${esc(x.qty)} ${esc(x.unit||"")}</b>
      ${expired?`<span class="badge warn">سالا الصلاحية ${esc(x.expiry)}</span>`:soon?`<span class="badge warn">الصلاحية قريبة ${esc(x.expiry)}</span>`:`<span class="badge ok">صلاحية ${esc(x.expiry||"—")}</span>`}
      ${low?`<span class="badge warn">قرب يسالي</span>`:""}
      <button class="small ghost" style="float:left" onclick="stockAdjust('${x.id}')">زيد/نقص</button></div>`}).join("")||`<p class="muted">ما كاينة حتى مادة.</p>`}</div>`:""}
  <div class="card"><h2>الوثائق والراديوات (${S.documents.length})</h2>
    <div class="row">${(canClinical()?[["all","الكل"],["radio","Radios"],["document","وثائق"],["lab","تحاليل"]]:[["all","الكل"],["document","وثائق"]]).map(([k,v])=>
      `<button class="small ${docFilter===k?"":"ghost"}" onclick="docFilter='${k}';render()">${v}</button>`).join("")}</div>
    <div class="docgrid" style="margin-top:10px">${docs.map(docFigure).join("")||`<p class="muted">خاوي</p>`}</div></div>
  <div class="card"><h2>تذكيرات واتساب — مواعيد غدا (${tomorrow.length})</h2>
    ${tomorrow.map(a=>`<div class="item"><b>${esc(a.patientName)}</b> <span class="muted">${esc(a.time)} · ${esc(a.type)}</span>
      ${a.phone?waBtn(a.phone,a.patientName,"السلام "+a.patientName+"، كنذكروك بالموعد ديالك غدا في "+S.clinic.name+" مع "+a.time+". مرحبا بيك","صيفط تذكير","btn small ghost","float:left"):""}</div>`).join("")||`<p class="muted">ما كاين حتى موعد غدا.</p>`}
    <p class="muted">التذكير كيتصيفط بيدك من واتساب، بلا خدمة مدفوعة.</p></div>
  <div class="card"><h2>العائلات <button class="small" style="float:left" onclick="familyForm()">+ عائلة</button></h2>
    ${S.families.map(f=>{const adv=S.payments.filter(p=>p.familyId===f.id).reduce((a,p)=>a+ +p.amount,0);
      const members=S.patients.filter(p=>p.familyId===f.id);
      return `<div class="item"><b>${esc(f.name)}</b><div class="muted">${members.map(m=>esc(m.name)).join("، ")||"حتى عضو"} · Avance: ${money(adv)}</div></div>`}).join("")||`<p class="muted">ما كاينة حتى عائلة.</p>`}</div>
  ${canClinical()?`<div class="card"><h2>المختبر / الشركاء ${late.length?`<span class="badge warn">${late.length} متأخر</span>`:""}
    <button class="small" style="float:left" onclick="labForm()">+ طلب</button></h2>
    ${S.labOrders.map(l=>`<div class="item"><b>${esc(l.title)}</b> <span class="badge ${!l.returnedDate&&l.expectedDate<today()?"warn":l.returnedDate?"ok":""}">${l.returnedDate?"رجع "+esc(l.returnedDate):"كينتظر — "+esc(l.expectedDate)}</span>
      <div class="muted">${esc(l.patientName||"")} · ${esc(l.partner||"")} · خرج ${esc(l.sentDate)} · ${money(l.cost)}</div>
      ${!l.returnedDate?`<button class="small ghost" onclick="labReturn('${l.id}')">تسجل الرجوع اليوم</button>`:""}</div>`).join("")||`<p class="muted">ما كاين حتى طلب.</p>`}</div>`:""}
  <div class="card"><h2>الإحصائيات — 6 أشهر</h2>
    <div class="grid"><div class="stat"><b>${money(months.reduce((a,m)=>a+income(m),0))}</b>المداخيل</div>
    <div class="stat"><b>${money(months.reduce((a,m)=>a+expense(m),0))}</b>المصاريف</div>
    <div class="stat"><b>${money(months.reduce((a,m)=>a+income(m)-expense(m),0))}</b>الربح الصافي</div>
    <div class="stat"><b>${S.patients.length}</b>المرضى</div></div>
    <div class="bar" style="margin:18px 0 26px">${months.map(m=>`<div style="height:${Math.max(4,income(m)/max*120)}px"><span>${m.slice(5)}</span></div>`).join("")}</div>
    ${canFinance()?`<button class="small ghost" onclick="expenseForm()">+ مصروف</button>`:""}
    ${S.expenses.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6).map(e=>`<div class="item">${esc(e.title)} <span class="muted">${esc(e.date)} · ${esc(e.category)}</span> <b style="float:left">${money(e.amount)}</b></div>`).join("")}</div>
  ${S.pending&&S.pending.length?`<div class="card"><h2>طلبات حسابات كتنتظر الموافقة</h2>
    ${S.pending.map(p=>`<div class="item"><b>${esc(p.clinic_name)}</b> <span class="muted">${esc(p.display_name)} · ${esc(SPECIALTIES[p.specialty]||p.specialty)}</span>
    <div class="row"><button class="small" onclick="approve(${p.id},true)">وافق</button>
    <button class="small danger" onclick="approve(${p.id},false)">رفض</button></div></div>`).join("")}</div>`:""}
  <div class="card"><h2>الفريق</h2>
    ${S.team.map(m=>`<div class="item"><b>${esc(m.display_name)}</b> <span class="badge">${esc(m.role)}</span> <span class="muted">${esc(m.username)}</span>
    ${S.account.role==="admin"&&m.id!==S.account.id?`<button class="small danger" style="float:left" onclick="if(confirm('تحذف هاد العضو ويتقطع وصولو؟'))teamRemove('${m.id}')">حذف</button>`:""}</div>`).join("")}
    ${S.account.role==="admin"?`<button class="small ghost" onclick="teamForm()">+ عضو فريق</button>
    <div style="margin-top:10px"><label>كود دخول لعضو فريق جديد (انت الأدمين، بلا ما ترجع لصاحب التطبيق)</label>
    <div class="row"><select id="tc-role"><option value="reception">استقبال / سكرتيرة</option><option value="doctor">طبيب(ة)</option><option value="assistant">مساعد</option><option value="admin">مدير</option></select>
    <button class="small" onclick="makeTeamCode()">صايب كود الفريق</button></div>
    <p class="muted">الكود صالح 15 دقيقة، كيستعمل مرة وحدة، وكيدخل العضو غير لعيادتك بالدور اللي اخترتي. صيفطو ليه وانت معاه على اتصال.</p>
    <div id="team-code-box"></div></div>`:""}</div>
  ${ownerCodeCard()}
  <div class="card"><h2>الإعدادات</h2>
    <label>اسم العيادة</label><input id="st-name" value="${esc(S.clinic.name)}">
    <label>التخصص</label><select id="st-spec">${Object.entries(SPECIALTIES).map(([k,v])=>`<option value="${k}" ${S.clinic.specialty===k?"selected":""}>${v}</option>`).join("")}</select>
    <label>اسم الطبيب(ة)</label><input id="st-doctor" value="${esc(S.clinic.doctorName||"")}">
    <label>الهاتف</label><input id="st-phone" value="${esc(S.clinic.phone||"")}">
    <label>العنوان</label><input id="st-address" value="${esc(S.clinic.address||"")}">
    <label>رابط تقييم Google</label><input id="st-google" value="${esc(S.clinic.googleReviewUrl||"")}">
    ${S.account.role==="admin"||isDemo()?`<button onclick="saveSettings()">حفظ الإعدادات${isDemo()?" — في المثال":""}</button>`:`<p class="muted">الإعدادات غير للمدير.</p>`}
    ${S.clinic.googleReviewUrl?`<div class="row" style="margin-top:8px"><a class="btn ghost" style="text-align:center" target="_blank" href="${esc(S.clinic.googleReviewUrl)}">فتح رابط تقييم Google</a>
    <button class="ghost" onclick="copyText(decodeURIComponent('${encArg(S.clinic.googleReviewUrl)}'))">نسخ الرابط</button></div>`:""}
    <hr>
    ${S.account.role==="admin"||isDemo()?`<div class="row"><button class="ghost" onclick="if(confirm('تحذف بيانات المثال؟'))act('patient','clearDemo',{})">حذف الأمثلة</button>
    <button class="ghost" onclick="act('patient','restoreDemo',{})">رجع الأمثلة</button></div>`:""}
    <p class="muted">بيانات صحية حساسة: كل عيادة كتشوف غير بياناتها، السكرتيرة ما كتشوفش التشخيص، وميساجات واتساب بلا مرض. القفل الأوتوماتيك بعد 10 دقائق خمول. قبل البيع الواسع خاص CNDP وقانون 09-08 وذكر مكان السيرفر — هادشي من بعد بقرار مول التطبيق.</p>
    ${["admin","doctor"].includes(S.account.role)?`<div class="row"><button class="ghost" onclick="downloadBackup()">نسخة احتياطية — نزل البيانات</button></div>
    <h3>سجل التدقيق — شكون شاف ولا بدل</h3>
    ${(S.auditLog||[]).slice(0,15).map(a=>`<div class="item"><b>${esc(a.actor)}</b> ${esc(a.action)} <span class="muted">${esc(a.kind)} · ${esc(a.label||"")} · ${esc(String(a.at||"").slice(0,16).replace("T"," "))}</span></div>`).join("")||`<p class="muted">خاوي</p>`}`:""}
    <button class="danger big" onclick="logout()">تسجيل الخروج</button></div>`;
}
async function closeCash(expected,income,expenses){
  const counted=+$("#cc-counted").value;
  if(!$("#cc-counted").value) return alert("دخل الكاش المحسوب بيدك");
  try{ await act("cashClosure","add",{date:today(),expectedCash:expected,countedCash:counted,difference:counted-expected,income,expenses,closedBy:S.account.displayName}); }catch(e){ err(e); }
}
function stockForm(){
  modal(`<h2>مادة جديدة في السطوك</h2><input id="sf-name" placeholder="الاسم">
  <div class="row"><input id="sf-qty" type="number" placeholder="الكمية"><input id="sf-unit" placeholder="الوحدة"></div>
  <label>تنبيه ملي توصل ل</label><input id="sf-low" type="number" value="2">
  <label>تاريخ الصلاحية</label><input id="sf-expiry" type="date">
  <div class="row"><button onclick="saveStock()">حفظ</button><button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
async function saveStock(){
  if(!$("#sf-name").value.trim()) return alert("كتب اسم المادة");
  try{ closeModal(); await act("stock","add",{name:$("#sf-name").value,qty:+$("#sf-qty").value||0,unit:$("#sf-unit").value,lowAt:+$("#sf-low").value||0,expiry:$("#sf-expiry").value}); }catch(e){ err(e); }
}
async function stockAdjust(id){
  const x=(S.stockItems||[]).find(i=>i.id===id); if(!x) return;
  const v=prompt("الكمية الجديدة ديال "+x.name+" ("+(x.unit||"")+")",x.qty); if(v===null) return;
  try{ await act("stock","update",{...x,qty:+v||0}); }catch(e){ err(e); }
}
async function downloadBackup(){
  try{
    const j=isDemo()
      ? {ok:true,exportedAt:new Date().toISOString(),clinic:S.clinic.name+" — مثال fake",
         data:Object.fromEntries(DEMO_COLLS.map(k=>[k,S[k]||[]]))}
      : await api({action:"backup"});
    const blob=new Blob([JSON.stringify(j,null,2)],{type:"application/json"});
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
    a.download="dalil-aliyada-backup-"+today()+".json"; a.click();
  }catch(e){ err(e); }
}
function familyForm(){
  modal(`<h2>عائلة جديدة</h2><input id="ff-name" placeholder="اسم العائلة"><input id="ff-phone" placeholder="الهاتف">
  <div class="row"><button onclick="act('family','add',{name:document.getElementById('ff-name').value,phone:document.getElementById('ff-phone').value}).then(closeModal)">حفظ</button>
  <button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function labForm(){
  modal(`<h2>طلب مختبر</h2><select id="lf-patient">${S.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select>
  <input id="lf-title" placeholder="شنو تصيفط؟ Prothèse, couronne…"><input id="lf-partner" placeholder="المختبر / الشريك">
  <input id="lf-cost" type="number" placeholder="الثمن"><label>تاريخ الرجوع المنتظر</label><input id="lf-exp" type="date" value="${addDays(today(),4)}">
  <div class="row"><button onclick="saveLab()">حفظ</button><button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
async function saveLab(){
  const p=patient($("#lf-patient").value);
  if(!p) return alert("زيد مريض هو اللول، عاد صايب طلب المختبر");
  try{ closeModal(); await act("lab","add",{patientId:p.id,patientName:p.name,title:$("#lf-title").value,partner:$("#lf-partner").value,cost:+$("#lf-cost").value||0,sentDate:today(),expectedDate:$("#lf-exp").value,returnedDate:""}); }catch(e){ err(e); }
}
async function labReturn(id){
  const l=S.labOrders.find(x=>x.id===id);
  try{ await act("lab","update",{...l,returnedDate:today()}); }catch(e){ err(e); }
}
function expenseForm(){
  modal(`<h2>مصروف جديد</h2><input id="ef-title" placeholder="العنوان">
  <select id="ef-cat"><option>Loyer</option><option>Salaires</option><option>Matériel</option><option>Autre</option></select>
  <input id="ef-amount" type="number" placeholder="المبلغ">
  <div class="row"><button onclick="act('expense','add',{title:document.getElementById('ef-title').value,category:document.getElementById('ef-cat').value,amount:+document.getElementById('ef-amount').value||0,date:today()}).then(closeModal).catch(err)">حفظ</button>
  <button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function teamForm(){
  modal(`<h2>عضو فريق جديد</h2><input id="tf-name" placeholder="الاسم"><input id="tf-user" placeholder="اسم المستخدم">
  <input id="tf-pass" type="password" placeholder="كلمة السر"><select id="tf-role"><option value="reception">استقبال / سكرتيرة</option>
  <option value="doctor">طبيب(ة)</option><option value="assistant">مساعد</option><option value="admin">مدير</option></select>
  <div class="row"><button onclick="teamAdd()">زيد العضو</button><button class="ghost" onclick="closeModal()">إلغاء</button></div>`);
}
async function teamAdd(){
  try{
    if(isDemo()){
      const name=$("#tf-name").value.trim(), user=$("#tf-user").value.trim();
      if(!name||!user||$("#tf-pass").value.length<8) return alert("عمر الاسم واسم المستخدم وكلمة سر 8 حروف على الأقل");
      if(S.team.some(m=>m.username===user)) return alert("اسم المستخدم مستعمل");
      S.team=[...S.team,{id:"demo-team-"+Date.now(),username:user,display_name:"مثال — "+name,role:$("#tf-role").value,status:"approved"}];
      closeModal(); render(); toast("تزاد العضو في المثال ✓ — حتى حساب حقيقي ما تصايب","ok"); return;
    }
    S=await api({action:"teamadd",displayName:$("#tf-name").value,username:$("#tf-user").value,password:$("#tf-pass").value,role:$("#tf-role").value}); closeModal(); render();
  }catch(e){ err(e); }
}
let teamCodeTimer=null;
async function makeTeamCode(){
  try{
    const j=isDemo()
      ? {code:"FT-DEMO-"+Math.random().toString(36).slice(2,6).toUpperCase()+"-FAKE",expiresInSeconds:900}
      : await api({action:"teamcode",role:$("#tc-role").value});
    let left=j.expiresInSeconds||900;
    const msg=(isDemo()?"مثال fake — ":"")+"السلام، هادا كود دخول الفريق ديال العيادة: "+j.code+" — صالح 15 دقيقة، عمر المعلومات هي اللولة ودخلو في الآخر.";
    $("#team-code-box").innerHTML=`<p style="text-align:center;font-size:24px;font-weight:bold" dir="ltr">${esc(j.code)}</p>
    <p class="muted" style="text-align:center" id="team-code-count"></p>
    <div class="row"><button class="ghost" onclick="copyText('${j.code}')">نسخ الكود</button>
    <a class="btn ghost" style="text-align:center" target="_blank" href="https://wa.me/?text=${encodeURIComponent(msg)}">صيفط في واتساب</a></div>`;
    clearInterval(teamCodeTimer);
    const tick=()=>{const el=$("#team-code-count"); if(!el){clearInterval(teamCodeTimer);return;}
      el.textContent=left>0?("الكود كيسالي في "+Math.floor(left/60)+":"+String(left%60).padStart(2,"0")+" — صيفطو دابا"):"سالى هاد الكود، صايب كود جديد";
      if(left--<=0)clearInterval(teamCodeTimer);};
    tick(); teamCodeTimer=setInterval(tick,1000);
  }catch(e){ err(e); }
}
async function joinTeam(){
  try{
    const j=await api({action:"jointeam",displayName:$("#jt-name").value,username:$("#jt-user").value,password:$("#jt-pass").value,teamCode:$("#jt-code").value});
    token=j.token; localStorage.setItem("iyada-token",token); S=j; render();
  }catch(e){ loginView(e.message); }
}
async function teamRemove(id){
  try{
    if(isDemo()){ S.team=S.team.filter(m=>String(m.id)!==String(id)); render(); toast("تحذف العضو من المثال ✓","ok"); return; }
    S=await api({action:"teamremove",accountId:+id}); render();
  }catch(e){ err(e); }
}
async function approve(id,ok){
  try{
    if(isDemo()){ S.pending=(S.pending||[]).filter(p=>String(p.id)!==String(id)); render();
      toast(ok?"توافق على الطلب في المثال ✓":"ترفض الطلب في المثال ✓","ok"); return; }
    S=await api({action:"approve",accountId:id,approve:ok}); render();
  }catch(e){ err(e); }
}
async function saveSettings(){
  try{
    const vals={name:$("#st-name").value,specialty:$("#st-spec").value,doctorName:$("#st-doctor").value,phone:$("#st-phone").value,address:$("#st-address").value,googleReviewUrl:$("#st-google").value};
    if(vals.googleReviewUrl&&!/^https:\/\//i.test(vals.googleReviewUrl)) return alert("رابط Google خاصو يبدا بـhttps");
    if(isDemo()){ Object.assign(S.clinic,vals); render(); toast("تحفظات الإعدادات في المثال ✓","ok"); return; }
    S=await api({action:"settings",...vals}); render(); alert("تحفظات الإعدادات");
  }catch(e){ err(e); }
}

// ---------- نظام النوبة QR ----------
// المريض كيسكاني QR ديال العيادة، كياخد نمرة، وكيتبع في تيليفونو شحال قبلو.
// التلفاز في قاعة الانتظار كيعرض النمرة الحالية بصوت. الصفحات العامة فيها غير النمر.
function queueUrl(kind){
  const tok=isDemo()?"demo":(S.clinic.queueToken||"");
  return location.origin+location.pathname+"?"+kind+"="+tok;
}
function qrSvg(text){
  try{ const qr=qrcode(0,"M"); qr.addData(text); qr.make();
    return qr.createSvgTag({cellSize:6,margin:12,scalable:true});
  }catch(e){ return '<p class="muted">ما قدرناش نصايبو QR</p>'; }
}
function demoQueueRecalc(){
  const t=S.queue.tickets||[];
  const called=t.find(x=>x.status==="called");
  const waiting=t.filter(x=>x.status==="waiting");
  S.queue.current=called?called.number:null;
  S.queue.waiting=waiting.length;
  S.queue.next=waiting.slice(0,5).map(x=>x.number);
}
function queueCard(){
  const q=S.queue||{current:null,waiting:0,next:[],avgMinutes:15,tickets:[]};
  const waiting=(q.tickets||[]).filter(t=>t.status==="waiting");
  const called=(q.tickets||[]).find(t=>t.status==="called");
  return `<div class="card queue-card"><h2>نظام النوبة QR${isDemo()?" — مثال fake":""}</h2>
    <div class="queue-now"><div><small>النمرة الحالية</small><b>${q.current??"—"}</b></div>
    <div><small>كيتناو</small><b>${q.waiting||0}</b></div>
    <div><small>الوقت التقريبي لكل واحد</small><b>${q.avgMinutes||15} دقيقة</b></div></div>
    <div class="row"><button class="big" style="flex:2" onclick="queueCallNext()">عيط للجاي${waiting.length?" — نمرة "+waiting[0].number:""}</button>
    ${called?`<button class="ghost" onclick="queueFinish()">سالا نمرة ${called.number}</button>`:""}</div>
    ${waiting.length?waiting.map(t=>`<div class="item"><b>نمرة ${t.number}</b> <span class="badge warn">كيتنى</span>
      <button class="small danger" style="float:left" onclick="if(confirm('تلغي نمرة ${t.number}؟'))queueCancel('${t.id}')">إلغاء</button></div>`).join("")
      :`<p class="muted">حتى نمرة ما كتنى دابا. المريض يسكاني QR وياخد نمرتو.</p>`}
    <div class="queue-qr"><div class="qr-box">${qrSvg(queueUrl("queue"))}</div>
      <div><b>QR ديال المرضى</b><p class="muted">علّقو في الاستقبال: المريض يسكان، ياخد نمرة، ويتبع نوبتو في تيليفونو.</p>
      <div class="row"><button class="small" onclick="queuePoster()">طبع ملصق QR</button>
      <button class="small ghost" onclick="copyText(queueUrl('queue'))">نسخ رابط المرضى</button></div>
      <div class="row"><a class="btn small ghost" target="_blank" href="${esc(queueUrl("tv"))}">فتح صفحة التلفاز</a>
      <button class="small ghost" onclick="copyText(queueUrl('tv'))">نسخ رابط التلفاز</button></div>
      <p class="muted">التلفاز: افتح رابط التلفاز في متصفح التلفاز ولا بوكس Android، وفعّل الصوت مرة وحدة.</p>
      ${S.account.role==="admin"?`<button class="small ghost" onclick="if(confirm('تبدل رابط النوبة؟ QR القديم غادي يوقف ويخصك تطبع واحد جديد.'))queueRotate()">بدل رابط النوبة</button>`:""}
      </div></div></div>`;
}
async function queueAction(action,extra){
  if(isDemo()){
    const t=S.queue.tickets;
    if(action==="queuecallnext"){
      const cur=t.find(x=>x.status==="called"); if(cur)cur.status="done";
      const nxt=t.find(x=>x.status==="waiting");
      if(nxt){nxt.status="called";nxt.calledAt=new Date().toISOString();}
      else if(!cur){ toast("حتى نمرة ما كتنى في المثال","bad"); return; }
    }else if(action==="queuefinish"){
      const cur=t.find(x=>x.status==="called"); if(cur)cur.status="done";
    }else if(action==="queuecancel"){
      const x=t.find(y=>String(y.id)===String(extra.ticketId)); if(x)x.status="cancelled";
    }else if(action==="queuerotate"){
      toast("في المثال الرابط ما كيتبدلش — في العيادة الحقيقية كيتصايب رابط جديد وQR القديم كيوقف","ok"); return;
    }
    demoQueueRecalc(); render(false,true); toast("تسجل في المثال ✓","ok"); return;
  }
  try{ S=await api({action,...(extra||{})}); render(false,true); toast("تسجل ✓","ok"); }
  catch(e){ err(e); }
}
const queueCallNext=()=>queueAction("queuecallnext");
const queueFinish=()=>queueAction("queuefinish");
const queueCancel=id=>queueAction("queuecancel",{ticketId:id});
const queueRotate=()=>queueAction("queuerotate");
function queuePoster(){
  const url=queueUrl("queue");
  modal(`<h2>ملصق QR — علّقو في الاستقبال</h2>
    <div class="poster"><div class="qr-box big-qr">${qrSvg(url)}</div>
    <h3>${esc(S.clinic.name)}</h3><p>سكاني وخد نمرة النوبة ديالك، وتبعها في تيليفونك</p></div>
    <div class="row"><button onclick="printQueuePoster()">طبع الملصق</button>
    <button class="ghost" onclick="closeModal()">سد</button></div>`);
}
function printQueuePoster(){
  const w=window.open("","_blank");
  if(!w){ alert("المتصفح حبس النافذة — سمح بالنوافذ وعاود"); return; }
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>نوبة — ${esc(S.clinic.name)}</title>
    <style>body{font-family:system-ui,Tahoma,sans-serif;text-align:center;padding:40px;color:#04150f}
    svg{width:420px;height:420px}h1{font-size:44px}p{font-size:26px}</style></head><body>
    <h1>${esc(S.clinic.name)}</h1>${qrSvg(queueUrl("queue"))}
    <p>سكاني وخد نمرة النوبة ديالك، وتبعها في تيليفونك</p>
    <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

// ----- الصفحات العامة: تيليفون المريض + تلفاز الانتظار -----
const urlParams=new URLSearchParams(location.search);
const pubQueueToken=urlParams.get("queue"), pubTvToken=urlParams.get("tv");
let pubTimer=null, tvSound=false, lastTvCurrent=undefined, alertedTicket="";
async function pubApi(body){
  const r=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({ok:false,error:"خطأ في الاتصال"}));
  if(!j.ok) throw new Error(j.error||"وقع مشكل");
  return j;
}
function beep(times){
  try{
    const ctx=beep.ctx||(beep.ctx=new (window.AudioContext||window.webkitAudioContext)());
    for(let i=0;i<(times||1);i++){
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=880; o.connect(g); g.connect(ctx.destination);
      const t=ctx.currentTime+i*0.35;
      g.gain.setValueAtTime(0.001,t); g.gain.exponentialRampToValueAtTime(0.4,t+0.03);
      g.gain.exponentialRampToValueAtTime(0.001,t+0.28);
      o.start(t); o.stop(t+0.3);
    }
  }catch(e){}
}
// ديمو عام محلي: نمر fake كتقدم بوحدها باش التجربة تبان خدامة بلا سيرفر
function demoPub(){
  let d=null;
  try{ d=JSON.parse(localStorage.getItem("iyada-demo-queue")||"null"); }catch(e){}
  if(!d||Date.now()-d.at>2*3600*1000) d={current:3,seq:7,mine:null,at:Date.now(),stepAt:Date.now()};
  while(Date.now()-d.stepAt>25000 && d.current<d.seq){ d.current++; d.stepAt+=25000; }
  localStorage.setItem("iyada-demo-queue",JSON.stringify(d));
  return d;
}
function demoPubState(){
  const d=demoPub();
  const waiting=Math.max(0,d.seq-d.current);
  let ticket=null;
  if(d.mine){
    const status=d.mine<d.current?"done":d.mine===d.current?"called":"waiting";
    const ahead=status==="waiting"?d.mine-d.current:0;
    ticket={number:d.mine,status,ahead,etaMinutes:ahead*15};
  }
  return {ok:true,clinicName:"عيادة مثال — للتجربة",current:d.current,waiting,
    next:Array.from({length:Math.min(5,waiting)},(_,i)=>d.current+1+i),avgMinutes:15,ticket,demo:true};
}
function patientView(){
  $("#app").innerHTML=`<main><div class="pub-wrap" id="pub-box">
    <p class="muted">كنحمل النوبة…</p></div></main>`;
  const load=async()=>{
    try{
      let st;
      if(pubQueueToken==="demo") st=demoPubState();
      else{
        const saved=localStorage.getItem("iyada-ticket-"+pubQueueToken)||"";
        st=await pubApi({action:"queuestate",queueToken:pubQueueToken,ticketToken:saved});
        if(saved&&!st.ticket) localStorage.removeItem("iyada-ticket-"+pubQueueToken);
      }
      renderPatient(st);
    }catch(e){
      $("#pub-box").innerHTML=`<div class="card"><h2>النوبة</h2><div class="err">${esc(e.message)}</div>
      <button class="big" onclick="location.reload()">عاود المحاولة</button></div>`;
    }
  };
  load(); pubTimer=setInterval(load,5000);
}
function renderPatient(st){
  const t=st.ticket;
  let alertHtml="";
  if(t&&t.status==="called"){
    alertHtml=`<div class="queue-alert">نوبتك دابا — تفضل بالدخول</div>`;
    if(alertedTicket!=="called-"+t.number){ alertedTicket="called-"+t.number; beep(3); if(navigator.vibrate)navigator.vibrate([300,150,300]); }
  }else if(t&&t.status==="waiting"&&t.ahead<=1){
    alertHtml=`<div class="queue-alert soon">قربات نوبتك — بقى قريب من قاعة الانتظار</div>`;
    if(alertedTicket!=="soon-"+t.number){ alertedTicket="soon-"+t.number; beep(2); if(navigator.vibrate)navigator.vibrate(300); }
  }
  $("#pub-box").innerHTML=`
    <img class="pub-logo" src="icon-512.png" alt="">
    <h1>${esc(st.clinicName||"العيادة")}</h1>
    ${st.demo?`<span class="demo-pill">مثال — بيانات للتجربة فقط</span>`:""}
    ${alertHtml}
    ${t?`<div class="card pub-card"><small>نمرتك</small><div class="big-number">${t.number}</div>
      ${t.status==="called"?`<p class="pub-status ok">تعيط ليك — دخل من فضلك</p>`
        :t.status==="done"?`<p class="pub-status">سالات نوبتك. إلا ما دخلتيش، سول الاستقبال.</p>
          <button class="big ghost" onclick="forgetTicket()">خد نمرة جديدة</button>`
        :`<p class="pub-status">${t.ahead===0?"انت الجاي":t.ahead===1?"بقى واحد قبلك":"بقاو "+t.ahead+" قبلك"}</p>
          <p class="muted">الوقت التقريبي: حوالي ${t.etaMinutes} دقيقة</p>`}
      </div>`
    :`<div class="card pub-card"><p>خد نمرة النوبة ديالك وتبعها هنا في تيليفونك، بلا ما تبقى واقف في الصف.</p>
      <button class="big" onclick="takeTicket()">خد نمرة</button></div>`}
    <div class="card pub-card"><small>النمرة الحالية في العيادة</small>
      <div class="current-number">${st.current??"—"}</div>
      <p class="muted">كيتناو دابا: ${st.waiting}${st.next&&st.next.length?" · الجايين: "+st.next.join("، "):""}</p>
      <p class="muted">الصفحة كتتحدث بوحدها. خليها محلولة باش يوصلك التنبيه ملي تقرب نوبتك.</p></div>`;
}
function forgetTicket(){
  if(pubQueueToken==="demo"){
    const d=demoPub(); d.mine=null; localStorage.setItem("iyada-demo-queue",JSON.stringify(d));
  }else localStorage.removeItem("iyada-ticket-"+pubQueueToken);
  alertedTicket=""; location.reload();
}
async function takeTicket(){
  try{
    beep(1);
    if(pubQueueToken==="demo"){
      const d=demoPub(); d.seq++; d.mine=d.seq;
      localStorage.setItem("iyada-demo-queue",JSON.stringify(d));
      renderPatient(demoPubState()); return;
    }
    const st=await pubApi({action:"queuetake",queueToken:pubQueueToken});
    localStorage.setItem("iyada-ticket-"+pubQueueToken,st.ticketToken);
    renderPatient(st);
  }catch(e){ alert(e.message); }
}
function tvView(){
  $("#app").innerHTML=`<main><div class="tv-wrap" id="tv-box">
    <p class="muted">كنحمل قاعة الانتظار…</p></div></main>`;
  const load=async()=>{
    try{
      const st=pubTvToken==="demo"?demoPubState()
        :await pubApi({action:"queuestate",queueToken:pubTvToken});
      renderTv(st);
    }catch(e){
      $("#tv-box").innerHTML=`<div class="card"><h2>قاعة الانتظار</h2><div class="err">${esc(e.message)}</div>
      <button class="big" onclick="location.reload()">عاود المحاولة</button></div>`;
    }
  };
  load(); pubTimer=setInterval(load,4000);
}
function renderTv(st){
  $("#tv-box").innerHTML=`
    <div class="tv-head"><img src="icon-512.png" alt=""><div>
      <h1>${esc(st.clinicName||"العيادة")}</h1><p>قاعة الانتظار${st.demo?" — مثال fake":""}</p></div>
      <button class="ghost" onclick="enableTvSound()">${tvSound?"الصوت خدام":"فعّل الصوت"}</button></div>
    <div class="tv-current"><small>النمرة الحالية</small>
      <div class="tv-number">${st.current??"—"}</div>
      <p>${st.current?"تفضل بالدخول":"حتى نمرة ما تعيط ليها دابا"}</p></div>
    <div class="tv-next"><span>الجايين:</span>
      ${st.next&&st.next.length?st.next.map(n=>`<b>${n}</b>`).join(""):`<span class="muted">حتى واحد ما كيتنى</span>`}</div>`;
  if(lastTvCurrent!==undefined&&st.current&&st.current!==lastTvCurrent&&tvSound){
    beep(2);
    try{
      const u=new SpeechSynthesisUtterance("النمرة "+st.current+"، تفضل بالدخول");
      u.lang="ar-MA"; speechSynthesis.cancel(); speechSynthesis.speak(u);
    }catch(e){}
  }
  lastTvCurrent=st.current;
}
function enableTvSound(){ tvSound=true; beep(1); tvViewRefresh(); }
function tvViewRefresh(){ const b=$("#tv-box button"); if(b)b.textContent="الصوت خدام"; }

function render(keepFocus,preserveScroll){
  if(!S){ loginView(); return; }
  const scrollY=preserveScroll?window.scrollY:0;
  const unread=S.messages.filter(m=>!m.isRead&&m.role!==(S.account.role==="reception"?"reception":"doctor")).length;
  const views={today:viewToday,calendar:viewCalendar,patients:viewPatients,messages:viewMessages,more:viewMore};
  $("#app").innerHTML = `
  <header>
    <div class="brand"><img src="icon-192.png?v=1.8" alt="">
      <div class="brand-tx"><h1>${esc(S.clinic.name)}</h1><small>${esc(SPECIALTIES[S.clinic.specialty]||"")} · متابعة دقيقة</small></div></div>
    <div class="head-actions">
      <button class="bell-btn" aria-label="الرسائل" onclick="tab='messages';render()">${icon("bell")}${unread?`<span class="dot">${unread}</span>`:""}</button>
      <button class="avatar-btn" aria-label="حسابي" onclick="tab='more';render()">${esc(String(S.clinic.doctorName||S.account.displayName||"؟").trim().charAt(0))}</button>
    </div>
  </header>
  <main class="view-${tab}">${views[tab]()}</main>
  <nav><div class="side-brand desktop-only"><img src="icon-192.png?v=1.8" alt=""><div><b>${esc(S.clinic.name)}</b><small>BARON CLINIC</small></div></div>${[["today","الرئيسية","home"],["calendar","المواعيد","calendar"],["patients","الملفات","folder"],["messages","الرسائل","chat"],["more","حسابي","user"]].map(([k,v,ic])=>
    `<button class="${tab===k?"on":""}" onclick="tab='${k}';render()">${icon(ic)}<span>${v}</span>${k==="messages"&&unread?`<span class="dot">${unread}</span>`:""}</button>`).join("")}</nav>`;
  if(preserveScroll) window.scrollTo(0,scrollY);
  if(keepFocus){ const inp=document.querySelector("main input"); if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length,inp.value.length); } }
}
let idleTimer=null;
function armLock(){
  clearTimeout(idleTimer);
  idleTimer=setTimeout(()=>{
    if(!S) return;
    modal(`<h2>تقفل التطبيق</h2><p class="muted">قفل أوتوماتيك بعد 10 دقائق بلا خدمة، لحماية معلومات المرضى.</p>
    <button class="big" onclick="closeModal();armLock()">حل القفل وكمل</button>
    <button class="big ghost" onclick="logout()">تسجيل الخروج</button>`);
  },10*60*1000);
}
["click","keydown","touchstart"].forEach(ev=>document.addEventListener(ev,()=>{ if(S) armLock(); },{passive:true}));
(async()=>{
  if(pubQueueToken){ patientView(); return; }
  if(pubTvToken){ tvView(); return; }
  setInterval(async()=>{
    if(!S||isDemo()||tab!=="today"||document.hidden) return;
    if(document.querySelector("#modal .overlay")) return;
    const f=document.activeElement;
    if(f&&["INPUT","TEXTAREA","SELECT"].includes(f.tagName)) return;
    try{ S=await api({action:"getstate"}); render(false,true); }catch(e){}
  },20000);
  if(token){
    try{ S=await api({action:"getstate"}); captureDemoSeed(); render(); armLock(); return; }
    catch(e){ token=""; localStorage.removeItem("iyada-token"); }
  }
  loginView();
})();
