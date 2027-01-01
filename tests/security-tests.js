"use strict";
// Direct API tests with an in-memory fake Neon: two fake clinics, secretary, demo.
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert");
const root=path.join(__dirname,"..");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"clinique-sec-"));
fs.mkdirSync(path.join(tmp,"node_modules/@neondatabase/serverless"),{recursive:true});
fs.writeFileSync(path.join(tmp,"index.js"),fs.readFileSync(path.join(root,"api/index.js"),"utf8").replace("String(e.message || e)","String(e.stack || e)"));
fs.writeFileSync(path.join(tmp,"node_modules/@neondatabase/serverless/package.json"),JSON.stringify({name:"@neondatabase/serverless",main:"index.js"}));
fs.writeFileSync(path.join(tmp,"node_modules/@neondatabase/serverless/index.js"),`
exports.neon=()=>async(strings,...v)=>{
 const q=strings.join("?").replace(/\\s+/g," ").trim(); const db=globalThis.__db;
 const now=Date.now();
 if(/^(CREATE|ALTER) TABLE/.test(q)) return [];
 if(q.startsWith("UPDATE activation_codes SET cancelled_at")){db.activation.forEach(r=>{if(!r.used_at&&!r.cancelled_at)r.cancelled_at=now});return[]}
 if(q.startsWith("INSERT INTO activation_codes")){const r={id:++db.seq,code_hash:v[0],expires_at:now+15*60*1000,used_at:null,cancelled_at:null,used_by:null};db.activation.push(r);return[]}
 if(q.startsWith("UPDATE activation_codes SET used_at")){const r=db.activation.find(x=>x.code_hash===v[0]&&!x.used_at&&!x.cancelled_at&&x.expires_at>now);if(!r)return[];r.used_at=now;return[{id:r.id}]}
 if(q.startsWith("UPDATE activation_codes SET used_by")){const r=db.activation.find(x=>x.id===v[1]);if(r)r.used_by=v[0];return[]}
 if(q.startsWith("UPDATE activation_codes SET used_at=NULL")){const r=db.activation.find(x=>x.id===v[0]&&!x.used_by);if(r)r.used_at=null;return[]}
 if(q.startsWith("UPDATE team_codes SET cancelled_at")){db.team.forEach(r=>{if(r.clinic_id===v[0]&&!r.used_at&&!r.cancelled_at)r.cancelled_at=now});return[]}
 if(q.startsWith("INSERT INTO team_codes")){db.team.push({id:++db.seq,clinic_id:v[0],role:v[1],code_hash:v[2],expires_at:now+15*60*1000,used_at:null,cancelled_at:null});return[]}
 if(q.startsWith("UPDATE team_codes SET used_at")){const r=db.team.find(x=>x.code_hash===v[0]&&!x.used_at&&!x.cancelled_at&&x.expires_at>now);if(!r)return[];r.used_at=now;return[{id:r.id,clinic_id:r.clinic_id,role:r.role}]}
 if(q.startsWith("UPDATE team_codes SET used_by")){const r=db.team.find(x=>x.id===v[1]);if(r)r.used_by=v[0];return[]}
 if(q.includes("COUNT(*)")&&q.includes("is_global_admin"))return[{n:db.accounts.filter(a=>a.is_global_admin).length}];
 if(q.startsWith("INSERT INTO clinics")){const demo=q.includes("TRUE");const c={id:++db.seq,name:demo?"عيادة مثال — للتجربة":v[0],specialty:demo?"dentaire":v[1],doctor_name:demo?"د. مثال":v[2],status:"approved",is_demo:demo,phone:"",address:"",google_review_url:"",reminder_months:6};db.clinics.push(c);return[{id:c.id}]}
 if(q.startsWith("INSERT INTO accounts")){
   let a;
   if(q.includes("'demo-owner'"))a={username:"demo-owner",pass_hash:v[0],salt:v[1],display_name:"صاحب التطبيق (تجربة)",role:"admin",clinic_id:v[2]};
   else if(q.includes("'demo-reception'")&&v.length===3)a={username:"demo-reception",pass_hash:v[0],salt:v[1],display_name:"مثال — سكرتيرة الاستقبال",role:"reception",clinic_id:v[2]};
   else if(v.length===6&&typeof v[5]==="boolean")a={username:v[0],pass_hash:v[1],salt:v[2],display_name:v[3],role:"admin",clinic_id:v[4],is_global_admin:v[5]};
   else a={username:v[0],pass_hash:v[1],salt:v[2],display_name:v[3],role:v[4],clinic_id:v[5]};
   a.id=++db.seq;a.status="approved";a.is_global_admin=!!a.is_global_admin;db.accounts.push(a);return[{id:a.id}]}
 if(q.startsWith("INSERT INTO clinic_data")){db.data.set(v[0],JSON.parse(v[1]));return[]}
 if(q.startsWith("SELECT data FROM clinic_data"))return db.data.has(v[0])?[{data:JSON.parse(JSON.stringify(db.data.get(v[0])))}]:[];
 if(q.startsWith("INSERT INTO sessions")){db.sessions.push({token:v[0],account_id:v[1],created_at:now,expires_at:now+30*864e5});return[]}
 if(q.startsWith("DELETE FROM sessions WHERE token")){db.sessions=db.sessions.filter(s=>s.token!==v[0]);return[]}
 if(q.includes("FROM sessions s JOIN accounts")){
   const s=db.sessions.find(x=>x.token===v[0]&&x.expires_at>now);if(!s)return[];
   const a=db.accounts.find(x=>x.id===s.account_id);const c=db.clinics.find(x=>x.id===a.clinic_id);
   return[{...a,clinic_name:c.name,specialty:c.specialty,doctor_name:c.doctor_name,clinic_phone:c.phone,address:c.address,google_review_url:c.google_review_url,reminder_months:c.reminder_months,clinic_status:c.status,is_demo:c.is_demo}]}
 if(q.startsWith("SELECT id, username, display_name, role, status FROM accounts WHERE clinic_id"))
   return db.accounts.filter(a=>a.clinic_id===v[0]).map(a=>({id:a.id,username:a.username,display_name:a.display_name,role:a.role,status:a.status}));
 if(q.includes("a.status='pending'"))return[];
 if(q.startsWith("SELECT fails, locked_until FROM login_attempts")){const r=db.attempts.get(v[0]);return r?[r]:[]}
 if(q.startsWith("INSERT INTO login_attempts")){const r=db.attempts.get(v[0])||{fails:0,locked_until:null};r.fails++;if(r.fails>=5)r.locked_until=new Date(now+15*60*1000);db.attempts.set(v[0],r);return[]}
 if(q.startsWith("DELETE FROM login_attempts")){db.attempts.delete(v[0]);return[]}
 if(q.startsWith("SELECT * FROM accounts WHERE username"))return db.accounts.filter(a=>a.username===(v[0]||"demo-owner"));
 if(q.startsWith("SELECT id FROM accounts WHERE username"))return db.accounts.filter(a=>a.username===v[0]).map(a=>({id:a.id}));
 if(q.startsWith("SELECT status FROM clinics")){const c=db.clinics.find(x=>x.id===v[0]);return c?[{status:c.status}]:[]}
 if(q.startsWith("SELECT id, name, specialty FROM clinics"))return db.clinics.filter(c=>c.status==="approved"&&!c.is_demo);
 if(q.startsWith("SELECT id FROM clinics")){const c=db.clinics.find(x=>x.id===v[0]&&x.status==="approved"&&!x.is_demo);return c?[{id:c.id}]:[]}
 throw new Error("fake sql unhandled: "+q.slice(0,160));
};`);
globalThis.__db={seq:0,clinics:[],accounts:[],sessions:[],data:new Map(),activation:[],team:[],attempts:new Map()};
process.env.DATABASE_URL="fake"; process.env.OWNER_SECRET="test-owner-secret";
const handler=require(path.join(tmp,"index.js"));
let n=0; const ok=(c,m)=>{assert(c,m);n++};
async function call(body,headers={}){
  const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.body=JSON.parse(s)}};
  await handler({body,headers,query:{}},res); return {code:res.statusCode,...res.body};
}
const owner={"x-owner-secret":"test-owner-secret"};
(async()=>{
  // Activation: 15 min, new cancels old, single-use, race
  let c1=await call({action:"ownercode"},owner); ok(c1.ok&&c1.expiresInSeconds===900,"activation 15min");
  let row=globalThis.__db.activation.at(-1); ok(row.expires_at-Date.now()>14*60*1000,"expiry ~15min stored");
  let c2=await call({action:"ownercode"},owner);
  let bad=await call({action:"signup",displayName:"أ",clinicName:"عيادة أ مثال",username:"clinic-a",password:"password-a",activationCode:c1.code,consent:true});
  ok(bad.code===400,"old code cancelled by new");
  let A=await call({action:"signup",displayName:"طبيب أ مثال",clinicName:"عيادة أ مثال",username:"clinic-a",password:"password-a",activationCode:c2.code,consent:true});
  ok(A.ok&&A.patients.length===0,"clinic A created empty, no fake patients seeded");
  let reuse=await call({action:"signup",displayName:"x",clinicName:"x",username:"reuse",password:"password-x",activationCode:c2.code,consent:true});
  ok(reuse.code===400,"activation single-use");
  let cB=await call({action:"ownercode"},owner);
  let B=await call({action:"signup",displayName:"طبيب ب مثال",clinicName:"عيادة ب مثال",username:"clinic-b",password:"password-b",activationCode:cB.code,consent:true});
  ok(B.ok&&B.clinic.id!==A.clinic.id,"clinic B separate");
  let cR=await call({action:"ownercode"},owner);
  let race=await Promise.all([
    call({action:"signup",displayName:"r1",clinicName:"r1",username:"race1",password:"password-r",activationCode:cR.code,consent:true}),
    call({action:"signup",displayName:"r2",clinicName:"r2",username:"race2",password:"password-r",activationCode:cR.code,consent:true})]);
  ok(race.filter(x=>x.ok).length===1&&race.filter(x=>x.code===400).length===1,"activation race: exactly one wins");

  // Clinic A clinical data
  let p=await call({action:"act",token:A.token,kind:"patient",op:"add",item:{id:"x');alert(1);//",name:"مريض أ مثال",allergies:"SECRET-ALLERGY",chronic:"SECRET-CHRONIC"}});
  ok(p.ok&&!/['()]/.test(p.patients[0].id),"server generates safe id, client id ignored");
  const pid=p.patients[0].id;
  await call({action:"act",token:A.token,kind:"consultation",op:"add",item:{patientId:pid,diagnosis:"SECRET-DIAGNOSIS",reason:"ألم"}});
  await call({action:"act",token:A.token,kind:"document",op:"add",item:{patientId:pid,kind:"lab",title:"تحاليل SECRET-LAB",url:"data:image/png;base64,iVBORw0KGgo="}});
  await call({action:"act",token:A.token,kind:"work",op:"add",item:{patientId:pid,title:"SECRET-TREATMENT",detail:"SECRET-DETAIL",amountTotal:500}});
  let svg=await call({action:"act",token:A.token,kind:"document",op:"add",item:{patientId:pid,kind:"document",title:"x",url:"data:image/svg+xml;base64,PHN2Zz4="}});
  ok(svg.code===400,"SVG upload rejected");

  // Isolation server-side
  let bState=await call({action:"getstate",token:B.token});
  ok(!JSON.stringify(bState).includes("مريض أ مثال")&&!JSON.stringify(bState).includes("SECRET-DIAGNOSIS"),"B cannot see A data");
  let cross=await call({action:"getstate",token:B.token,clinicId:A.clinic.id});
  ok(cross.code===403,"cross-clinic direct request 403");
  let crossAct=await call({action:"act",token:B.token,clinicId:A.clinic.id,kind:"patient",op:"delete",item:{id:pid}});
  ok(crossAct.code===403,"cross-clinic write 403");
  let aState=await call({action:"getstate",token:A.token});
  ok(aState.patients.length===1&&JSON.stringify(aState).includes("SECRET-DIAGNOSIS"),"A data intact, doctor sees diagnosis");

  // Secretary: team code 15min, no diagnosis via API
  let tc=await call({action:"teamcode",token:A.token,role:"reception"});
  ok(tc.ok&&tc.expiresInSeconds===900,"team code 15min");
  let sec=await call({action:"jointeam",displayName:"سكرتيرة مثال",username:"sec-a",password:"password-s",teamCode:tc.code});
  ok(sec.ok&&sec.account.role==="reception","secretary joined A only");
  const secJson=JSON.stringify(sec);
  for(const secret of ["SECRET-DIAGNOSIS","SECRET-LAB","SECRET-TREATMENT","SECRET-DETAIL","SECRET-ALLERGY","SECRET-CHRONIC"])
    ok(!secJson.includes(secret),"secretary API state has no "+secret);
  ok(sec.consultations.length===0&&sec.prescriptions.length===0&&sec.labOrders.length===0,"secretary clinical collections empty server-side");
  let secDiag=await call({action:"act",token:sec.token,kind:"consultation",op:"add",item:{patientId:pid,diagnosis:"x"}});
  ok(secDiag.code===403,"secretary direct diagnosis write 403");
  let secDoc=await call({action:"act",token:sec.token,kind:"document",op:"add",item:{patientId:pid,kind:"lab",title:"تحاليل",url:"data:image/png;base64,iVBORw0KGgo="}});
  ok(secDoc.code===403,"secretary direct lab document 403");
  let secBackup=await call({action:"backup",token:sec.token});
  ok(secBackup.code===403,"secretary backup 403");
  let secCross=await call({action:"getstate",token:sec.token,clinicId:B.clinic.id});
  ok(secCross.code===403,"secretary cross-clinic 403");
  // team code reuse + expiry
  let tcReuse=await call({action:"jointeam",displayName:"x",username:"sec2",password:"password-s",teamCode:tc.code});
  ok(tcReuse.code===400,"team code single-use");
  let tc2=await call({action:"teamcode",token:A.token,role:"assistant"});
  globalThis.__db.team.at(-1).expires_at=Date.now()-1000;
  let expired=await call({action:"jointeam",displayName:"x",username:"sec3",password:"password-s",teamCode:tc2.code});
  ok(expired.code===400,"expired team code rejected");

  // Demo/trial cannot reach real data
  let demo=await call({action:"demologin",role:"doctor"});
  ok(demo.ok&&demo.clinic.isDemo,"demo login");
  ok(!JSON.stringify(demo).includes("مريض أ مثال")&&!JSON.stringify(demo).includes("SECRET-DIAGNOSIS"),"demo has no real clinic data");
  let demoCross=await call({action:"getstate",token:demo.token,clinicId:A.clinic.id});
  ok(demoCross.code===403,"demo direct real-clinic request 403");
  let demoTeam=await call({action:"teamadd",token:demo.token,displayName:"x",username:"demo-x",password:"password-x",role:"admin"});
  ok(demoTeam.code===403,"demo cannot create accounts");
  let demoSettings=await call({action:"settings",token:demo.token,name:"hacked"});
  ok(demoSettings.code===403,"demo cannot change settings");
  let demoSec=await call({action:"demologin",role:"reception"});
  ok(demoSec.consultations.length===0,"demo secretary no consultations");

  // Blocked account session dies; login lockout
  const accA=globalThis.__db.accounts.find(a=>a.username==="clinic-a"); accA.status="blocked";
  let blocked=await call({action:"getstate",token:A.token});
  ok(blocked.code===403,"blocked account existing session rejected");
  accA.status="approved";
  for(let i=0;i<5;i++) await call({action:"login",username:"clinic-b",password:"wrong"});
  let locked=await call({action:"login",username:"clinic-b",password:"password-b"});
  ok(locked.code===429,"login lockout after 5 fails");

  // Static: headers, esc, token storage note
  const vercel=JSON.parse(fs.readFileSync(path.join(root,"vercel.json"),"utf8"));
  const headers=JSON.stringify(vercel);
  for(const h of ["Content-Security-Policy","X-Content-Type-Options","X-Frame-Options","Strict-Transport-Security"])
    ok(headers.includes(h),"header "+h);
  const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
  ok(app.includes("const esc ="),"XSS esc helper present");
  ok(!app.includes("دقيقة وحدة")&&app.includes("15 دقيقة"),"UI says 15 minutes");
  console.log("security-tests: "+n+"/"+n+" passed");
})().catch(e=>{console.error(e);process.exit(1)});
