"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const root=path.join(__dirname,".."),code=fs.readFileSync(path.join(root,"file-tools.js"),"utf8");
for(const locale of ["","en/"]){
 const {window:w}=new JSDOM(fs.readFileSync(path.join(root,locale,"file-tools.html"),"utf8"),{url:"https://example.test/techpomoshnik/"+locale+"file-tools.html",runScripts:"outside-only"});
 const doc=w.document,traffic=[];
 w.fetch=(...x)=>{traffic.push(x);throw Error()};
 const marker=doc.createElement("meta"); marker.name="techpomoshnik-native-app";doc.head.append(marker);
 w.eval(code);
 const {classify,getExtension,expectedHex,toHex,transferEstimate}=w.TechPomoshnikFileTools;
 const bytes=(...x)=>new Uint8Array(x);
 const data=(s)=>new Uint8Array(Buffer.from(s));
 assert.equal(classify(bytes(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a)),"png");
 assert.equal(classify(bytes(0x89,0x50,0x4e,0x47)),"");
 assert.equal(classify(bytes(0xff,0xd8,0xff)),"jpeg");
 assert.equal(classify(bytes(0x50,0x4b,0x05,0x06)),"zip");
 assert.equal(classify(data("RIFF\0\0\0\0WEBP")),"webp");
 assert.equal(classify(data("%PDF-1.4")),"pdf");
 assert.equal(classify(data("MZ")),"mz");
 assert.equal(classify(data("<script>alert(1)</script>")),"");
 assert.equal(classify(data("RIFF\0\0\0\0TEST")),"");
 assert.equal(getExtension("report.final.PDF"),"pdf");
 assert.equal(getExtension("user disclosed nothing"),"");
 assert.equal(expectedHex("A0 ".repeat(32)),"a0".repeat(32));
 assert.equal(expectedHex("a0 ".repeat(31)),"");
 assert.equal(expectedHex("x".repeat(64)),"");
 assert.equal(toHex(bytes(0,1,15,255)),"00010fff");
 assert.equal(transferEstimate("75","MB","10","Mbit/s"),60);
 assert.equal(transferEstimate("2,5","GiB","128","MiB/s"),20);
 for(const args of [["0","GB","32","MB/s"],["2","bogus","32","MB/s"],["2","GB","0","MB/s"],["Infinity","GiB","7","MB/s"],["2","GiB","3e3","MB/s"],["2","constructor","3","MB/s"]])
   assert.equal(transferEstimate(...args),null);
 const calc=doc.querySelector("[data-file-transfer-form]");
 assert.equal(calc.hidden,false,"APK still has the offline estimator");
 assert.equal(doc.querySelector("[data-file-controls]").hidden,true,"APK does not claim to open a browser-only file picker");
 const input=key=>doc.querySelector("[data-file-transfer-"+key+"]");
 input("size").value="75";input("rate").value="10";
 calc.dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
 assert.equal(input("result").dataset.result,"match");
 assert.match(input("result").textContent,locale?/1 min/:/1 мин/);
 assert.equal(w.localStorage.length,0);assert.deepEqual(traffic,[]);w.close();
}
console.log("Bilingual file-tool tests: bounded signatures, extensions, SHA formatting, binary/decimal rates, no network or storage, and Android fallback.");

(async()=>{
 for(const locale of ["","en/"]){
  const {window:w}=new JSDOM(fs.readFileSync(path.join(root,locale,"file-tools.html"),"utf8"),{url:"https://appassets.androidplatform.net/assets/site/"+locale+"file-tools.html",runScripts:"outside-only"});
  const doc=w.document, marker=doc.createElement("meta"), calls=[];
  marker.name="techpomoshnik-native-app";doc.head.append(marker);
  const bridge=w.TechPomoshnikLocalFile={postMessage(request){calls.push(request);}};
  w.eval(code);
  const q=(name)=>doc.querySelector("[data-file-"+name+"]");
  const send=async(reply)=>{
   bridge.onmessage({data:JSON.stringify(reply)});
   await new Promise(setImmediate);
  };
  assert.equal(q("controls").hidden,false);
  assert.equal(q("input").hidden,true);
  assert.equal(q("native-pick").hidden,false);
  q("native-pick").click();
  assert.deepEqual(calls,["pick:1"]);
  await send({id:"3",result:"picked",name:"wrong.pdf",size:8,prefix:""});
  assert.equal(q("report").hidden,true);
  await send({id:"1",result:"picked",name:"example.pdf",size:8,prefix:"JVBERi0xLjQ="});
  assert.equal(q("report").hidden,false);
  assert.equal(q("kind").textContent,"PDF");
  assert.equal(q("name").textContent,"example.pdf");
  q("hash-start").click();
  assert.deepEqual(calls,["pick:1","hash:2"]);
  assert.equal(q("native-pick").disabled,true);
  const hash="a0".repeat(32);
  q("hash-expected").value=hash;
  await send({id:"2",result:"hashed",hash});
  assert.equal(q("hash-match").dataset.result,"match");
  assert.equal(q("hash-value").value,hash);
  q("native-pick").click();
  assert.equal(q("hash-start").disabled,true);
  await send({id:"3",result:"cancel"});
  assert.equal(q("hash-start").disabled,false);
  assert.equal(q("hash-value").value,hash);
  q("clear").click();
  await send({id:"4",result:"cleared"});
  assert.deepEqual(calls,["pick:1","hash:2","pick:3","clear:4"]);
  assert.equal(q("report").hidden,true);
  assert.equal(q("hash-value").value,"");
  assert.equal(w.localStorage.length,0);
  w.close();
 }
 console.log("Android bridge selection, stale responses, cancellation, comparison and clear verified in both locales.");
})().catch(error=>{console.error(error);process.exitCode=1});
