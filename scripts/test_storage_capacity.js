"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const init=(en,native,available=true)=>{
  const prefix=en?"en/":"";
  const {window:w}=new JSDOM(read(prefix+"file-tools.html"),{url:"https://example.test/techpomoshnik/"+prefix+"file-tools.html#file-capacity",runScripts:"outside-only"});
  const d=w.document, field=key=>d.querySelector("[data-capacity-"+key+"]");
  const fetchCalls=[];
  w.fetch=(...args)=>{fetchCalls.push(args);throw Error("unexpected request");};
  if(native){
    const tag=d.createElement("meta");
    tag.name="techpomoshnik-native-app";d.head.append(tag);
  }
  if(!available)w.BigInt=undefined;
  const results=d.createElement("section");results.id="toolSearchResults";
  const list=d.createElement("ul");list.id="toolSearchList";results.append(list);d.body.append(results);
  w.eval(read("file-tools.js"));w.eval(read("smart-search.js"));
  return {w,d,field,fetchCalls,calculator:w.TechPomoshnikFileTools.capacityPlan,form:d.querySelector("[data-file-capacity-form]")};
};
for(const en of [false,true])for(const native of [false,true]){
  const {w,d,field,fetchCalls,calculator,form}=init(en,native);
  const c=(changes={})=>calculator({free:"16",freeUnit:"GB",file:"750",fileUnit:"MB",number:"12",reserve:"2",reserveUnit:"GB",disk:"",...changes});
  const sample=c();
  assert.equal(sample.total,9000000000n);
  assert.equal(sample.needed,11000000000n);
  assert.equal(sample.remaining,5000000000n);
  assert.equal(sample.maxFiles,18n);
  assert.equal(c({file:"1,5",fileUnit:"GB",number:"10",reserve:"1"}).exact,true);
  assert.equal(c({file:"1.5",fileUnit:"GiB",number:"10",reserve:"1"}).remaining,-1106127360n);
  assert.equal(c({reserve:"20"}).maxFiles,0n);
  assert.equal(c({free:"0"}).remaining,-11000000000n);
  assert.equal(c({file:"0.001",fileUnit:"B",number:"1",free:"1.9",freeUnit:"B",reserve:""}).exact,true);
  assert.equal(c({file:"1e6"}).invalid,"file");
  assert.equal(c({file:"0"}).invalid,"file");
  assert.equal(c({file:"1,000.5"}).invalid,"file");
  assert.equal(c({file:"3.000000"}).invalid,"file");
  assert.equal(c({free:"-1"}).invalid,"free");
  assert.equal(c({number:"1.5"}).invalid,"number");
  assert.equal(c({number:"1000001"}).invalid,"number");
  assert.equal(c({number:"0"}).invalid,"number");
  assert.equal(c({fileUnit:"constructor"}).invalid,"file");
  assert.equal(c({reserve:"900000000000000000"}).invalid,"reserve");
  assert.equal(c({file:"4294967295",fileUnit:"B",number:"1",disk:"fat32"}).fat,false);
  assert.equal(c({file:"4294967296",fileUnit:"B",number:"1",disk:"fat32"}).fat,true);
  assert.equal(c({file:"4",fileUnit:"GiB",number:"1",disk:"fat32"}).fat,true);
  assert.equal(c({file:"4",fileUnit:"GB",number:"1",disk:"fat32"}).fat,false);
  assert.equal(c({file:"4",fileUnit:"GiB",number:"1"}).fat,false);
  assert.equal(c({file:"1",fileUnit:"TiB",number:"1000000",reserve:"1",reserveUnit:"TB"}).total,1099511627776000000n);
  assert.equal(form.hidden,false);
  assert.equal(d.querySelector("[data-file-capacity-unavailable]").hidden,true);
  const submit=()=>{
    const event=new w.Event("submit",{bubbles:true,cancelable:true});
    form.dispatchEvent(event);assert.equal(event.defaultPrevented,true);
  };
  submit();assert.equal(d.activeElement,field("free"));
  assert.equal(field("free").getAttribute("aria-invalid"),"true");
  field("example").click();
  assert.equal(field("free").hasAttribute("aria-invalid"),false);
  assert.equal(field("summary").dataset.result,"match");
  assert.match(field("summary").textContent,/5.*GB/);
  assert.equal(field("output").hidden,false);
  assert.equal(field("scale").hidden,false);
  assert.equal(field("short").hidden,true);
  assert.equal(field("fat").hidden,true);
  assert.deepEqual([...field("scale").querySelectorAll("[data-capacity-size]")].map(e=>e.style.inlineSize),
    ["100%","56.25%","12.5%"]);

  assert.equal(field("output").children[2].textContent.endsWith("18"),true);
  field("disk").value="fat32";
  field("file").value="4";field("file-unit").value="GiB";
  field("number").value="1";
  submit();assert.match(field("summary").textContent,/FAT32/);
  assert.equal(field("summary").dataset.result,"different");
  assert.equal(field("fat").hidden,false);
  assert.equal(field("short").hidden,true);
  field("free").value="1";
  submit();
  assert.equal(field("fat").hidden,false);
  assert.equal(field("short").hidden,false);
  field("free").value="16";

  field("disk").value="";
  field("disk").dispatchEvent(new w.Event("change",{bubbles:true}));
  assert.equal(field("output").hidden,true);
  assert.equal(field("scale").hidden,true);
  assert.equal(field("fat").hidden,true);
  assert.equal(field("short").hidden,true);
  assert.equal(field("summary").textContent,"");
  submit();assert.equal(field("summary").dataset.result,"match");
  form.reset();
  assert.equal(field("free").value,"");
  assert.equal(field("file").value,"");
  assert.equal(field("number").value,"1");
  assert.equal(field("summary").textContent,"");
  for(const [query,target] of en?[
    ["will files fit on this drive","capacity"],["calculate free space","capacity"],["fat32 file limit","capacity"],
    ["sha-256 checksum","checksum"],["hash this file","checksum"],["file copy time","transfer"]
  ]:[
    ["хватит ли места для файлов","capacity"],["файл не влезает на флешку","capacity"],["fat32 большой файл","capacity"],
    ["sha-256 файла","checksum"],["проверить хеш файла","checksum"],["сколько времени копировать файл","transfer"]
  ]){
    const tools=w.createToolSearch(en?"en":"ru")(query);
    assert.ok(tools.some(t=>t.url===`file-tools.html#file-${target}`),query);
  }
  for(const query of en?["free up space","how to clean RAM","password hash","Windows Update error 0x80070070","why does the file download stop"]:["как освободить место","как почистить озу","хеш пароля","почему загрузка файла останавливается"]){
    assert.ok(!w.createToolSearch(en?"en":"ru")(query).some(t=>t.url.startsWith("file-tools.html")),query);
  }
  assert.deepEqual(fetchCalls,[]);
  assert.equal(w.localStorage.length,0);
  assert.equal(w.sessionStorage.length,0);
  assert.equal(w.location.search,"");
  w.close();
}
const old=init(true,true,false);
assert.equal(old.form.hidden,true);
assert.equal(old.d.querySelector("[data-file-capacity-unavailable]").hidden,false);
assert.equal(old.calculator({}).invalid,"unsupported");
old.w.close();
console.log("Storage estimator in RU/EN and native mode: exact boundaries, units, validation, actions, search and privacy.");
