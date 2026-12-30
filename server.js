const http = require("http"), fs = require("fs"), path = require("path");
const api = require("./api/index.js");
const types = {".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".json":"application/json",".webmanifest":"application/manifest+json",".apk":"application/vnd.android.package-archive"};
http.createServer(async (req,res)=>{
  if(req.url.startsWith("/api")){
    let b=""; req.on("data",c=>b+=c); req.on("end",()=>{ req.body=b; api(req,res); }); return;
  }
  let f = path.join(__dirname,"public",req.url==="/"?"index.html":req.url.split("?")[0]);
  fs.readFile(f,(e,d)=>{ if(e){res.statusCode=404;res.end("not found");return;}
    res.setHeader("Content-Type",types[path.extname(f)]||"application/octet-stream"); res.end(d); });
}).listen(process.env.PORT||3000,()=>console.log("dalil-aliyada on",process.env.PORT||3000));
