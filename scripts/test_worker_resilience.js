"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("service-worker.js","utf8");
const {webcrypto}=require("node:crypto");
const base="https://unit.example/techpomoshnik/";
function makeWorker(){
  const callbacks={},stores=new Map(),requests=[];
  let httpStatus=200,nowHangs=false,peak=0,active=0,skipped=0,stallWrite=null;
  const self={registration:{scope:base},addEventListener(type,handler){callbacks[type]=handler;},async skipWaiting(){skipped++;},clients:{async claim(){}}};
  const caches={async open(name){
    if(!stores.has(name))stores.set(name,new Map());
    const map=stores.get(name);
    return {async match(key){return map.get(key);},async delete(key){return map.delete(key);},async put(key,value){if(stallWrite&&key.includes('delayed-write'))await stallWrite;map.set(key,value);}};
  },async match(key,{cacheName}){return stores.get(cacheName)?.get(key);},async keys(){return [...stores.keys()];},async delete(key){return stores.delete(key);}};
  const fetch=async(resource,opts={})=>{
    const url=resource?.url??resource;
    requests.push(url);active++;peak=Math.max(active,peak);
    try{
      if(nowHangs)await new Promise((resolve,reject)=>{
        if(opts.signal.aborted)reject(Error("already stopped"));
        else opts.signal.addEventListener("abort",()=>reject(Error("origin did not respond")),{once:true});
      });
      await Promise.resolve();
      return {url,status:httpStatus,ok:httpStatus<300,type:"basic",clone(){return this;}};
    }finally{active--;}
  };
  vm.runInNewContext(source,{self,caches,fetch,Response,URL,Promise,AbortController,crypto:webcrypto,setTimeout:(fn,ms)=>setTimeout(fn,ms===3200||ms===8000?20:ms),clearTimeout});
  const lifecycle=type=>{let task;callbacks[type]({waitUntil(p){task=p;}});return task;};
  const navigate=(file,mode="navigate")=>{let response,lifetime;callbacks.fetch({request:{url:base+file,method:"GET",mode},respondWith(p){response=p;},waitUntil(p){lifetime=p;}});return{response,lifetime};};
  const message=(type,extra={})=>{let work;const events=[];callbacks.message({data:{type,...extra},ports:[{postMessage(event){events.push(event);}}],waitUntil(p){work=p;}});return Promise.resolve(work).then(()=>events);};
  return{requests,stores,lifecycle,navigate,message,get peak(){return peak;},get skipped(){return skipped;},setStatus(value){httpStatus=value;},hang(){nowHangs=true;},unstall(){nowHangs=false;},stallCache(p){stallWrite=p;}};
}
(async()=>{
 const fresh=makeWorker();await fresh.lifecycle("install");await fresh.lifecycle("activate");
 assert.equal(fresh.skipped,1);assert.ok(fresh.peak<=6,"one cold visitor starts no more than six precache transfers at once");
 assert.ok(fresh.requests.length<=70,"cold installation does not pull optional pages");
 assert.ok(!fresh.requests.includes(base+"en/apps.html"));
 const prior=makeWorker();
 const unchanged=await fs.promises.readFile("en/battery-tools.html");
 const changed=await fs.promises.readFile("en/devices.html");
 changed[0]^=0xff; // Same length but different content cannot be carried forward.
 const legacy=new Map([[base+"en/battery-tools.html",new Response(unchanged)],[base+"en/devices.html",new Response(changed)]]);
 prior.stores.set("techpomoshnik-shell-v100",legacy);
 await prior.lifecycle("install");
 await prior.lifecycle("activate");
 assert.ok(!prior.stores.has("techpomoshnik-shell-v100"));
 assert.ok(!prior.requests.includes(base+"en/battery-tools.html"),"an unchanged previously available optional page was reused without making a request");
 prior.setStatus(503);
 assert.equal((await prior.navigate("en/battery-tools.html").response).status,200);
 assert.equal((await prior.navigate("en/devices.html").response).status,503,"same length does not authorize stale content");
 const over=makeWorker();over.setStatus(429);
 await assert.rejects(over.lifecycle("install"),/retain the active version/);
 assert.equal(over.skipped,0,"a failed upgrade cannot replace the active offline worker");
 assert.ok(over.requests.length<=6,"a rate-limited host is not flooded with more install requests");

 fresh.setStatus(429);
 assert.equal((await fresh.navigate("").response).status,200,"a visitor opens the authenticated local snapshot during rate limiting");
 assert.equal((await fresh.navigate("uncached.html").response).status,429,"no invented successful status for an uncached page");
 fresh.setStatus(500);
 assert.equal((await fresh.navigate("en/").response).url,base+"en/index.html");
 fresh.setStatus(404);
 assert.equal((await fresh.navigate("").response).status,404,"an origin 404 is never hidden by stale cached content");
 fresh.hang();
 assert.equal((await fresh.navigate("").response).url,base+"index.html","a stalled origin falls back after the bounded deadline");
 const retained=new Map([[base+"en/guide-81.html",{url:base+"en/guide-81.html",status:200}]]);
 fresh.stores.set("techpomoshnik-shell-device-v1-windows-en",retained);
 const namesBefore=[...fresh.stores.keys()];
 assert.equal((await fresh.navigate("en/guide-81.html").response).url,base+"en/guide-81.html");
 assert.deepEqual([...fresh.stores.keys()],namesBefore,"no empty download caches from a stalled request");
 fresh.unstall();fresh.setStatus(200);
 const invalidCount=fresh.requests.length;
 for(const file of ["../privacy.html","en/apps.html?secret=hidden","network-signal.txt","https://other.example/en/apps.html","not-known.html"])await fresh.message("WARM_VISITED_PAGE",{file});
 assert.equal(fresh.requests.length,invalidCount,"only whitelisted same-site public paths are warmed, without private query parameters");
 await fresh.message("WARM_VISITED_PAGE",{file:"en/battery-tools.html"});
 assert.ok(fresh.requests.includes(base+"en/battery-tools.html"));
 assert.ok(fresh.requests.includes(base+"battery-tools.js"));
 fresh.setStatus(503);
 assert.equal((await fresh.navigate("en/battery-tools.html").response).url,base+"en/battery-tools.html");
 fresh.setStatus(429);
 const countLimited=fresh.requests.length;
 const partial=await fresh.message("CACHE_OFFLINE_GUIDES",{language:"all"});
 assert.ok(partial.at(-1).failed>0);
 assert.ok(fresh.requests.length-countLimited<=4,"optional full pack stops after its first rate-limited batch");
 fresh.setStatus(200);
 const active=fresh.message("CACHE_OFFLINE_GUIDES",{language:"starter-en"});
 assert.equal((await fresh.message("CLEAR_OFFLINE_GUIDES",{language:"starter-en"}))[0].type,"offline-guides-busy");
 assert.equal((await fresh.message("CACHE_OFFLINE_GUIDES",{language:"ru"}))[0].type,"offline-guides-busy");
 assert.equal((await active).at(-1).cached,8);

 let release;const stored=new Promise(r=>{release=r;});fresh.stallCache(stored);
 const route=fresh.navigate("delayed-write.html");
 const result=await Promise.race([route.response,new Promise((_,reject)=>setTimeout(()=>reject(Error("Cache write blocked navigation")),100))]);
 assert.equal(result.status,200,"respond before the write completes with the right status");
 let cacheFinished=false;route.lifetime.then(()=>{cacheFinished=true;});await Promise.resolve();assert.equal(cacheFinished,false);
 release();await route.lifetime;
 assert.equal(cacheFinished,true,"the service worker keeps the deferred cache write alive");
 assert.equal(fresh.navigate("network-signal.txt","cors").response,undefined,"the real network test bypasses the offline worker");
 console.log("Bounded startup and offline packs, failed-update rollback, 429/500/hang fallback, genuine 404, private-safe warm visits, and nonblocking cache writes all passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
