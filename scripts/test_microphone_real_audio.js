"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const http=require("node:http");
const path=require("node:path");
const chromium=require("@sparticuz/chromium");
const puppeteer=require("puppeteer-core");
const root=path.resolve(__dirname,"..");
const app=path.join(root,"android-app","app","src","main","assets","site");
const formats={".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png"};
async function main(){
  const server=http.createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,"http://127.0.0.1");
      const [_,mode,...rest]=u.pathname.split("/");
      const base=mode==="app"?app:mode==="web"?root:null;
      const target=base&&path.resolve(base,decodeURIComponent(rest.join("/")));
      if(!target||!target.startsWith(base+path.sep))throw Error("path");
      const bytes=await fs.readFile(target);
      res.writeHead(200,{"Content-Type":formats[path.extname(target)]||"application/octet-stream"}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try{
    const chrome=process.env.CHROME_BIN;
    browser=await puppeteer.launch({
      executablePath:chrome||await chromium.executablePath(),
      args:chrome?["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]:
        chromium.args.filter(a=>a!=="--single-process"&&a!=="--mute-audio"),
    });
    const origin="http://127.0.0.1:"+server.address().port;
    const context=await browser.createBrowserContext();
    for(const [platform,locale] of [["web",""],["app","en/"]]){
      const page=await context.newPage();
      await page.goto(origin+"/"+platform+"/"+locale+"diagnostics.html#mic-test",{waitUntil:"load"});
      await page.waitForSelector("[data-mic-start]",{visible:true});
      await page.evaluate(()=>{
        const OriginalAudioContext=window.AudioContext;
        // The real analyser and MediaStream pipeline are used, but there is
        // no real microphone, permission bypass, or physical audio playback.
        window.AudioContext=class extends OriginalAudioContext{
          constructor(options){super({...options,sinkId:{type:"none"}});}
        };
        window.qaCaptured=[];
        navigator.mediaDevices.getUserMedia=async constraints=>{
          if(!constraints.audio||constraints.video)throw Error("Expected an audio-only request");
          const audio=new window.AudioContext(), target=audio.createMediaStreamDestination();
          const source=audio.createOscillator(), gain=audio.createGain();
          source.frequency.value=440;gain.gain.value=0.3;
          source.connect(gain);gain.connect(target);source.start();
          window.qaFixture=audio;
          await audio.resume();
          window.qaCaptured.push(target.stream);
          return target.stream;
        };
      });
      assert.equal(await page.evaluate(()=>window.qaCaptured.length),0);
      await page.$eval("[data-mic-start]",el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await page.click("[data-mic-start]");
      await page.waitForFunction(()=>document.querySelectorAll("[data-mic-segment].lit").length>0,{timeout:10000}).catch(async()=>{
        const details=await page.evaluate(()=>({status:document.querySelector("[data-mic-status]")?.textContent,
          tracks:window.qaCaptured.map(s=>s.getAudioTracks().map(t=>[t.readyState,t.muted,t.getSettings()])),
          timer:document.querySelector("[data-mic-timer]")?.textContent}));
        assert.fail("Deterministic audio fixture did not illuminate the meter on "+platform+": "+JSON.stringify(details));
      });
      assert.equal(await page.evaluate(()=>window.qaCaptured[0].getVideoTracks().length),0);
      await page.waitForFunction(()=>/Signal detected|Сигнал есть/.test(document.querySelector("[data-mic-status]").textContent));
      await page.click("[data-mic-stop]");
      assert.equal(await page.evaluate(()=>window.qaCaptured[0].getAudioTracks()[0].readyState),"ended");
      assert.equal(await page.$$eval("[data-mic-segment].lit",bars=>bars.length),0);
      await page.evaluate(()=>window.qaFixture.close());
      await page.close();
    }
    await context.close();
    console.log("The website and the packaged Android page react to real WebAudio samples from a deterministic oscillator; Stop releases capture and clears the meter.");
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
