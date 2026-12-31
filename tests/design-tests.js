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

// كود التفعيل باقي دقيقة وحدة
ok(/60/.test(api) && app.includes("دقيقة وحدة"), "كود التفعيل دقيقة");

// النسخة والأيقونات
ok(version.versionName === "2.1" && version.versionCode === 10, "نسخة 2.1 بلا تبديل versionCode");
for (const s of ["avatar-btn","next-avatar","service-side","head-actions"]) ok(app.includes(s), "تركيبة الصورة ناقصة: "+s);
ok(css.includes(".cta-plus{position:absolute"), "زر ذهبي بدائرة + بحال الصورة");
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png"])
  ok(fs.existsSync(path.join(root, "public", f)), "أيقونة موجودة: " + f);

console.log("design-tests: " + n + "/" + n + " passed");
