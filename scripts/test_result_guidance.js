const {readFileSync} = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {JSDOM} = require("jsdom");
const guides=["01","02","03","04","06","08","12","13"];
const files=new Map(guides.map(id=>["guide-"+id+".html","interpret-result"]));
for (const [file,id] of [["apps.html","before-install"],["devices.html","check-compatibility"],["diagnostics.html","choose-check"]]) files.set(file,id);
module.exports={guides,files};
if(require.main===module){
 for(const prefix of ["","en/"]){
  const read=file=>new JSDOM(readFileSync(path.resolve(__dirname,"..",prefix,file),"utf8"),{url:"https://example.test/techpomoshnik/"+prefix+file});
  const headings=new Set();
  for(const [file,id] of files){
   const {window}=read(file), d=window.document;
   const section=d.querySelector("#"+id);
   assert.equal(d.querySelectorAll("#"+id).length,1,file);
   const heading=d.getElementById(section.getAttribute("aria-labelledby"));
   assert.ok(heading?.matches("h2") && section.contains(heading),file);
   assert.ok(!headings.has(heading.textContent),file);
   headings.add(heading.textContent);
   const outcomes=[...section.querySelectorAll("li")];
   assert.equal(outcomes.length,3,file);
   for(const outcome of outcomes) assert.ok(outcome.querySelector("strong")&&outcome.textContent.trim().length>95,file);
   for(const a of section.querySelectorAll("a[href]")){
    const href=a.getAttribute("href");
    if(href.startsWith("https://"))continue;
    const dest=new URL(href,d.URL);
    assert.ok(dest.pathname.startsWith("/techpomoshnik/"+prefix),href);
    const target=read(dest.pathname.slice(("/techpomoshnik/"+prefix).length));
    if(dest.hash) assert.ok(target.window.document.getElementById(dest.hash.slice(1)),href);
    target.window.close();
   }
   window.close();
  }
  const home=read("index.html");
  for(const id of ["04","06"]) assert.ok(home.window.document.querySelector(`#first-checks details a[href="guide-${id}.html#interpret-result"]`));
  assert.equal(home.window.document.querySelectorAll("#first-checks details").length,8);
  home.window.close();
 }
 console.log("Bilingual result guidance, named sections, decision branches and linked targets passed.");
}
