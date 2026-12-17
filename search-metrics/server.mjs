import { createServer } from "node:http";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { TOPICS } from "./categories.mjs";

const RESULTS = ["found","empty"], LANGS = ["ru","en"];
const LIMIT = 256;
function valid(x){
  return x && typeof x==="object" && !Array.isArray(x) &&
    Object.keys(x).sort().join(",")==="lang,result,topic" && TOPICS.includes(x.topic) &&
    RESULTS.includes(x.result) && LANGS.includes(x.lang);
}
function awaitBody(req){
  return new Promise((ok,fail)=>{
    let parts=[],size=0;
    req.on("data",chunk=>{
      size+=chunk.length;
      if(size>LIMIT){parts=[];fail(new Error("limit"));return;}
      parts.push(chunk);
    });
    req.on("end",()=>{if(size<=LIMIT)ok(Buffer.concat(parts).toString("utf8"));});
    req.on("error",fail);
    req.on("aborted",()=>fail(new Error("aborted")));
  });
}
export async function makeMetricsServer({file,origin}){
  if(!file||!origin||new URL(origin).origin!==origin||!origin.startsWith("https://"))
    throw new Error("Provide an aggregate file and an exact HTTPS origin");
  const path=resolve(file);await mkdir(dirname(path),{recursive:true,mode:0o700});
  let counts={};
  try{
    const stored=JSON.parse(await readFile(path,"utf8"));
    for(const lang of LANGS)for(const topic of TOPICS)for(const result of RESULTS){
      const key=[lang,topic,result].join(":");
      if(Number.isSafeInteger(stored[key])&&stored[key]>0)counts[key]=stored[key];
    }
  }catch(err){if(err.code!=="ENOENT")throw err;}
  let queue=Promise.resolve(),pending=0;
  function increment(event){
    const key=[event.lang,event.topic,event.result].join(":");
    const result=queue.then(async()=>{
      const next={...counts,[key]:Math.min(Number.MAX_SAFE_INTEGER,(counts[key]??0)+1)};
      await writeFile(path+".tmp",JSON.stringify(next)+"\n",{mode:0o600});
      await rename(path+".tmp",path);
      counts=next;
    });
    queue=result.catch(()=>{});
    return result;
  }
  return createServer({requestTimeout:5000,headersTimeout:4000,maxHeaderSize:4096},async(req,res)=>{
    const send=(status)=>{res.statusCode=status;res.end();};
    res.setHeader("Cache-Control","no-store");
    if(req.url!=="/search-metrics")return send(404); // No query strings or stats read endpoint.
    if(req.headers.origin!==origin)return send(403);
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    if(req.method==="OPTIONS"){
      res.setHeader("Access-Control-Allow-Methods","POST");
      res.setHeader("Access-Control-Allow-Headers","Content-Type");
      return send(204);
    }
    if(req.method!=="POST")return send(405);
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]??""))return send(415);
    if(Number(req.headers["content-length"])>LIMIT)return send(413);
    if(pending>=64)return send(503);
    pending++;
    try{
      let body;
      try{body=JSON.parse(await awaitBody(req));}catch{return send(400);}
      if(!valid(body))return send(400);
      try{await increment(body);return send(204);}catch{return send(503);}
    }finally{pending--;}
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const service=await makeMetricsServer({file:process.env.METRICS_FILE,origin:process.env.SITE_ORIGIN});
    const port=Number(process.env.PORT??8080);
    if(!Number.isInteger(port)||port<1||port>65535)throw new Error("Invalid port");
    service.listen(port,"127.0.0.1",()=>console.info("Search metrics is listening on loopback."));
  }catch{
    console.error("Search metrics could not start. Check SITE_ORIGIN, METRICS_FILE and PORT.");
    process.exitCode=1;
  }
}
