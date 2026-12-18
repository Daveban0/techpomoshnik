"use strict";
const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");const read=f=>fs.readFileSync(path.join(root,f));
const worker=read("service-worker.js").toString();
const preload=worker.match(/const CORE_FILES = \[([\s\S]*?)\];/);
assert.ok(preload,"a cold-start offline shell contains a bounded inventory");
const files=Array.from(preload[1].matchAll(/"([^"]+)"/g),m=>m[1]);
assert.equal(files.length,new Set(files).size,"no redundant precache entries");
assert.ok(files.length<=74,`cold-start request budget exceeded (${files.length} assets)`);
const size=files.reduce((sum,file)=>sum+(/\.(?:png|ico)$/.test(file)?read(file).length:zlib.gzipSync(read(file)).length),0);
assert.ok(size<340*1024,`cold offline transfer budget exceeded (${Math.round(size/1024)} KiB gzip estimate)`);
for(const file of ["index.html","en/index.html"]){
 const page=read(file);
 assert.ok(page.length<112*1024,`${file} exceeds the mobile document budget`);
 assert.ok(!page.includes('steps:['),"do not preload the full guide text on the homepage");
 assert.ok(page.includes('const drawGuideCards'),"guide discovery is retained");
}
console.log(`${files.length} initial files, about ${Math.round(size/1024)} KiB compressed; both home documents within the mobile budget.`);
