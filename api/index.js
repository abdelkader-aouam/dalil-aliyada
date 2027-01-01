// دليل العيادة — API مستقلة. البيانات في Neon (DATABASE_URL في env فقط).
// كل عيادة بياناتها معزولة: clinic_data صف واحد لكل عيادة، والحساب مربوط بعيادته.
// تصايب عيادة حقيقية خاصو كود تفعيل من عند صاحب التطبيق (OWNER_SECRET في env):
// كود جديد كل مرة، كيسالي من بعد 15 دقيقة، الجديد كيلغي القديم اللي ما تستعملش، واستعمال مرة وحدة.
// وضع العينة (demologin ببيانات مثال) كيبقى مفتوح للتجربة.
const crypto = require("crypto");
let sqlClient = null;
async function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");
  if (!sqlClient) {
    const { neon } = await import("@neondatabase/serverless");
    sqlClient = neon(process.env.DATABASE_URL);
  }
  return sqlClient;
}
const hash = (p, salt) => crypto.createHash("sha256").update(salt + ":" + p).digest("hex");
const hashPassword = (p, salt) => "scrypt$" + crypto.scryptSync(String(p||""), salt, 64).toString("hex");
const verifyPassword = (p, salt, stored) => {
  const expected = String(stored||"").startsWith("scrypt$") ? hashPassword(p,salt) : hash(p,salt);
  const a=Buffer.from(expected), b=Buffer.from(String(stored||""));
  return a.length===b.length && crypto.timingSafeEqual(a,b);
};
const tokenHash = t => crypto.createHash("sha256").update(String(t||"")).digest("hex");
const ACTIVATION_TTL_SECONDS = 15*60;
const hashCode = c => crypto.createHash("sha256").update("clinique:" + String(c || "").trim().toUpperCase()).digest("hex");
function isOwner(req) {
  const secret = process.env.OWNER_SECRET || "";
  const given = String((req.headers && req.headers["x-owner-secret"]) || "");
  if (!secret || !given || given.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// صاحب التطبيق: المدير العام (أول حساب حقيقي)، ولا الحساب اللي سميتو في OWNER_USERNAME في env.
// حساب العينة (demo) عمرو ما يكون صاحب التطبيق.
const isAppOwner = a => !!a && !a.is_demo && (!!a.is_global_admin ||
  (!!process.env.OWNER_USERNAME && String(a.username||"").toLowerCase() === String(process.env.OWNER_USERNAME).trim().toLowerCase()));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

function radioSvg(label, kind) {
  const teeth = Array.from({length: 16}, (_, i) => `<rect x="${30 + i * 34}" y="${kind === "pano" ? 120 : 90}" width="26" height="${kind === "pano" ? 70 : 90}" rx="10" fill="#dfe9ec" stroke="#8fb6bf"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><rect width="600" height="360" fill="#10222b"/><text x="24" y="40" fill="#9fd8e0" font-family="sans-serif" font-size="22">${label} — مثال fake</text>${teeth}<circle cx="300" cy="250" r="55" fill="none" stroke="#5b8a96" stroke-width="3"/></svg>`;
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}
function docSvg(title, lines) {
  const rows = lines.map((l, i) => `<text x="560" y="${120 + i * 42}" fill="#234" font-family="sans-serif" font-size="24" text-anchor="end">${l}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="760"><rect width="600" height="760" fill="#fff"/><rect width="600" height="70" fill="#0e7c86"/><text x="560" y="45" fill="#fff" font-family="sans-serif" font-size="28" text-anchor="end">${title} — مثال fake</text>${rows}</svg>`;
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}

function seedData() {
  const t = today();
  const names = ["سارة بنعمر","يوسف بنعمر","خديجة العلوي","عمر العلوي","مريم الإدريسي","حسن الإدريسي","فاطمة الزهراء بناني","كريم التازي","نادية الرامي","سفيان الوزاني","ليلى الحجامي","أيوب الشرقاوي","هند بنسعيد","طارق المزوار"];
  const insurers = ["CNSS","AMO","CNSS","CNOPS","AMO","بدون تغطية","CNSS","خاصة","CNOPS","CNSS","بدون تغطية","AMO","CNOPS","CNSS"];
  const families = [
    { id: "fam1", name: "مثال — عائلة بنعمر", phone: "0610000001" },
    { id: "fam2", name: "مثال — عائلة العلوي", phone: "0610000002" },
    { id: "fam3", name: "مثال — عائلة الإدريسي", phone: "0610000003" },
  ];
  const patients = names.map((n, i) => ({
    id: "p" + (i + 1), name: "مثال — " + n, phone: "0610" + String(100000 + i * 11111).slice(0, 6),
    insurer: insurers[i], insuranceNumber: insurers[i] === "بدون تغطية" ? "" : String(123456789 + i * 11111111),
    cin: "AB" + (100000 + i * 12345), birthDate: (1978 + i) + "-0" + ((i % 9) + 1) + "-15",
    allergies: i % 4 === 0 ? "Pénicilline" : i % 5 === 0 ? "Aspirine" : "",
    chronic: i % 3 === 0 ? "السكري — مثال" : i % 4 === 1 ? "ارتفاع الضغط — مثال" : "",
    medications: i % 3 === 0 ? "Metformine — مثال" : i % 4 === 1 ? "Amlodipine — مثال" : "",
    pregnant: i === 4,
    notes: "ملف مثال fake للتجربة", familyId: i < 2 ? "fam1" : i < 4 ? "fam2" : i < 6 ? "fam3" : "",
    teeth: i === 0 ? { "16": "treated", "36": "missing", "46": "crown" } : {}, isDemo: true,
  }));
  const types = ["Consultation","Détartrage","Soin / Carie","Extraction","Prothèse","Orthodontie","Implant"];
  const statuses = ["no_show","done","in_chair","arrived","arrived","arrived","scheduled","scheduled","no_show","cancelled"];
  const appointments = [];
  statuses.forEach((st, i) => appointments.push({
    id: "a" + (i + 1), patientId: patients[i % 14].id, patientName: patients[i % 14].name, phone: patients[i % 14].phone,
    date: t, time: String(8 + Math.floor(i / 2)).padStart(2, "0") + ":" + (i % 2 ? "30" : "00"),
    type: types[i % types.length], status: st, chair: st === "in_chair" ? "Salle 1" : "",
    arrivedAt: ["arrived","in_chair"].includes(st) ? Date.now() - (12 + i * 4) * 60000 : null, notes: "", isDemo: true,
  }));
  for (let d = 1; d <= 5; d++) for (let k = 0; k < 2; k++) {
    const p = patients[(d * 2 + k) % 14];
    appointments.push({ id: uid() + d + k, patientId: p.id, patientName: p.name, phone: p.phone, date: addDays(t, d),
      time: k ? "11:00" : "09:30", type: types[(d + k) % types.length], status: "scheduled", chair: "", arrivedAt: null, notes: "", isDemo: true });
  }
  appointments.push({ id: "online1", patientId: "", patientName: "مثال — زائر حجز أونلاين", phone: "0699999999", date: addDays(t, 1), time: "15:30", type: "Consultation", status: "pending_online", chair: "", arrivedAt: null, notes: "RDV en ligne — مثال", isDemo: true });
  appointments.push({ id: "online2", patientId: "", patientName: "مثال — طلب حجز ثانٍ", phone: "0688888888", date: addDays(t, 2), time: "16:00", type: "Détartrage", status: "pending_online", chair: "", arrivedAt: null, notes: "RDV en ligne — مثال", isDemo: true });
  const works = [], payments = [];
  patients.forEach((p, i) => {
    const total = [300,750,1200,1650,2100,2550][i % 6];
    works.push({ id: "w" + (i + 1), patientId: p.id, title: types[i % types.length], detail: "عمل مثال fake", amountTotal: total, date: addDays(t, -i), status: i % 2 ? "en_cours" : "termine", sessionsTotal: 3, sessionsDone: i % 3, isDemo: true });
    payments.push({ id: "pay" + (i + 1), patientId: p.id, workId: "w" + (i + 1), familyId: "", amount: Math.round(total * (i % 3 === 0 ? 1 : 0.4)), date: addDays(t, -i), method: i % 2 ? "Carte" : "Espèces", note: "مثال", isDemo: true });
  });
  for (let m = 1; m <= 5; m++) {
    payments.push({ id: "pm" + m, patientId: patients[m].id, workId: "", familyId: "", amount: 3000 + m * 700, date: addDays(t, -m * 30), method: "Espèces", note: "مداخيل شهر مثال", isDemo: true });
  }
  families.forEach((f, i) => payments.push({ id: "pf" + i, patientId: "", workId: "", familyId: f.id, amount: 500 + i * 250, date: addDays(t, -i - 1), method: "Espèces", note: "Avance famille — مثال", isDemo: true }));
  const expenses = [];
  for (let m = 0; m < 6; m++) {
    expenses.push({ id: "e" + m + "a", title: "مثال — كراء المحل", category: "Loyer", amount: 4000, date: addDays(t, -m * 30 - 3), isDemo: true });
    expenses.push({ id: "e" + m + "b", title: "مثال — أجور", category: "Salaires", amount: 3000, date: addDays(t, -m * 30 - 8), isDemo: true });
    expenses.push({ id: "e" + m + "c", title: "مثال — مواد", category: "Matériel", amount: 700 + m * 90, date: addDays(t, -m * 30 - 15), isDemo: true });
  }
  const documents = [
    { id: "d1", patientId: "p1", kind: "document", title: "ورقة علاج CNSS — مثال", url: docSvg("CNSS", ["المريض: سارة بنعمر", "رقم CNSS: 123456789", "العلاج: Détartrage"]) },
    { id: "d2", patientId: "p2", kind: "document", title: "ورقة علاج CNOPS — مثال", url: docSvg("CNOPS", ["المريض: يوسف بنعمر", "العلاج: Consultation"]) },
    { id: "d3", patientId: "p1", kind: "document", title: "Ordonnance — مثال", url: docSvg("Ordonnance", ["Paracétamol 1g", "3 مرات في اليوم"]) },
    { id: "d4", patientId: "p5", kind: "document", title: "Devis — مثال", url: docSvg("Devis", ["Prothèse: 2100 درهم"]) },
    { id: "d5", patientId: "p8", kind: "document", title: "Facture — مثال", url: docSvg("Facture", ["المجموع: 750 درهم"]) },
    { id: "d6", patientId: "p7", kind: "lab", title: "تحاليل دم — مثال", url: docSvg("Analyses", ["Glycémie: 1.02", "Cholestérol: 1.80"]) },
    { id: "d7", patientId: "p3", kind: "document", title: "بطاقة CNSS — مثال", url: docSvg("Carte CNSS", ["خديجة العلوي", "234567890"]) },
    { id: "r1", patientId: "p1", kind: "radio", title: "Radio panoramique — مثال", url: radioSvg("Radio panoramique", "pano") },
    { id: "r2", patientId: "p1", kind: "radio", title: "Radio rétro-alvéolaire 16 — مثال", url: radioSvg("Radio 16", "retro") },
    { id: "r3", patientId: "p1", kind: "radio", title: "Radio panoramique 2025 — مثال", url: radioSvg("Radio 2025", "pano") },
    { id: "r4", patientId: "p10", kind: "radio", title: "Radio — مثال", url: radioSvg("Radio", "retro") },
    { id: "r5", patientId: "p4", kind: "radio", title: "Radio — مثال", url: radioSvg("Radio", "retro") },
    { id: "r6", patientId: "p7", kind: "radio", title: "Radio thorax — مثال", url: radioSvg("Radio thorax", "pano") },
    { id: "r7", patientId: "p13", kind: "radio", title: "Radio — مثال", url: radioSvg("Radio", "retro") },
  ].map(d => ({ ...d, createdAt: new Date().toISOString(), isDemo: true }));
  const messages = [
    { id: "m1", fromName: "مثال — الطبيب", role: "doctor", body: "مثال: دخّلي المريض الجاي من فضلك", createdAt: new Date(Date.now() - 3600000).toISOString(), isRead: true, isDemo: true },
    { id: "m2", fromName: "مثال — الاستقبال", role: "reception", body: "مثال: المريض ديال 11:00 أكد الحضور في واتساب", createdAt: new Date(Date.now() - 1800000).toISOString(), isRead: true, isDemo: true },
    { id: "m3", fromName: "مثال — الطبيب", role: "doctor", body: "مثال: عيّطي للمختبر على الطلب المتأخر", createdAt: new Date(Date.now() - 600000).toISOString(), isRead: false, isDemo: true },
  ];
  const labOrders = [
    { id: "l1", patientId: "p1", patientName: patients[0].name, title: "Couronne céramique — مثال", partner: "Laboratoire مثال", sentDate: addDays(t, -6), expectedDate: addDays(t, -1), returnedDate: "", cost: 700, isDemo: true },
    { id: "l2", patientId: "p5", patientName: patients[4].name, title: "Prothèse partielle — مثال", partner: "Laboratoire مثال", sentDate: addDays(t, -2), expectedDate: addDays(t, 3), returnedDate: "", cost: 1200, isDemo: true },
    { id: "l3", patientId: "p8", patientName: patients[7].name, title: "Bridge 3 éléments — مثال", partner: "Labo النور مثال", sentDate: addDays(t, -10), expectedDate: addDays(t, -4), returnedDate: addDays(t, -3), cost: 2100, isDemo: true },
    { id: "l4", patientId: "p10", patientName: patients[9].name, title: "Gouttière — مثال", partner: "Labo النور مثال", sentDate: addDays(t, -1), expectedDate: addDays(t, 5), returnedDate: "", cost: 450, isDemo: true },
  ];
  const consultations = [
    { id: "c1", patientId: "p1", date: addDays(t,-2), reason: "ألم في الضرس — مثال", diagnosis: "Carie 16 — مثال fake", done: "Soin provisoire — مثال", doctorName: "د. مثال", isDemo: true },
    { id: "c2", patientId: "p5", date: addDays(t,-5), reason: "مراقبة — مثال", diagnosis: "Suivi — مثال fake", done: "Contrôle — مثال", doctorName: "د. مثال", isDemo: true },
  ];
  const prescriptions = [
    { id: "rx1", patientId: "p1", date: addDays(t,-2), items: "Paracétamol 1g — 3 مرات في اليوم بعد الأكل (مثال)\nAmoxicilline 1g — مرتين في اليوم (مثال)", doctorName: "د. مثال", confirmed: true, signature: "", isDemo: true },
  ];
  const stockItems = [
    { id: "s1", name: "مثال — قفازات", qty: 8, unit: "علبة", lowAt: 3, expiry: addDays(t,180), isDemo: true },
    { id: "s2", name: "مثال — مخدر موضعي", qty: 2, unit: "علبة", lowAt: 3, expiry: addDays(t,20), isDemo: true },
    { id: "s3", name: "مثال — كمامات", qty: 120, unit: "حبة", lowAt: 50, expiry: addDays(t,300), isDemo: true },
    { id: "s4", name: "مثال — مادة حشو", qty: 1, unit: "أنبوب", lowAt: 2, expiry: addDays(t,-5), isDemo: true },
  ];
  const cashClosures = [
    { id: "cc1", date: addDays(t,-1), expectedCash: 1450, countedCash: 1450, difference: 0, income: 1900, expenses: 450, note: "مثال fake", closedBy: "مثال — السكرتيرة", isDemo: true },
  ];
  const auditLog = [
    { id: "au1", at: new Date(Date.now()-7200000).toISOString(), actor: "د. مثال", role: "doctor", action: "شاف ملف مريض", kind: "patient", itemId: "p1", label: patients[0].name, isDemo: true },
  ];
  return { patients, appointments, works, payments, expenses, documents, messages, families, labOrders, consultations, prescriptions, stockItems, cashClosures, auditLog };
}
const emptyData = () => ({ patients: [], appointments: [], works: [], payments: [], expenses: [], documents: [], messages: [], families: [], labOrders: [], consultations: [], prescriptions: [], stockItems: [], cashClosures: [], auditLog: [] });
function normalize(data, isDemo) {
  const base = emptyData(); let changed = false;
  for (const k of Object.keys(base)) if (!Array.isArray(data[k])) { data[k] = []; changed = true; }
  if (isDemo) {
    const seed = seedData();
    for (const k of ["consultations","prescriptions","stockItems","cashClosures","auditLog"])
      if (!data[k].length) { data[k] = seed[k]; changed = true; }
    data.patients.forEach(p => {
      const sp = seed.patients.find(x => x.id === p.id);
      if (sp) for (const f of ["chronic","medications","pregnant"]) if (p[f] === undefined) { p[f] = sp[f]; changed = true; }
    });
  }
  return changed;
}
const CLINICAL = ["admin","doctor","assistant"];
function filterForRole(data, role) {
  const d = JSON.parse(JSON.stringify(data));
  if (role === "reception") {
    // السكرتيرة: مواعيد وخلاص فقط — بلا تشخيص ولا معلومات طبية حساسة
    d.consultations = []; d.prescriptions = []; d.auditLog = []; d.labOrders = [];
    d.documents = d.documents.filter(x => x.kind === "document" && !/ordonnance|وصفة|تحاليل|analyse|radio/i.test(String(x.title||"")));
    d.works = d.works.map(w => ({ id:w.id, patientId:w.patientId, title:"", detail:"", amountTotal:w.amountTotal, date:w.date, status:w.status, sessionsTotal:w.sessionsTotal, sessionsDone:w.sessionsDone, isDemo:w.isDemo }));
    d.patients = d.patients.map(p => ({ ...p, allergies:"", chronic: "", medications: "", pregnant: false, notes: "", teeth: {} }));
    d.stockItems = [];
  }
  if (role === "assistant") { d.auditLog = []; d.cashClosures = []; }
  if (!["admin","doctor"].includes(role)) d.auditLog = [];
  return d;
}

let ready = null;
async function ensure(sql) {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS clinics (id SERIAL PRIMARY KEY, name TEXT, specialty TEXT, doctor_name TEXT, phone TEXT, address TEXT, google_review_url TEXT, reminder_months INT DEFAULT 6, status TEXT DEFAULT 'pending', is_demo BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, display_name TEXT, role TEXT, clinic_id INT, status TEXT DEFAULT 'pending', is_global_admin BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS clinic_data (clinic_id INT PRIMARY KEY, data JSONB)`;
    await sql`CREATE TABLE IF NOT EXISTS activation_codes (id SERIAL PRIMARY KEY, code_hash TEXT UNIQUE, expires_at TIMESTAMPTZ, used_by INT, used_at TIMESTAMPTZ, cancelled_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`;
    await sql`CREATE TABLE IF NOT EXISTS login_attempts (username TEXT PRIMARY KEY, fails INT DEFAULT 0, locked_until TIMESTAMPTZ, updated_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS team_codes (id SERIAL PRIMARY KEY, clinic_id INT, role TEXT, code_hash TEXT UNIQUE, used_by INT, used_at TIMESTAMPTZ, cancelled_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
    // نظام النوبة QR: رمز خاص بكل عيادة للصفحات العامة، ونمر اليوم في جدول بوحدو
    // باش التسلسل يكون ذري (unique) وما يتخلطش بين العيادات.
    await sql`ALTER TABLE clinics ADD COLUMN IF NOT EXISTS queue_token TEXT`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS clinics_queue_token_idx ON clinics(queue_token) WHERE queue_token IS NOT NULL`;
    await sql`CREATE TABLE IF NOT EXISTS queue_tickets (id SERIAL PRIMARY KEY, clinic_id INT, day DATE, number INT, token_hash TEXT, status TEXT DEFAULT 'waiting', created_at TIMESTAMPTZ DEFAULT now(), called_at TIMESTAMPTZ, done_at TIMESTAMPTZ, UNIQUE(clinic_id, day, number))`;
  })();
  return ready;
}
async function getData(sql, clinicId) {
  const rows = await sql`SELECT data FROM clinic_data WHERE clinic_id=${clinicId}`;
  return rows.length ? rows[0].data : emptyData();
}
async function saveData(sql, clinicId, data) {
  await sql`INSERT INTO clinic_data (clinic_id, data) VALUES (${clinicId}, ${JSON.stringify(data)}::jsonb)
    ON CONFLICT (clinic_id) DO UPDATE SET data=EXCLUDED.data`;
}
async function auth(sql, token) {
  if (!token) return null;
  const rows = await sql`SELECT a.*, c.name AS clinic_name, c.specialty, c.doctor_name, c.phone AS clinic_phone, c.address, c.google_review_url, c.reminder_months, c.status AS clinic_status, c.is_demo, c.queue_token
    FROM sessions s JOIN accounts a ON a.id=s.account_id JOIN clinics c ON c.id=a.clinic_id WHERE s.token=${tokenHash(token)} AND (s.expires_at IS NULL OR s.expires_at > now()) AND s.created_at > now() - interval '30 days'`;
  return rows[0] || null;
}
async function makeSession(sql, accountId) {
  const token = crypto.randomBytes(32).toString("hex");
  await sql`INSERT INTO sessions (token, account_id, expires_at) VALUES (${tokenHash(token)}, ${accountId}, now() + interval '30 days')`;
  return token;
}
// ---------- نظام النوبة QR ----------
// الصفحات العامة (تيليفون المريض + تلفاز الانتظار) كتشوف غير النمر والحالة:
// حتى اسم ولا هاتف ولا معلومة مريض ما كتخرج. الرمز في QR خاص بكل عيادة وما كيتخمنش.
async function ensureQueueToken(sql, acc) {
  if (acc.queue_token) return acc.queue_token;
  const tok = crypto.randomBytes(24).toString("hex");
  await sql`UPDATE clinics SET queue_token=${tok} WHERE id=${acc.clinic_id} AND queue_token IS NULL`;
  const rows = await sql`SELECT queue_token FROM clinics WHERE id=${acc.clinic_id}`;
  acc.queue_token = rows.length ? rows[0].queue_token : tok;
  return acc.queue_token;
}
async function queueRows(sql, clinicId) {
  return sql`SELECT id, number, status, token_hash, created_at, called_at, done_at FROM queue_tickets
    WHERE clinic_id=${clinicId} AND day=(now() AT TIME ZONE 'Africa/Casablanca')::date ORDER BY number`;
}
function queueSummary(rows, ticketToken) {
  const called = rows.find(r => r.status === "called") || null;
  const waiting = rows.filter(r => r.status === "waiting");
  const durations = rows.filter(r => r.status === "done" && r.called_at && r.done_at)
    .map(r => (new Date(r.done_at) - new Date(r.called_at)) / 60000).filter(m => m > 0 && m < 240);
  const avg = durations.length
    ? Math.min(60, Math.max(5, Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)))
    : 15;
  let ticket = null;
  if (ticketToken) {
    const mine = rows.find(r => r.token_hash === tokenHash(ticketToken));
    if (mine) {
      const ahead = mine.status === "waiting"
        ? waiting.filter(r => r.number < mine.number).length + (called ? 1 : 0) : 0;
      ticket = { number: mine.number, status: mine.status, ahead, etaMinutes: ahead * avg };
    }
  }
  return { current: called ? called.number : null, waiting: waiting.length,
    next: waiting.slice(0, 5).map(r => r.number), avgMinutes: avg, ticket };
}
async function clinicByQueueToken(sql, tok) {
  if (!/^[a-f0-9]{32,64}$/.test(String(tok || ""))) return null;
  const rows = await sql`SELECT id, name, status, is_demo FROM clinics WHERE queue_token=${String(tok)}`;
  const c = rows[0];
  if (!c || c.status !== "approved" || c.is_demo) return null;
  return c;
}
async function stateFor(sql, acc) {
  const data = await getData(sql, acc.clinic_id);
  if (normalize(data, !!acc.is_demo)) await saveData(sql, acc.clinic_id, data);
  const team = await sql`SELECT id, username, display_name, role, status FROM accounts WHERE clinic_id=${acc.clinic_id} ORDER BY id`;
  let pending = [];
  if (isAppOwner(acc)) pending = await sql`SELECT a.id, a.display_name, a.username, c.name AS clinic_name, c.specialty FROM accounts a JOIN clinics c ON c.id=a.clinic_id WHERE a.status='pending' ORDER BY a.id`;
  const queueToken = await ensureQueueToken(sql, acc);
  const qRows = await queueRows(sql, acc.clinic_id);
  const queue = { ...queueSummary(qRows, null),
    tickets: qRows.map(r => ({ id: r.id, number: r.number, status: r.status,
      createdAt: r.created_at, calledAt: r.called_at })) };
  return { ok: true, queue,
    account: { id: acc.id, displayName: acc.display_name, username: acc.username, role: acc.role, clinicId: acc.clinic_id, isGlobalAdmin: !!acc.is_global_admin, isAppOwner: isAppOwner(acc) },
    clinic: { id: acc.clinic_id, name: acc.clinic_name, specialty: acc.specialty, doctorName: acc.doctor_name, phone: acc.clinic_phone, address: acc.address, googleReviewUrl: acc.google_review_url, reminderMonths: acc.reminder_months, isDemo: !!acc.is_demo, queueToken },
    team, pending, ...filterForRole(data, acc.role) };
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const sql = await db(); await ensure(sql);
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const action = body.action || (req.query && req.query.action) || "";
    const send = (o, code = 200) => { res.statusCode = code; res.end(JSON.stringify(o)); };

    if (action === "ownercode") {
      // غير صاحب التطبيق (OWNER_SECRET في env) يقدر يولد كود تفعيل.
      // الكود كيبان مرة وحدة في الرد، وكيتحفظ غير الـhash ديالو.
      // السر في env، ولا صاحب التطبيق داخل بحسابو (الزر في التطبيق كيستعمل الجلسة)
      if (!isOwner(req)) {
        const acc0 = body.token ? await auth(sql, body.token) : null;
        if (!isAppOwner(acc0)) return send({ ok: false, error: "ممنوع — غير صاحب التطبيق يقدر يصايب كود تفعيل" }, 403);
      }
      // كود جديد كيلغي نيشان أي كود قديم ما تستعملش
      await sql`UPDATE activation_codes SET cancelled_at=now() WHERE used_at IS NULL AND cancelled_at IS NULL`;
      const code = "BC-" + crypto.randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g).join("-");
      await sql`INSERT INTO activation_codes (code_hash, expires_at) VALUES (${hashCode(code)}, now() + interval '15 minutes')`;
      return send({ ok: true, code, expiresInSeconds: ACTIVATION_TTL_SECONDS });
    }
    if (action === "demologin") {
      const demoUser = { doctor: "demo-owner", reception: "demo-reception", assistant: "demo-assistant" }[body.role] || "demo-owner";
      let rows = await sql`SELECT * FROM accounts WHERE username='demo-owner'`;
      if (!rows.length) {
        const c = await sql`INSERT INTO clinics (name, specialty, doctor_name, status, is_demo) VALUES ('عيادة مثال — للتجربة','dentaire','د. مثال','approved',TRUE) RETURNING id`;
        const cid = c[0].id, salt = uid();
        await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status) VALUES ('demo-owner',${hash("demo", salt)},${salt},'صاحب التطبيق (تجربة)','admin',${cid},'approved')`;
        const s2 = uid();
        await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status) VALUES ('demo-reception',${hash("demo", s2)},${s2},'مثال — سكرتيرة الاستقبال','reception',${cid},'approved')`;
        await saveData(sql, cid, seedData());
        rows = await sql`SELECT * FROM accounts WHERE username='demo-owner'`;
      }
      const cid0 = rows[0].clinic_id;
      for (const [un, dn, role] of [["demo-reception","مثال — سكرتيرة الاستقبال","reception"],["demo-assistant","مثال — المساعدة","assistant"]]) {
        const ex = await sql`SELECT id FROM accounts WHERE username=${un}`;
        if (!ex.length) { const ss = uid(); await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status) VALUES (${un},${hash("demo", ss)},${ss},${dn},${role},${cid0},'approved')`; }
      }
      const chosen = await sql`SELECT * FROM accounts WHERE username=${demoUser}`;
      const token = await makeSession(sql, chosen[0].id);
      const acc = await auth(sql, token);
      return send({ ...(await stateFor(sql, acc)), token, message: "مرحباً بيك في عيادة المثال — جرّب كلشي بلا كلمة سر" });
    }
    if (action === "signup") {
      // حتى واحد ما يصايب عيادة حقيقية بلا كود تفعيل من عند صاحب التطبيق.
      const name = String(body.displayName || "").trim();
      if (!name) return send({ ok: false, error: "الاسم ضروري" }, 400);
      if (!body.consent) return send({ ok: false, error: "خاصك توافق على الشروط" }, 400);
      if (String(body.password||"").length < 8) return send({ ok: false, error: "كلمة السر خاصها 8 حروف على الأقل" }, 400);
      if (!String(body.activationCode || "").trim())
        return send({ ok: false, error: "خاص كود التفعيل من عند صاحب التطبيق باش تصايب عيادة حقيقية" }, 400);
      const username = String(body.username || "").trim().toLowerCase() || ("clinic-" + uid());
      const exists = await sql`SELECT id FROM accounts WHERE username=${username}`;
      if (exists.length) return send({ ok: false, error: "اسم المستخدم مستعمل" }, 400);
      // حجز الكود في عملية وحدة: خاصو يكون ما تستعملش، ما تلغاش، وما سالاتش 15 دقيقة ديالو
      const claimed = await sql`UPDATE activation_codes SET used_at=now()
        WHERE code_hash=${hashCode(body.activationCode)} AND used_at IS NULL AND cancelled_at IS NULL AND expires_at > now()
        RETURNING id`;
      if (!claimed.length)
        return send({ ok: false, error: "كود التفعيل غلط ولا سالا ولا تستعمل من قبل — طلب كود جديد من عند صاحب التطبيق" }, 400);
      try {
        const first = await sql`SELECT COUNT(*)::int AS n FROM accounts WHERE is_global_admin=TRUE`;
        const isFirst = first[0].n === 0;
        const c = await sql`INSERT INTO clinics (name, specialty, doctor_name, status) VALUES (${body.clinicName || "عيادتي"}, ${body.specialty || "generale"}, ${name}, 'approved') RETURNING id`;
        const salt = uid();
        const a = await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status, is_global_admin)
          VALUES (${username}, ${hashPassword(body.password, salt)}, ${salt}, ${name}, 'admin', ${c[0].id}, 'approved', ${isFirst}) RETURNING id`;
        await sql`UPDATE activation_codes SET used_by=${c[0].id} WHERE id=${claimed[0].id}`;
        await saveData(sql, c[0].id, emptyData());
        const token = await makeSession(sql, a[0].id);
        return send({ ...(await stateFor(sql, await auth(sql, token))), token });
      } catch (e) {
        // إلا فشل التصايب من بعد حجز الكود، رجع الكود إلا ما زال في 15 دقيقة ديالو
        await sql`UPDATE activation_codes SET used_at=NULL WHERE id=${claimed[0].id} AND used_by IS NULL`;
        throw e;
      }
    }
    if (action === "jointeam") {
      // عضو فريق بكود من أدمين عيادتو: كيدخل غير لديك العيادة بالدور اللي اختارو الأدمين
      const name = String(body.displayName || "").trim();
      const username = String(body.username || "").trim().toLowerCase();
      if (!name || !username || String(body.password || "").length < 8 || !String(body.teamCode || "").trim())
        return send({ ok: false, error: "عمر الاسم واسم المستخدم وكلمة السر وكود الفريق" }, 400);
      const exists = await sql`SELECT id FROM accounts WHERE username=${username}`;
      if (exists.length) return send({ ok: false, error: "اسم المستخدم مستعمل" }, 400);
      const claimed = await sql`UPDATE team_codes SET used_at=now() WHERE code_hash=${hashCode(body.teamCode)} AND used_at IS NULL AND cancelled_at IS NULL AND expires_at > now() RETURNING id, clinic_id, role`;
      if (!claimed.length) return send({ ok: false, error: "كود الفريق غلط، ولا تستعمل، ولا سالات 15 دقيقة ديالو. طلب كود جديد من أدمين العيادة" }, 400);
      const salt = uid();
      const a = await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status)
        VALUES (${username}, ${hashPassword(body.password, salt)}, ${salt}, ${name}, ${claimed[0].role || "reception"}, ${claimed[0].clinic_id}, 'approved') RETURNING id`;
      await sql`UPDATE team_codes SET used_by=${a[0].id} WHERE id=${claimed[0].id}`;
      const token = await makeSession(sql, a[0].id);
      return send({ ...(await stateFor(sql, await auth(sql, token))), token });
    }
    if (action === "login") {
      const uname = String(body.username || "").trim().toLowerCase();
      const att = await sql`SELECT fails, locked_until FROM login_attempts WHERE username=${uname}`;
      if (att.length && att[0].locked_until && new Date(att[0].locked_until) > new Date()) return send({ ok: false, error: "تسد الدخول مؤقتاً بعد محاولات غلط — عاود من بعد" }, 429);
      const rows = await sql`SELECT * FROM accounts WHERE username=${uname}`;
      const acc0 = rows[0];
      if (!acc0 || !verifyPassword(body.password || "", acc0.salt, acc0.pass_hash)) {
        await sql`INSERT INTO login_attempts (username, fails, locked_until, updated_at) VALUES (${uname},1,NULL,now()) ON CONFLICT (username) DO UPDATE SET fails=login_attempts.fails+1, locked_until=CASE WHEN login_attempts.fails+1>=5 THEN now()+interval '15 minutes' ELSE login_attempts.locked_until END, updated_at=now()`;
        return send({ ok: false, error: "اسم المستخدم ولا كلمة السر غلط" }, 401);
      }
      await sql`DELETE FROM login_attempts WHERE username=${uname}`;
      if (acc0.status !== "approved") return send({ ok: false, error: "الحساب كينتظر الموافقة" }, 403);
      const clinicRows = await sql`SELECT status FROM clinics WHERE id=${acc0.clinic_id}`;
      if (!clinicRows.length || clinicRows[0].status !== "approved") return send({ ok: false, error: "العيادة موقفة — تواصل مع الإدارة" }, 403);
      const token = await makeSession(sql, acc0.id);
      return send({ ...(await stateFor(sql, await auth(sql, token))), token });
    }
    if (action === "publicclinics") {
      const rows = await sql`SELECT id, name, specialty FROM clinics WHERE status='approved' AND is_demo=FALSE ORDER BY id`;
      return send({ ok: true, clinics: rows });
    }
    if (action === "getslots") {
      const c = await sql`SELECT id FROM clinics WHERE id=${body.clinicId} AND status='approved' AND is_demo=FALSE`;
      if (!c.length) return send({ ok: false, error: "عيادة غير متاحة" }, 404);
      const data = await getData(sql, body.clinicId);
      const busy = data.appointments.filter(a => a.date === body.date && !["cancelled","no_show"].includes(a.status)).map(a => a.time);
      return send({ ok: true, busy });
    }
    if (action === "onlinebooking") {
      const c = await sql`SELECT id FROM clinics WHERE id=${body.clinicId} AND status='approved' AND is_demo=FALSE`;
      if (!c.length) return send({ ok: false, error: "عيادة غير متاحة" }, 404);
      if (!body.name || !body.phone || !/^\d{4}-\d{2}-\d{2}$/.test(String(body.date||"")) || !/^\d{2}:\d{2}$/.test(String(body.time||"")) || String(body.name).length>80 || String(body.phone).length>20) return send({ ok: false, error: "عمر الاسم والهاتف والتاريخ والوقت" }, 400);
      const data = await getData(sql, body.clinicId);
      if (data.appointments.some(a => a.date === body.date && a.time === body.time && !["cancelled","no_show"].includes(a.status)))
        return send({ ok: false, error: "هاد الوقت محجوز" }, 409);
      data.appointments.push({ id: uid(), patientId: "", patientName: body.name, phone: body.phone, date: body.date, time: body.time, type: body.type || "Consultation", status: "pending_online", chair: "", arrivedAt: null, notes: "RDV en ligne" });
      await saveData(sql, body.clinicId, data);
      return send({ ok: true, message: "طلب الحجز وصل، العيادة غادي تأكد ليك" });
    }

    if (action === "queuestate" || action === "queuetake") {
      const clinic = await clinicByQueueToken(sql, body.queueToken);
      if (!clinic) return send({ ok: false, error: "هاد الرابط ما صالحش — سكاني QR ديال العيادة من جديد" }, 404);
      if (action === "queuestate") {
        const rows = await queueRows(sql, clinic.id);
        return send({ ok: true, clinicName: clinic.name, ...queueSummary(rows, body.ticketToken) });
      }
      const rows = await queueRows(sql, clinic.id);
      if (rows.filter(r => r.status === "waiting").length >= 100)
        return send({ ok: false, error: "قاعة الانتظار عامرة دابا — سول الاستقبال" }, 409);
      if (rows.length >= 500)
        return send({ ok: false, error: "سالات نمر اليوم — سول الاستقبال" }, 409);
      const ticketToken = crypto.randomBytes(24).toString("hex");
      let inserted = null;
      for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
        try {
          const r = await sql`INSERT INTO queue_tickets (clinic_id, day, number, token_hash)
            SELECT ${clinic.id}, (now() AT TIME ZONE 'Africa/Casablanca')::date,
              COALESCE(MAX(number),0)+1, ${tokenHash(ticketToken)}
            FROM queue_tickets WHERE clinic_id=${clinic.id} AND day=(now() AT TIME ZONE 'Africa/Casablanca')::date
            RETURNING id, number`;
          inserted = r[0];
        } catch (e) { if (e.code !== "23505" && !/unique|duplicate/i.test(String(e.message || e))) throw e; }
      }
      if (!inserted) return send({ ok: false, error: "وقع ازدحام — عاود المحاولة" }, 409);
      const after = await queueRows(sql, clinic.id);
      return send({ ok: true, clinicName: clinic.name, ticketToken,
        ...queueSummary(after, ticketToken) });
    }

    const acc = await auth(sql, body.token);
    if (!acc) return send({ ok: false, error: "خاصك تدخل من جديد" }, 401);
    if (acc.status !== "approved" || acc.clinic_status !== "approved") return send({ ok: false, error: "الحساب ولا العيادة موقفين" }, 403);
    if (body.clinicId !== undefined && Number(body.clinicId) !== Number(acc.clinic_id)) return send({ ok: false, error: "ممنوع — هاد العيادة ماشي ديالك" }, 403);
    if (action === "getstate") return send(await stateFor(sql, acc));
    if (action === "logout") { await sql`DELETE FROM sessions WHERE token=${tokenHash(body.token)}`; return send({ ok: true }); }
    if (["queuecallnext","queuefinish","queuecancel","queuerotate"].includes(action)) {
      if (acc.is_demo) return send({ ok: false, error: "النوبة في المثال كتخدم محلياً في الجهاز" }, 403);
      if (action === "queuerotate") {
        if (acc.role !== "admin") return send({ ok: false, error: "تبدال رابط النوبة غير لمدير العيادة" }, 403);
        const tok = crypto.randomBytes(24).toString("hex");
        await sql`UPDATE clinics SET queue_token=${tok} WHERE id=${acc.clinic_id}`;
        acc.queue_token = tok;
        return send(await stateFor(sql, acc));
      }
      if (action === "queuecallnext") {
        await sql`UPDATE queue_tickets SET status='done', done_at=now()
          WHERE clinic_id=${acc.clinic_id} AND day=(now() AT TIME ZONE 'Africa/Casablanca')::date AND status='called'`;
        await sql`UPDATE queue_tickets SET status='called', called_at=now()
          WHERE id=(SELECT id FROM queue_tickets WHERE clinic_id=${acc.clinic_id}
            AND day=(now() AT TIME ZONE 'Africa/Casablanca')::date AND status='waiting' ORDER BY number LIMIT 1)
          AND status='waiting'`;
      } else if (action === "queuefinish") {
        await sql`UPDATE queue_tickets SET status='done', done_at=now()
          WHERE clinic_id=${acc.clinic_id} AND day=(now() AT TIME ZONE 'Africa/Casablanca')::date AND status='called'`;
      } else if (action === "queuecancel") {
        await sql`UPDATE queue_tickets SET status='cancelled'
          WHERE id=${Number(body.ticketId) || 0} AND clinic_id=${acc.clinic_id} AND status IN ('waiting','called')`;
      }
      return send(await stateFor(sql, acc));
    }

    if (action === "approve" && isAppOwner(acc)) {
      const rows = await sql`SELECT clinic_id FROM accounts WHERE id=${body.accountId}`;
      if (rows.length) {
        await sql`UPDATE accounts SET status=${body.approve ? "approved" : "blocked"} WHERE id=${body.accountId}`;
        await sql`UPDATE clinics SET status=${body.approve ? "approved" : "blocked"} WHERE id=${rows[0].clinic_id}`;
      }
      return send(await stateFor(sql, acc));
    }
    if (action === "teamadd") {
      if (acc.role !== "admin" || acc.is_demo) return send({ ok: false, error: "غير مدير عيادة حقيقية يقدر يزيد عضو" }, 403);
      const username = String(body.username || "").trim().toLowerCase();
      if (!username || !body.displayName || String(body.password||"").length < 8) return send({ ok: false, error: "عمر الاسم واسم المستخدم وكلمة سر 8 حروف على الأقل" }, 400);
      const role = ["reception","doctor","assistant","admin"].includes(body.role) ? body.role : "reception";
      const exists = await sql`SELECT id FROM accounts WHERE username=${username}`;
      if (exists.length) return send({ ok: false, error: "اسم المستخدم مستعمل" }, 400);
      const salt = uid();
      await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status) VALUES (${username},${hashPassword(body.password, salt)},${salt},${body.displayName},${role},${acc.clinic_id},'approved')`;
      return send(await stateFor(sql, acc));
    }
    if (action === "teamremove") {
      if (acc.role !== "admin" || acc.is_demo) return send({ ok: false, error: "ممنوع" }, 403);
      await sql`DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE id=${body.accountId} AND clinic_id=${acc.clinic_id} AND id<>${acc.id})`;
      await sql`DELETE FROM accounts WHERE id=${body.accountId} AND clinic_id=${acc.clinic_id} AND id<>${acc.id} AND COALESCE(is_global_admin,FALSE)=FALSE`;
      return send(await stateFor(sql, acc));
    }
    if (action === "teamcode") {
      // أدمين العيادة يولد كود دخول لفريقو بوحدو: مربوط بعيادتو، 15 دقيقة، مرة وحدة، الجديد يلغي القديم
      if (acc.role !== "admin" || acc.is_demo) return send({ ok: false, error: "غير أدمين العيادة يقدر يصايب كود للفريق" }, 403);
      const role = ["reception","doctor","assistant","admin"].includes(body.role) ? body.role : "reception";
      await sql`UPDATE team_codes SET cancelled_at=now() WHERE clinic_id=${acc.clinic_id} AND used_at IS NULL AND cancelled_at IS NULL`;
      const code = "FT-" + crypto.randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g).join("-");
      await sql`INSERT INTO team_codes (clinic_id, role, code_hash, expires_at) VALUES (${acc.clinic_id}, ${role}, ${hashCode(code)}, now() + interval '15 minutes')`;
      return send({ ok: true, code, role, expiresInSeconds: ACTIVATION_TTL_SECONDS });
    }
    if (action === "settings") {
      if (acc.role !== "admin" || acc.is_demo) return send({ ok: false, error: "غير مدير عيادة حقيقية يقدر يبدل الإعدادات" }, 403);
      if (body.googleReviewUrl && !/^https:\/\//i.test(String(body.googleReviewUrl))) return send({ ok: false, error: "رابط Google خاصو يبدا بـhttps" }, 400);
      await sql`UPDATE clinics SET name=${body.name || acc.clinic_name}, specialty=${body.specialty || acc.specialty}, doctor_name=${body.doctorName || ""}, phone=${body.phone || ""}, address=${body.address || ""}, google_review_url=${body.googleReviewUrl || ""}, reminder_months=${body.reminderMonths || 6} WHERE id=${acc.clinic_id}`;
      return send(await stateFor(sql, await auth(sql, body.token)));
    }
    if (action === "auditview") {
      const data = await getData(sql, acc.clinic_id); normalize(data, !!acc.is_demo);
      const p = data.patients.find(x => x.id === body.patientId);
      data.auditLog.unshift({ id: uid(), at: new Date().toISOString(), actor: acc.display_name, role: acc.role, action: "شاف ملف مريض", kind: "patient", itemId: body.patientId || "", label: p ? p.name : "" });
      data.auditLog = data.auditLog.slice(0, 500);
      await saveData(sql, acc.clinic_id, data);
      return send({ ok: true });
    }
    if (action === "backup") {
      if (!["admin","doctor"].includes(acc.role)) return send({ ok: false, error: "النسخة الاحتياطية غير للطبيب/المدير" }, 403);
      const data = await getData(sql, acc.clinic_id); normalize(data, !!acc.is_demo);
      return send({ ok: true, exportedAt: new Date().toISOString(), clinic: acc.clinic_name, data });
    }
    if (action === "act") {
      const data = await getData(sql, acc.clinic_id);
      const op = body.op, item = body.item || {};
      normalize(data, !!acc.is_demo);
      const coll = { patient: "patients", appointment: "appointments", work: "works", payment: "payments", expense: "expenses", document: "documents", message: "messages", family: "families", lab: "labOrders", consultation: "consultations", prescription: "prescriptions", stock: "stockItems", cashClosure: "cashClosures" }[body.kind];
      if (!coll) return send({ ok: false, error: "نوع غير معروف" }, 400);
      if (["expense","cashClosure"].includes(body.kind) && !["admin","doctor","reception"].includes(acc.role)) return send({ ok: false, error: "الخلاص وسد الصندوق غير للطبيب/السكرتيرة" }, 403);
      if (["consultation","prescription"].includes(body.kind) && !CLINICAL.includes(acc.role)) return send({ ok: false, error: "التشخيص والوصفة غير للطبيب والمساعدة — السكرتيرة ما كتشوفهمش" }, 403);
      if (body.kind === "stock" && acc.role === "reception") return send({ ok: false, error: "السطوك ماشي من صلاحيات السكرتيرة" }, 403);
      if (body.kind === "payment" && acc.role === "assistant") return send({ ok: false, error: "الخلاص عند السكرتيرة والطبيب" }, 403);
      if (["clearDemo","restoreDemo"].includes(op) && acc.role !== "admin") return send({ ok: false, error: "بيانات المثال غير للمدير" }, 403);
      if (acc.role === "reception" && body.kind === "document" && (item.kind === "radio" || item.kind === "lab" || /ordonnance|وصفة|تحاليل|analyse|radio/i.test(String(item.title||"")))) return send({ ok: false, error: "الوثائق الطبية ماشي من صلاحيات السكرتيرة" }, 403);
      if (acc.role === "reception" && op === "delete" && ["patient","document","work","lab"].includes(body.kind)) return send({ ok: false, error: "الحذف ماشي من صلاحيات السكرتيرة" }, 403);
      if (body.kind === "document" && ["add","update"].includes(op) && item.url !== undefined && !/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(String(item.url||""))) return send({ ok: false, error: "غير صور PNG/JPEG/WebP ولا PDF مسموحين" }, 400);
      if (body.kind === "document" && String(item.url||"").length > 3000000) return send({ ok: false, error: "الصورة كبيرة بزاف" }, 413);
      if (body.kind === "patient" && acc.role === "reception") for (const f of ["allergies","chronic","medications","pregnant","notes","teeth"]) delete item[f];
      delete item.isDemo;
      if (body.kind === "appointment" && ["add","update"].includes(op) && !["cancelled","no_show","done"].includes(item.status || "scheduled")) {
        const clash = data.appointments.find(a => a.id !== item.id && a.date === item.date && a.time === item.time && !["cancelled","no_show","done"].includes(a.status));
        if (clash) return send({ ok: false, error: "تعارض: كاين موعد آخر في نفس الوقت (" + clash.time + " — " + clash.patientName + "). اختار وقت آخر." }, 409);
      }
      if (op === "add") { item.id = uid(); data[coll].push(item); }
      else if (op === "update") { const i = data[coll].findIndex(x => x.id === item.id); if (i >= 0) data[coll][i] = { ...data[coll][i], ...item }; }
      else if (op === "delete") { data[coll] = data[coll].filter(x => x.id !== item.id); }
      else if (op === "clearDemo") { for (const k of Object.keys(data)) data[k] = data[k].filter(x => !x.isDemo); }
      else if (op === "restoreDemo") { const s = seedData(); for (const k of Object.keys(data)) data[k] = [...data[k].filter(x => !x.isDemo), ...s[k]]; }
      else return send({ ok: false, error: "عملية غير معروفة" }, 400);
      if (!["clearDemo","restoreDemo"].includes(op)) {
        data.auditLog.unshift({ id: uid(), at: new Date().toISOString(), actor: acc.display_name, role: acc.role,
          action: op === "add" ? "زاد" : op === "update" ? "بدل" : "مسح", kind: body.kind, itemId: item.id || "",
          label: item.name || item.patientName || item.title || item.body || "" });
        data.auditLog = data.auditLog.slice(0, 500);
      }
      await saveData(sql, acc.clinic_id, data);
      return send(await stateFor(sql, acc));
    }
    return send({ ok: false, error: "طلب غير معروف" }, 400);
  } catch (e) {
    res.statusCode = 500; res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
