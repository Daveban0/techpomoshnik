#!/usr/bin/env node
"use strict";
// Reproducible static-content smoke load. This never targets a live URL and
// does not predict the limits of GitHub Pages/CDNs. It binds only to loopback.
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),http=require("node:http"),path=require("node:path");
const {gzipSync}=require("node:zlib"),{performance}=require("node:perf_hooks");
const root=path.resolve(__dirname,"..");
const users=120, readsPerUser=20;
const files=["index.html","en/index.html","diagnostics.html","connection-help.html","en/connection-help.html","guide-03.html","guide-78.html","site.css","smart-search.js","pwa.js","service-worker.js"];
const types={html:"text/html; charset=utf-8",css:"text/css",js:"application/javascript"};
const percentage=(values,p)=>values[Math.min(values.length-1,Math.ceil((p/100)*values.length)-1)];
(async()=>{
 const filesByURL=new Map();
 for(const name of files){
  const raw=await fs.readFile(path.join(root,name));
  filesByURL.set("/techpomoshnik/"+name,{body:gzipSync(raw),type:types[name.split(".").pop()]});
 }
 const server=http.createServer((request,response)=>{
  const item=filesByURL.get(request.url);
  if(request.method!=="GET"||!item){response.writeHead(404).end();return;}
  response.writeHead(200,{"Content-Type":item.type,"Content-Encoding":"gzip","Content-Length":item.body.length}).end(item.body);
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const agent=new http.Agent({keepAlive:true,maxSockets:users});
 const stats=[];let failed=0,totalBytes=0;
 const started=performance.now();
 try {
  await Promise.all(Array.from({length:users},async(_,user)=>{
   for(let i=0;i<readsPerUser;i++)await new Promise((resolve,reject)=>{
    const url="/techpomoshnik/"+files[(user*3+i)%files.length];
    const t=performance.now();
    const handle=http.get({host:"127.0.0.1",port:server.address().port,path:url,agent},resp=>{
     let size=0;resp.on("data",chunk=>size+=chunk.length);
     resp.on("end",()=>{
      if(resp.statusCode!==200||size!==filesByURL.get(url).body.length)failed++;
      totalBytes+=size;stats.push(performance.now()-t);resolve();
     });
     resp.on("aborted",()=>reject(Error("Incomplete local response")));
    });
    handle.setTimeout(5000,()=>handle.destroy(Error("Loopback request timeout")));handle.on("error",reject);
   });
  }));
  const elapsed=performance.now()-started;stats.sort((a,b)=>a-b);
  assert.equal(stats.length,users*readsPerUser);
  assert.equal(failed,0,"static loopback fixture returned an invalid status or body length");
  console.log(JSON.stringify({target:"loopback static fixture only",users,requests:stats.length,failed,p50ms:+percentage(stats,50).toFixed(1),p95ms:+percentage(stats,95).toFixed(1),p99ms:+percentage(stats,99).toFixed(1),seconds:+(elapsed/1000).toFixed(2),transferredKiB:Math.round(totalBytes/1024)}));
 }finally{agent.destroy();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
