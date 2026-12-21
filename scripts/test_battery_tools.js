"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
for(const locale of ["","en/"]){
 const {window:w}=new JSDOM(read(locale+"battery-tools.html"),{url:"https://example.test/techpomoshnik/"+locale+"battery-tools.html",runScripts:"outside-only"});
 const d=w.document,q=s=>d.querySelector(s),panel=k=>q('[data-battery-panel="'+k+'"]');
 const a=panel("a"),b=panel("b"),field=(p,k)=>p.querySelector("[data-battery-"+k+"]");
 const f=q("[data-battery-form]"),t=q("[data-battery-result]");
 let wall=5000000,requests=[];
 w.Date.now=()=>wall;w.fetch=(...data)=>{requests.push(data);throw Error("unexpected network");};
 w.eval(read("battery-tools.js"));
 assert.equal(f.hidden,false);
 const {measurement}=w.TechPomoshnikBattery;
 for(const args of [[50,90,90],[100,101,5],["39.5",19,25],[65,11,0],[90,30,4321],[" ",42,36],[40,32,"3e2"],[-4,3,150]])
   assert.equal(measurement(...args),null);
 assert.equal(measurement("73","67","30").rate,12);
 assert.equal(measurement("73","72","30").uncertain,true);
 const enter=(p,values)=>["start","end","duration"].forEach((key,i)=>{field(p,key).value=values[i];});
 const submit=()=>f.dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
 enter(a,[80,74,60]);submit();
 assert.match(t.textContent,locale?/6 points over 60 min/:/6 п. п. за 60 мин/);
 b.open=true;enter(b,[82,80,60]);submit();
 assert.match(t.textContent,locale?/Second.*2 points over 60 min/:/Второй.*2 п. п. за 60 мин/);
 field(a,"timer").click();assert.equal(field(b,"timer").disabled,true);
 wall+=125000;field(a,"timer").click();
 assert.equal(field(a,"duration").value,"2");
 assert.match(field(a,"clock").textContent,/2:05/);
 assert.equal(field(b,"timer").disabled,false);
 field(b,"timer").click();
 wall+=500;field(b,"timer").click();
 assert.equal(field(b,"duration").value,"60","A sub-minute timer never overwrites a typed result");
 f.reset();
 assert.equal(field(a,"clock").textContent,"0:00");
 assert.equal(t.textContent,"");
 assert.equal(b.open,false);
 assert.equal(w.localStorage.length,0);assert.deepEqual(requests,[]);
 w.close();
}
console.log("Battery math, precision cautions, reset, elapsed time, timer exclusivity and no network/storage pass in both languages.");

for(const prefix of ["","en/"]){
  const {window:w}=new JSDOM(read(prefix+"battery-tools.html"),{
    url:"https://example.test/techpomoshnik/"+prefix+"battery-tools.html#battery-capacity",runScripts:"outside-only"
  });
  const q=s=>w.document.querySelector(s);
  const form=q("[data-battery-capacity]"), d=q("[data-capacity-design]"), full=q("[data-capacity-full]");
  const output=q("[data-capacity-result]");
  const submit=()=>form.dispatchEvent(new w.Event("submit",{cancelable:true,bubbles:true}));
  assert.equal(form.hidden,true);
  assert.ok(q("#battery-capacity p").textContent.length>40,"The manual calculation remains readable without JavaScript");
  assert.match(q("#battery-capacity > p:nth-of-type(2)").textContent,/80%/);
  w.fetch=()=>{throw Error("Unexpected external request");};
  w.eval(read("battery-tools.js"));
  assert.equal(form.hidden,false);
  q("[data-capacity-example]").click();
  assert.match(output.textContent,/80[\s\u00a0]*%/);
  d.value="50\u202f000";full.value="40,000";submit();
  assert.match(output.textContent,/80[\s\u00a0]*%/);
  full.value="51 000";submit();
  assert.match(output.textContent,/102[\s\u00a0]*%/);
  assert.match(output.textContent,prefix?/Above 100%/u:/Выше 100%/u);
  d.value="0";full.value="40,5";submit();
  assert.equal(d.getAttribute("aria-invalid"),"true");
  assert.equal(full.getAttribute("aria-invalid"),"true");
  assert.equal(w.document.activeElement,d);
  assert.doesNotMatch(output.textContent,/102/);
  d.value="50000";d.dispatchEvent(new w.Event("input",{bubbles:true}));
  assert.equal(output.textContent,"");
  w.dispatchEvent(new w.Event("pagehide"));
  assert.equal(d.value,"");assert.equal(full.value,"");assert.equal(output.textContent,"");
  assert.equal(w.localStorage.length,0);
  assert.equal(w.location.search,"");
  w.close();
}
console.log("Battery capacity tool handles pasted grouping, zero/invalid numbers, above 100%, and clears without transmission or storage.");
