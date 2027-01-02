"use strict";
// فحوص الديزاين 2.1 كوبي الصورة — ثابتة، بلا قاعدة بيانات وبلا أسرار
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "public/style.css"), "utf8");
const api = fs.readFileSync(path.join(root, "api/index.js"), "utf8");
const version = JSON.parse(fs.readFileSync(path.join(root, "public/version.json"), "utf8"));
let n = 0; const ok = (cond, msg) => { assert(cond, msg); n++; };

// التصميم بالحرف
for (const s of ["شنو عندك", "اليوم؟", "مواعيد اليوم", "مرضى كيتسناو", "حجوزات جديدة",
  "المواعيد والحجز", "ملفات المرضى", "الرسائل والواتساب", "الموعد الجاي", "زيد موعد جديد",
  "الرئيسية", "المواعيد", "الملفات", "الرسائل", "حسابي"])
  ok(app.includes(s), "ناقص: " + s);
ok(css.includes("#04150f") && css.includes("#d9a441"), "أخضر غامق + ذهبي");
ok(app.includes("ICON_PATHS") && app.includes("<svg"), "أيقونات SVG ذهبية");
ok(!/[\u{1F300}-\u{1FAFF}]/u.test(app), "حتى إيموجي ما كاين");
ok(!app.includes(">Messages<") && !app.includes("Messages —"), "الواجهة بالدارجة");

// أرقام حقيقية من الداطا، ماشي مخترعة
ok(app.includes("list.length") && app.includes("waiting.length") && app.includes("pending.length"), "البطاقات من الداطا");
ok(app.includes("S.patients.length"), "عدد المرضى حقيقي");

// «مثال» غير في العينة
ok(app.includes('S.clinic.isDemo?`<span class="demo-pill">مثال'), "شارة مثال مشروطة بالعينة");

// حتى خدمة ما نقصات
for (const v of ["viewToday", "viewCalendar", "viewPatients", "viewMessages", "viewMore",
  "ownerCodeCard", "downloadBackup", "apptForm", "patientForm"])
  ok(app.includes("function " + v), "خدمة ناقصة: " + v);

// فصل الأدوار: السكرتيرة بلا تشخيص (خادم + واجهة)
ok(api.includes('role === "reception"') && api.includes("d.consultations = []"), "الخادم كيحجب الكشوفات على الاستقبال");
ok(app.includes("التشخيص محجوب"), "الواجهة كتوضح الحجب");

// كود التفعيل 15 دقيقة
ok(api.includes("15*60") && app.includes("15 دقيقة"), "كود التفعيل 15 دقيقة");

// النسخة والأيقونات
ok(version.versionName === "2.5.1" && version.versionCode === 12, "نسخة 2.5.1 بـversionCode 12");
// واجهة البيسي ≥1024: سايدبار + جداول واسعة، الموبايل ما تبدلش
ok(css.includes("@media (min-width:1024px)"), "بريكبوينت البيسي");
ok(css.includes("flex-direction:column") && css.includes("width:248px"), "سايدبار في الجنب");
ok(css.includes(".desktop-only{display:none}") && css.includes(".mobile-only{display:none}"), "تبديل موبايل/بيسي");
ok(app.includes("agenda-tbl") && app.includes("patients-tbl"), "جداول الأجندة والمرضى");
ok(app.includes('class="view-${tab}"'), "شبكة لوحة القيادة في البيسي");
for (const x of ["desk-dash","desk-search","desk-stats","doc-cols","desk-wait","desk-patients","side-brand"])
  ok(app.includes(x) && css.includes("."+x), "تركيبة صورة البيسي ناقصة: "+x);
for (const s of ["avatar-btn","next-avatar","service-side","head-actions"]) ok(app.includes(s), "تركيبة الصورة ناقصة: "+s);
ok(css.includes(".cta-plus{position:absolute"), "زر ذهبي بدائرة + بحال الصورة");
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png"])
  ok(fs.existsSync(path.join(root, "public", f)), "أيقونة موجودة: " + f);

// قاعدة الديمو: كل زر خدام fake، والحفظ محلي فقط بلا سيرفر
for (const x of ["isDemo","demoAct","captureDemoSeed","demoWa","BC-DEMO-","FT-DEMO-","تسجل في المثال"])
  ok(app.includes(x), "قاعدة الديمو ناقصة: "+x);
ok(app.includes("if(isDemo()){ demoAct(kind,op,item); return; }"), "حفظ الديمو محلي، ما كيوصلش للسيرفر");
ok(app.includes('isDemo()&&S.account.role==="admin"'), "بطاقة كود التفعيل باينة fake في المثال");
ok(!app.includes("غير للعرض"), "حتى رسالة غير للعرض ما كاينة");
ok(app.includes("canClinical()?`<h3>Radios") && app.includes('S.account.role!=="reception"?`<button class="small danger"'),
   "أزرار ممنوعة على السكرتيرة مخبية ماشي ميتة");
ok(api.includes("application\\/pdf"), "رفع PDF مسموح ماشي ميت");


// نظام النوبة QR
for (const x of ["queueCard","queueCallNext","patientView","tvView","takeTicket","queuePoster","نظام النوبة QR","عيط للجاي","صفحة التلفاز","قربات نوبتك"])
  ok(app.includes(x), "النوبة ناقصة: "+x);
ok(fs.existsSync(path.join(root,"public","qrcode.min.js")), "مكتبة QR موجودة");
ok(fs.readFileSync(path.join(root,"public","index.html"),"utf8").includes("qrcode.min.js"), "QR محملة في الصفحة");
ok(api.includes("queue_tickets") && api.includes("clinicByQueueToken"), "خادم النوبة موجود");
ok(api.includes("Africa/Casablanca"), "نهار النوبة بتوقيت المغرب");
ok(css.includes(".tv-number") && css.includes(".big-number") && css.includes(".queue-alert"), "ستايل النوبة والتلفاز");

console.log("design-tests: " + n + "/" + n + " passed");
