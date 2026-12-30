// دليل العيادة — API مستقلة. البيانات في Neon (DATABASE_URL في env فقط).
// كل عيادة بياناتها معزولة: clinic_data صف واحد لكل عيادة، والحساب مربوط بعيادته.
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
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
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
  const insurers = ["CNSS","CNOPS","CNSS","CNSS","CNOPS","بدون تغطية","CNSS","Assurance privée","CNOPS","CNSS","بدون تغطية","CNSS","CNOPS","CNSS"];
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
    works.push({ id: "w" + (i + 1), patientId: p.id, title: types[i % types.length], detail: "عمل مثال fake", amountTotal: total, date: addDays(t, -i), status: i % 2 ? "en_cours" : "termine", isDemo: true });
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
  return { patients, appointments, works, payments, expenses, documents, messages, families, labOrders };
}
const emptyData = () => ({ patients: [], appointments: [], works: [], payments: [], expenses: [], documents: [], messages: [], families: [], labOrders: [] });

let ready = null;
async function ensure(sql) {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS clinics (id SERIAL PRIMARY KEY, name TEXT, specialty TEXT, doctor_name TEXT, phone TEXT, address TEXT, google_review_url TEXT, reminder_months INT DEFAULT 6, status TEXT DEFAULT 'pending', is_demo BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, display_name TEXT, role TEXT, clinic_id INT, status TEXT DEFAULT 'pending', is_global_admin BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS clinic_data (clinic_id INT PRIMARY KEY, data JSONB)`;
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
  const rows = await sql`SELECT a.*, c.name AS clinic_name, c.specialty, c.doctor_name, c.phone AS clinic_phone, c.address, c.google_review_url, c.reminder_months, c.status AS clinic_status, c.is_demo
    FROM sessions s JOIN accounts a ON a.id=s.account_id JOIN clinics c ON c.id=a.clinic_id WHERE s.token=${token}`;
  return rows[0] || null;
}
async function makeSession(sql, accountId) {
  const token = crypto.randomBytes(32).toString("hex");
  await sql`INSERT INTO sessions (token, account_id) VALUES (${token}, ${accountId})`;
  return token;
}
async function stateFor(sql, acc) {
  const data = await getData(sql, acc.clinic_id);
  const team = await sql`SELECT id, username, display_name, role, status FROM accounts WHERE clinic_id=${acc.clinic_id} ORDER BY id`;
  let pending = [];
  if (acc.is_global_admin) pending = await sql`SELECT a.id, a.display_name, a.username, c.name AS clinic_name, c.specialty FROM accounts a JOIN clinics c ON c.id=a.clinic_id WHERE a.status='pending' ORDER BY a.id`;
  return { ok: true,
    account: { id: acc.id, displayName: acc.display_name, username: acc.username, role: acc.role, clinicId: acc.clinic_id, isGlobalAdmin: !!acc.is_global_admin },
    clinic: { id: acc.clinic_id, name: acc.clinic_name, specialty: acc.specialty, doctorName: acc.doctor_name, phone: acc.clinic_phone, address: acc.address, googleReviewUrl: acc.google_review_url, reminderMonths: acc.reminder_months, isDemo: !!acc.is_demo },
    team, pending, ...data };
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const sql = await db(); await ensure(sql);
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const action = body.action || (req.query && req.query.action) || "";
    const send = (o, code = 200) => { res.statusCode = code; res.end(JSON.stringify(o)); };

    if (action === "demologin") {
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
      const token = await makeSession(sql, rows[0].id);
      const acc = await auth(sql, token);
      return send({ ...(await stateFor(sql, acc)), token, message: "مرحباً بيك في عيادة المثال — جرّب كلشي بلا كلمة سر" });
    }
    if (action === "signup") {
      const name = String(body.displayName || "").trim();
      if (!name) return send({ ok: false, error: "الاسم ضروري" }, 400);
      if (!body.consent) return send({ ok: false, error: "خاصك توافق على الشروط" }, 400);
      const username = String(body.username || "").trim().toLowerCase() || ("clinic-" + uid());
      const exists = await sql`SELECT id FROM accounts WHERE username=${username}`;
      if (exists.length) return send({ ok: false, error: "اسم المستخدم مستعمل" }, 400);
      const first = await sql`SELECT COUNT(*)::int AS n FROM accounts WHERE is_global_admin=TRUE`;
      const isFirst = first[0].n === 0;
      const c = await sql`INSERT INTO clinics (name, specialty, doctor_name, status) VALUES (${body.clinicName || "عيادتي"}, ${body.specialty || "generale"}, ${name}, ${isFirst ? "approved" : "pending"}) RETURNING id`;
      const salt = uid();
      const a = await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status, is_global_admin)
        VALUES (${username}, ${hash(body.password || "", salt)}, ${salt}, ${name}, 'admin', ${c[0].id}, ${isFirst ? "approved" : "pending"}, ${isFirst}) RETURNING id`;
      await saveData(sql, c[0].id, seedData());
      if (!isFirst) return send({ ok: true, pending: true, message: "طلبك وصل، كينتظر موافقة المدير" });
      const token = await makeSession(sql, a[0].id);
      return send({ ...(await stateFor(sql, await auth(sql, token))), token });
    }
    if (action === "login") {
      const rows = await sql`SELECT * FROM accounts WHERE username=${String(body.username || "").trim().toLowerCase()}`;
      const acc0 = rows[0];
      if (!acc0 || acc0.pass_hash !== hash(body.password || "", acc0.salt)) return send({ ok: false, error: "اسم المستخدم ولا كلمة السر غلط" }, 401);
      if (acc0.status !== "approved") return send({ ok: false, error: "الحساب كينتظر الموافقة" }, 403);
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
      if (!body.name || !body.phone || !body.date || !body.time) return send({ ok: false, error: "عمر الاسم والهاتف والتاريخ والوقت" }, 400);
      const data = await getData(sql, body.clinicId);
      if (data.appointments.some(a => a.date === body.date && a.time === body.time && !["cancelled","no_show"].includes(a.status)))
        return send({ ok: false, error: "هاد الوقت محجوز" }, 409);
      data.appointments.push({ id: uid(), patientId: "", patientName: body.name, phone: body.phone, date: body.date, time: body.time, type: body.type || "Consultation", status: "pending_online", chair: "", arrivedAt: null, notes: "RDV en ligne" });
      await saveData(sql, body.clinicId, data);
      return send({ ok: true, message: "طلب الحجز وصل، العيادة غادي تأكد ليك" });
    }

    const acc = await auth(sql, body.token);
    if (!acc) return send({ ok: false, error: "خاصك تدخل من جديد" }, 401);
    if (action === "getstate") return send(await stateFor(sql, acc));
    if (action === "logout") { await sql`DELETE FROM sessions WHERE token=${body.token}`; return send({ ok: true }); }

    if (action === "approve" && acc.is_global_admin) {
      const rows = await sql`SELECT clinic_id FROM accounts WHERE id=${body.accountId}`;
      if (rows.length) {
        await sql`UPDATE accounts SET status=${body.approve ? "approved" : "blocked"} WHERE id=${body.accountId}`;
        await sql`UPDATE clinics SET status=${body.approve ? "approved" : "blocked"} WHERE id=${rows[0].clinic_id}`;
      }
      return send(await stateFor(sql, acc));
    }
    if (action === "teamadd" && acc.role === "admin") {
      const username = String(body.username || "").trim().toLowerCase();
      if (!username || !body.displayName) return send({ ok: false, error: "عمر الاسم واسم المستخدم" }, 400);
      const exists = await sql`SELECT id FROM accounts WHERE username=${username}`;
      if (exists.length) return send({ ok: false, error: "اسم المستخدم مستعمل" }, 400);
      const salt = uid();
      await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, clinic_id, status) VALUES (${username},${hash(body.password || "1234", salt)},${salt},${body.displayName},${body.role || "reception"},${acc.clinic_id},'approved')`;
      return send(await stateFor(sql, acc));
    }
    if (action === "teamremove" && acc.role === "admin") {
      await sql`DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE id=${body.accountId} AND clinic_id=${acc.clinic_id} AND id<>${acc.id})`;
      await sql`DELETE FROM accounts WHERE id=${body.accountId} AND clinic_id=${acc.clinic_id} AND id<>${acc.id}`;
      return send(await stateFor(sql, acc));
    }
    if (action === "settings" && acc.role === "admin") {
      await sql`UPDATE clinics SET name=${body.name || acc.clinic_name}, specialty=${body.specialty || acc.specialty}, doctor_name=${body.doctorName || ""}, phone=${body.phone || ""}, address=${body.address || ""}, google_review_url=${body.googleReviewUrl || ""}, reminder_months=${body.reminderMonths || 6} WHERE id=${acc.clinic_id}`;
      return send(await stateFor(sql, await auth(sql, body.token)));
    }
    if (action === "act") {
      const data = await getData(sql, acc.clinic_id);
      const op = body.op, item = body.item || {};
      const coll = { patient: "patients", appointment: "appointments", work: "works", payment: "payments", expense: "expenses", document: "documents", message: "messages", family: "families", lab: "labOrders" }[body.kind];
      if (!coll) return send({ ok: false, error: "نوع غير معروف" }, 400);
      if (body.kind === "expense" && !["admin","doctor"].includes(acc.role)) return send({ ok: false, error: "المصاريف غير للمدير/الطبيب" }, 403);
      if (op === "add") { item.id = item.id || uid(); data[coll].push(item); }
      else if (op === "update") { const i = data[coll].findIndex(x => x.id === item.id); if (i >= 0) data[coll][i] = { ...data[coll][i], ...item }; }
      else if (op === "delete") { data[coll] = data[coll].filter(x => x.id !== item.id); }
      else if (op === "clearDemo") { for (const k of Object.keys(data)) data[k] = data[k].filter(x => !x.isDemo); }
      else if (op === "restoreDemo") { const s = seedData(); for (const k of Object.keys(data)) data[k] = [...data[k].filter(x => !x.isDemo), ...s[k]]; }
      else return send({ ok: false, error: "عملية غير معروفة" }, 400);
      await saveData(sql, acc.clinic_id, data);
      return send(await stateFor(sql, acc));
    }
    return send({ ok: false, error: "طلب غير معروف" }, 400);
  } catch (e) {
    res.statusCode = 500; res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
  }
};
