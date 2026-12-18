"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
(async()=>{
 for(const prefix of ["","en/"]){
  const {window}=new JSDOM(fs.readFileSync(prefix+"devices.html","utf8"),{
   url:"https://example.test/techpomoshnik/"+prefix+"devices.html?note=private#compare-devices=android-phone,windows-pc",
   runScripts:"outside-only"
  });
  const doc=window.document;
  window.matchMedia=()=>({matches:true,addEventListener(){}});
  window.requestAnimationFrame=fn=>fn();
  doc.getElementById("compare-devices").scrollIntoView=()=>{};
  for(const name of ["site-theme.js","device-compare-link.js"])window.eval(fs.readFileSync(name,"utf8"));
  window.eval([...doc.scripts].find(s=>s.textContent.includes("const devices=")).textContent);
  const a=doc.getElementById("deviceCompareA"), b=doc.getElementById("deviceCompareB");
  assert.deepEqual([a.value,b.value],["android-phone","windows-pc"]);
  assert.equal(doc.querySelectorAll(".device-compare-table thead th").length,3);
  assert.equal(doc.querySelector(".device-compare-copy").disabled,false);
  doc.querySelector(".device-compare-copy").click();
  await new Promise(resolve=>setImmediate(resolve));
  const field=doc.getElementById("deviceCompareLink");
  assert.equal(field.value,"https://daveban0.github.io/techpomoshnik/"+prefix+"devices.html#compare-devices=android-phone,windows-pc");
  assert.equal(doc.activeElement,field);
  const helper=window.TechPomoshnikCompareLink, ids=["android-phone","windows-pc"];
  assert.equal(helper.read("#compare-devices=android-phone,android-phone",ids),null);
  assert.equal(helper.read("#compare-devices=android-phone,unknown",ids),null);
  assert.equal(helper.build("javascript:alert(1)",["android-phone","windows-pc"],ids),"");
  doc.querySelector(".device-compare-swap").click();
  assert.ok(doc.querySelector(".device-compare-manual").hidden);
  assert.deepEqual([a.value,b.value],["windows-pc","android-phone"]);
  doc.querySelector(".device-compare-reset").click();
  assert.equal(doc.querySelector(".device-compare-copy").disabled,true);
  window.close();
 }
 console.log("Bilingual device links: approved category IDs, private URL cleanup, share fallback, swap and reset pass.");
})().catch(err=>{console.error(err);process.exitCode=1;});
