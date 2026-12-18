const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{for(const path of ['apps.html','en/apps.html']){
 const {window:w}=new JSDOM(fs.readFileSync(path,'utf8'),{url:'https://example.test/'+path,runScripts:'outside-only'});
 w.eval(fs.readFileSync('site-theme.js','utf8'));
 for(const s of w.document.querySelectorAll('script:not([src])')) if(!s.type)w.eval(s.textContent);
 const q=s=>w.document.querySelector(s),tick=()=>new Promise(r=>setImmediate(r)),copied=[];
 const copy=q('#appsCopyList');
 q('#share-apps').open=true;
 assert.equal(copy.disabled,true);
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>copied.push(s)},configurable:true});
 const buttons=[...w.document.querySelectorAll('.app-save')].slice(0,2);
 const expected=buttons.map(b=>[b.dataset.appName,b.closest('article').querySelector('.app-link').href]);
 buttons.forEach(b=>b.click());assert.equal(copy.disabled,false);assert.equal(copied.length,0);
 q('#search').value='abcdefnomatch';q('#search').dispatchEvent(new w.Event('input'));
 assert.equal(w.document.querySelectorAll('#grid article').length,0);
 copy.click();await tick();assert.equal(copied.length,1);assert.equal(copied[0].split('\n\n').length,3);
 for(const [name,url] of expected){assert.ok(copied[0].includes(name));assert.ok(copied[0].includes(url));}
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}},configurable:true});
 copy.click();await tick();const area=q('#appsExportText');assert.equal(q('#appsExportFallback').hidden,false);assert.equal(area.value,copied[0]);assert.equal(area.selectionEnd,area.value.length);
 w.localStorage.removeItem('techpomoshnik-apps-shortlist-v1');w.dispatchEvent(new w.StorageEvent('storage',{key:'techpomoshnik-apps-shortlist-v1'}));
 assert.equal(copy.disabled,true);assert.equal(area.value,'');assert.equal(q('#appsExportFallback').hidden,true);
 console.log(path+' passed empty, composition, filtered out selections, copy-on-click, denial fallback and cross-tab clear');
}})().catch(e=>{console.error(e);process.exit(1)});
