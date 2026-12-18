/* Local metadata only. No file execution, rendering, persistent storage or network. */
(() => {
  "use strict";
  function classify(bytes) {
    const starts=(...example)=>example.every((value,index)=>bytes[index]===value);
    const ascii=(offset,text)=>[...text].every((char,index)=>bytes[offset+index]===char.charCodeAt(0));
    if(starts(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a))return "png";
    if(starts(0xff,0xd8,0xff))return "jpeg";
    if(ascii(0,"GIF87a")||ascii(0,"GIF89a"))return "gif";
    if(ascii(0,"RIFF")&&ascii(8,"WEBP"))return "webp";
    if(ascii(0,"RIFF")&&ascii(8,"WAVE"))return "wave";
    if(ascii(0,"%PDF-"))return "pdf";
    if(starts(0x50,0x4b,0x03,0x04)||starts(0x50,0x4b,0x05,0x06)||starts(0x50,0x4b,0x07,0x08))return "zip";
    if(starts(0x37,0x7a,0xbc,0xaf,0x27,0x1c))return "seven";
    if(starts(0x52,0x61,0x72,0x21,0x1a,0x07))return "rar";
    if(starts(0x1f,0x8b,0x08))return "gzip";
    if(starts(0x4d,0x5a))return "mz";
    if(ascii(4,"ftyp")&&bytes.length>=12)return "bmff";
    return "";
  }
  const typeExtensions={png:["png"],jpeg:["jpg","jpeg","jpe"],gif:["gif"],webp:["webp"],wave:["wav"],
    pdf:["pdf"],zip:["zip","apk","aab","jar","docx","xlsx","pptx","odt","ods","odp","epub"],
    seven:["7z"],rar:["rar"],gzip:["gz","tgz"],mz:["exe","dll","scr"],bmff:["mp4","m4a","mov","m4v","heic","heif","avif","3gp"]};
  const getExtension=name=>/\.([a-z0-9]{1,12})$/i.exec(name)?.[1].toLowerCase()??"";
  const toHex=buffer=>Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,"0")).join("");
  const expectedHex=value=>{
    const normalized=String(value).replace(/\s/g,"").toLowerCase();
    return /^[a-f0-9]{64}$/.test(normalized)?normalized:"";
  };
  const sizeUnits={B:1,KB:1000,KiB:1024,MB:1e6,MiB:2**20,GB:1e9,GiB:2**30};
  const rateUnits={"Mbit/s":1e6/8,"MB/s":1e6,"MiB/s":2**20};
  const decimal=raw=>{
    const text=String(raw).trim();
    if(!/^(?:[0-9]{1,13}(?:[.,][0-9]{1,5})?|[.,][0-9]{1,5})$/.test(text))return null;
    return Number(text.replace(",","."));
  };
  function transferEstimate(rawSize,sizeUnit,rawRate,rateUnit){
    const size=decimal(rawSize),rate=decimal(rawRate);
    if(size===null||rate===null||size<=0||rate<=0||!Object.prototype.hasOwnProperty.call(sizeUnits,sizeUnit)||!Object.prototype.hasOwnProperty.call(rateUnits,rateUnit))return null;
    const seconds=size*sizeUnits[sizeUnit]/(rate*rateUnits[rateUnit]);
    return Number.isFinite(seconds)&&seconds>0&&seconds<=Number.MAX_SAFE_INTEGER?seconds:null;
  }
  // Integer arithmetic so exactly 4 GiB, and exactly one byte under it,
  // always produce different FAT32 answers. Round available space down.
  function capacityBytes(raw, unit, roundUp) {
    const units={...sizeUnits,TB:1e12,TiB:2**40};
    const m=/^([0-9]{0,18})(?:[.,]([0-9]{1,5}))?$/.exec(String(raw).trim());
    if(!m||!(m[1]||m[2])||!Object.prototype.hasOwnProperty.call(units,unit))return null;
    const den=BigInt(10**(m[2]||"").length);
    const top=BigInt((m[1]||"0")+(m[2]||""))*BigInt(units[unit]);
    const rounded=(top+(roundUp?den-BigInt(1):BigInt(0)))/den;
    return rounded<=BigInt("1000000000000000000")?rounded:null;
  }
  function capacityPlan(values) {
    if(typeof BigInt!=="function")return {invalid:"unsupported"};
    const zero=BigInt(0), fatLimit=BigInt("4294967295");
    const free=capacityBytes(values.free,values.freeUnit,false);
    const file=capacityBytes(values.file,values.fileUnit,true);
    const reserve=capacityBytes(String(values.reserve).trim()||"0",values.reserveUnit,true);
    const n=String(values.number).trim();
    if(free===null)return {invalid:"free"};
    if(file===null||file===zero)return {invalid:"file"};
    if(!/^[0-9]{1,7}$/.test(n)||Number(n)<1||Number(n)>1e6)return {invalid:"number"};
    if(reserve===null)return {invalid:"reserve"};
    const total=file*BigInt(n),needed=total+reserve;
    const remaining=free-needed, fileSpace=free>reserve?free-reserve:zero;
    const exact=remaining===zero;
    const fat=values.disk==="fat32"&&file>fatLimit;
    return {free,reserve,total,needed,remaining,maxFiles:fileSpace/file,exact,fat};
  }
  window.TechPomoshnikFileTools=Object.freeze({classify,getExtension,expectedHex,toHex,transferEstimate,capacityPlan});
  const host=document.querySelector("[data-file-tools]");
  if(!host)return;
  const q=name=>host.querySelector("[data-file-"+name+"]");
  const controls=q("controls"), file=q("input"), clear=q("clear"), output=q("report"), status=q("status");
  const native=Boolean(document.querySelector('meta[name="techpomoshnik-native-app"]'));
  const bridge = native && typeof window.TechPomoshnikLocalFile?.postMessage==="function"
    ? window.TechPomoshnikLocalFile : null;
  let pendingNative=null, sequence=0;
  if(bridge) {
    bridge.onmessage=event=>{
      let reply;
      try{reply=JSON.parse(event.data);}catch(_){return;}
      if(!pendingNative||reply?.id!==pendingNative.id)return;
      const job=pendingNative;pendingNative=null;
      window.clearTimeout(job.timeout);
      job.done(reply);
    };
  }
  function nativeRequest(operation) {
    return new Promise(resolve=>{
      if(!bridge||pendingNative){resolve({result:"busy"});return;}
      const id=String(++sequence);
      const timeout=window.setTimeout(()=>{
        if(pendingNative?.id!==id)return;
        pendingNative=null;resolve({result:"error"});
      },operation==="pick"?180000:35000);
      pendingNative={id,timeout,done:resolve};
      try{bridge.postMessage(operation+":"+id);}
      catch(_) {window.clearTimeout(timeout);pendingNative=null;resolve({result:"error"});}
    });
  }
  const en=document.documentElement.lang==="en";
  const copy=en?{
    read:"Reading the first bytes on this device…", empty:"Empty file: there are no bytes to identify.",
    done:"File details ready. No content was uploaded.", error:"Could not read these bytes. The file was not changed.",
    unknown:"Unknown or unsupported signature",zip:"ZIP-family container (including some APKs and documents)",
    mz:"MZ signature, often a Windows executable",bmff:"ISO media container, not an exact file type",
    mismatch:"The recognized family differs from the extension. This alone does not mean the file is dangerous.",
    bytes:"bytes", selected:"File cleared.", unnamed:"Selected document", unknownSize:"Size not reported by the file provider",
    cancelled:"No file was selected.", picking:"Choose a local file in Android’s picker.",
    refused:"Could not open the file here. Choose another file or open the web version.", large:"The file may be too large for this check."
  }:{
    read:"Читаем первые байты на этом устройстве…", empty:"Файл пуст: нет байтов для определения типа.",
    done:"Сведения готовы. Ничего не отправлено.", error:"Не удалось прочитать байты. Файл не изменён.",
    unknown:"Сигнатура не найдена или не поддерживается",zip:"Семейство ZIP (включая некоторые APK и документы)",
    mz:"Сигнатура MZ, часто у исполняемого файла Windows",bmff:"Семейство ISO Media, не точный тип файла",
    mismatch:"Семейство формата не совпадает с расширением. Это само по себе не означает, что файл опасен.",
    bytes:"байт", selected:"Файл убран.", unnamed:"Выбранный документ", unknownSize:"Приложение для файлов не сообщило размер",
    cancelled:"Файл не выбран.", picking:"Выбери локальный файл в окне Android.",
    refused:"Не удалось открыть файл здесь. Выбери другой или открой веб-версию.", large:"Файл может быть слишком большим для проверки."
  };
  const fmt=new Intl.NumberFormat(en?"en":"ru",{maximumFractionDigits:2});
  const typeNames={png:"PNG",jpeg:"JPEG",gif:"GIF",webp:"WebP",wave:"WAV / WAVE",pdf:"PDF",zip:copy.zip,
    seven:"7-Zip",rar:"RAR",gzip:"GZIP",mz:copy.mz,bmff:copy.bmff};
  function humanSize(value) {
    if(value===null)return copy.unknownSize;
    const full=fmt.format(value)+" "+copy.bytes;
    if(value<1024)return full;
    const units=["KiB","MiB","GiB","TiB"];
    let quotient=value,index=-1;
    while(quotient>=1024&&index<units.length-1){quotient/=1024;index++;}
    return fmt.format(quotient)+" "+units[index]+" ("+full+")";
  }
  let selected=null, revision=0;
  const afterSelection=[];
  const calc=q("transfer-form");
  if(calc){
    const size=q("transfer-size"),sizeUnit=q("transfer-size-unit"),rate=q("transfer-rate"),rateUnit=q("transfer-rate-unit");
    const use=q("transfer-use"),result=q("transfer-result");
    const other=q("transfer-other"),otherUnit=q("transfer-other-unit"),compare=q("transfer-compare");
    function duration(seconds) {
      let total=Math.ceil(seconds);
      const day=Math.floor(total/86400);total%=86400;
      const hr=Math.floor(total/3600);total%=3600;
      const min=Math.floor(total/60),sec=total%60;
      const parts=[];
      if(day)parts.push(fmt.format(day)+(en?" d":" д"));
      if(hr)parts.push(fmt.format(hr)+(en?" h":" ч"));
      if(min)parts.push(fmt.format(min)+(en?" min":" мин"));
      if(sec&&!day&&!hr)parts.push(fmt.format(sec)+(en?" s":" с"));
      return parts.join(" ");
    }
    function clearEstimate() { result.textContent="";delete result.dataset.result; }
    const paint=()=>{
      const seconds=transferEstimate(size.value,sizeUnit.value,rate.value,rateUnit.value);
      clearEstimate();
      if(seconds===null){
        result.textContent=en?"Enter a positive size and rate within a realistic range.":"Введи положительный размер и скорость в разумных пределах.";
        result.dataset.result="different";
        return;
      }
      const first=(en?"About ":"Примерно ")+duration(seconds);
      if(compare.open&&other.value.trim()){
        const second=transferEstimate(size.value,sizeUnit.value,other.value,otherUnit.value);
        if(second===null){
          result.textContent=en?"Enter a valid second rate or clear that field.":"Укажи допустимую вторую скорость или очисти это поле.";
          result.dataset.result="different";
          return;
        }
        const roundedDifference=Math.abs(Math.ceil(second)-Math.ceil(seconds));
        const summary=roundedDifference===0
          ?(en?"Same time when rounded.":"После округления время совпадает.")
          :(en?(second<seconds?"The second is faster by about ":"The first is faster by about "):
             (second<seconds?"Вторая быстрее примерно на ":"Первая быстрее примерно на "))+duration(roundedDifference)+".";
        result.textContent=(en?"First: ":"Первая: ")+duration(seconds)+(en?". Second: ":". Вторая: ")+duration(second)+". "+summary;
      }else result.textContent=first+(en?" at a steady rate.":" при постоянной скорости.");
      result.dataset.result="match";
    };
    calc.addEventListener("submit",event=>{event.preventDefault();paint();});
    calc.addEventListener("input",clearEstimate);
    calc.addEventListener("reset",clearEstimate);
    compare.addEventListener("toggle",clearEstimate);
    use.addEventListener("click",()=>{
      if(!selected||!Number.isFinite(selected.size)||selected.size<=0)return;
      size.value=String(selected.size);sizeUnit.value="B";result.textContent="";delete result.dataset.result;rate.focus();
    });
    afterSelection.push(()=>{use.hidden=!selected||!Number.isFinite(selected.size)||selected.size<=0;});
    calc.hidden=false;
  }
  const capacity=q("capacity-form");
  if(capacity&&typeof BigInt==="function"){
    const get=key=>capacity.querySelector("[data-capacity-"+key+"]");
    const controls=["free","free-unit","file","file-unit","number","reserve","reserve-unit","disk"];
    const fields=Object.fromEntries(controls.map(key=>[key,get(key)]));
    const summary=get("summary"), metrics=get("output"), stats=[...metrics.querySelectorAll("[data-capacity-metric]")];
    const sample=get("example"), use=get("use");
    const scale=get("scale"),short=get("short"),fat=get("fat");
    const scales=[...scale.querySelectorAll("[data-capacity-size]")];
    const values=[...scale.querySelectorAll("[data-capacity-value]")];

    const intFmt=new Intl.NumberFormat(en?"en":"ru");
    const local=en?{
      free:"Enter the free space, from zero to one exabyte.",
      file:"Enter a positive file size of up to one exabyte.",
      number:"Enter a whole number from 1 to 1,000,000.",
      reserve:"Enter the space to leave free, or leave this blank.",
      fat:"FAT32 cannot store a file of 4 GiB or more, even with enough space. Try a compatible drive. Do not format over files you need.",
      fail:bytes=>"Short by "+bytes+" with that reserve.",
      fit:bytes=>"Fits by size. Beyond your reserve, "+bytes+" will still be free.",
      exact:"Fits exactly by the numbers, with nothing beyond your reserve. Leave extra room for a real copy.",
      bytes:" bytes"
    }:{
      free:"Укажи свободное место: от нуля до одного эксабайта.",
      file:"Укажи положительный размер файла до одного эксабайта.",
      number:"Введи целое число от 1 до 1 000 000.",
      reserve:"Укажи размер запаса или оставь поле пустым.",
      fat:"FAT32 не принимает файл от 4 ГиБ, даже если свободного места достаточно. Выбери совместимый диск и не форматируй накопитель с нужными файлами.",
      fail:bytes=>"С учётом запаса не хватает "+bytes+".",
      fit:bytes=>"По объёму помещается. Сверх запаса останется "+bytes+".",
      exact:"По расчёту помещается впритык, без места сверх запаса. Для реального копирования лучше оставить больше.",
      bytes:" байт"
    };
    const exactBytes=value=>intFmt.format(value)+local.bytes;
    function displayBytes(value){
      const size=Number(value);
      if(size<1e6)return exactBytes(value);
      const idx=Math.min(5,Math.floor(Math.log10(size)/3));
      const units=["","KB","MB","GB","TB","PB"];
      return "≈ "+fmt.format(size/Math.pow(1000,idx))+" "+units[idx]+" ("+exactBytes(value)+")";
    }
    function clearPlan(){
      for(const field of Object.values(fields)){
        field.removeAttribute("aria-invalid");field.removeAttribute("aria-describedby");
      }
      summary.textContent="";delete summary.dataset.result;
      metrics.hidden=true;
      scale.hidden=true;short.hidden=true;fat.hidden=true;
      for(const field of values)field.textContent="";

      for(const item of stats)item.textContent="";
    }
    function renderPlan(){
      clearPlan();
      const p=capacityPlan({
        free:fields.free.value,freeUnit:fields["free-unit"].value,
        file:fields.file.value,fileUnit:fields["file-unit"].value,
        number:fields.number.value,
        reserve:fields.reserve.value,reserveUnit:fields["reserve-unit"].value,
        disk:fields.disk.value
      });
      if(p.invalid){
        summary.dataset.result="different";summary.textContent=local[p.invalid];
        fields[p.invalid].setAttribute("aria-invalid","true");
        fields[p.invalid].setAttribute("aria-describedby",summary.id);
        fields[p.invalid].focus();return;
      }
      const zero=BigInt(0);
      summary.dataset.result=p.fat||p.remaining<zero?"different":"match";
      summary.textContent=p.fat?(p.remaining<zero?local.fail(exactBytes(-p.remaining))+" ":"")+local.fat
        :p.remaining<zero?local.fail(displayBytes(-p.remaining))
        :p.exact?local.exact:local.fit(displayBytes(p.remaining));
      [stats[0].textContent,stats[1].textContent,stats[2].textContent]=[displayBytes(p.total),displayBytes(p.needed),intFmt.format(p.maxFiles)];
      metrics.hidden=false;
      const axis=p.free>p.needed?p.free:p.needed;
      const amounts=[p.free,p.total,p.reserve];
      for(const [index,element] of scales.entries()){
        const width=Number(amounts[index]*BigInt(10000)/axis)/100;
        element.style.inlineSize=width+"%";
      }
      amounts.forEach((value,i)=>values[i].textContent=displayBytes(value));
      scale.hidden=false;short.hidden=p.remaining>=zero;fat.hidden=!p.fat;

    }
    capacity.addEventListener("submit",event=>{event.preventDefault();renderPlan();});
    capacity.addEventListener("input",clearPlan);capacity.addEventListener("change",clearPlan);
    capacity.addEventListener("reset",clearPlan);
    sample.addEventListener("click",()=>{
      for(const [key,value] of Object.entries({free:"16","free-unit":"GB",file:"750","file-unit":"MB",number:"12",reserve:"2","reserve-unit":"GB",disk:""})){
        fields[key].value=value;
      }
      renderPlan();
    });
    use.addEventListener("click",()=>{
      if(!selected||!Number.isSafeInteger(selected.size)||selected.size<=0)return;
      fields.file.value=String(selected.size);fields["file-unit"].value="B";
      clearPlan();fields.free.focus();
    });
    afterSelection.push(()=>{use.hidden=!selected||!Number.isSafeInteger(selected.size)||selected.size<=0;});
    q("capacity-unavailable").hidden=true;capacity.hidden=false;
  }
  if(native) q("native").hidden=false;
  if(!bridge&&(native||typeof window.Blob?.prototype?.arrayBuffer!=="function"))return;
  controls.hidden=false;
  const nativePick=q("native-pick");
  if(bridge) {
    file.hidden=true;
    const label=host.querySelector('label[for="file-choice"]');
    if(label)label.hidden=true;
    nativePick.hidden=false;
    nativePick.addEventListener("click",async()=>{
      if(pendingNative)return;
      nativePick.disabled=true;clear.disabled=true;
      const action=q("hash-start"), wasDisabled=action.disabled;
      action.disabled=true;status.textContent=copy.picking;
      const answer=await nativeRequest("pick");
      nativePick.disabled=false;clear.disabled=false;action.disabled=wasDisabled;
      if(answer.result==="cancel"){status.textContent=copy.cancelled;return;}
      if(answer.result!=="picked"||typeof answer.name!=="string"|| typeof answer.prefix!=="string"
        ||answer.prefix.length>44){status.textContent=copy.refused;return;}
      try{
        const prefix=Uint8Array.from(atob(answer.prefix),char=>char.charCodeAt(0));
        if(prefix.length>32)throw Error("metadata response");
        const size=Number.isSafeInteger(answer.size)&&answer.size>=0?answer.size:null;
        await load({name:answer.name.slice(0,180)||copy.unnamed,size,prefix,localNative:true});
      }catch(_){status.textContent=copy.refused;}
    });
  }
  async function load(next) {
    const target=++revision;
    selected=next;
    for(const hook of afterSelection)hook();
    clear.hidden=!next;
    output.hidden=!next;
    status.textContent=next?copy.read:"";
    if(!next)return;
    const ext=getExtension(next.name);
    q("name").textContent=next.name;q("size").textContent=humanSize(next.size);
    q("ext").textContent=ext?"."+ext:"—";q("kind").textContent="…";
    if(next.size===0){q("kind").textContent=copy.unknown;status.textContent=copy.empty;return;}
    try {
      const bytes=next.localNative?next.prefix:new Uint8Array(await next.slice(0,32).arrayBuffer());
      if(target!==revision)return;
      const kind=classify(bytes);
      q("kind").textContent=typeNames[kind]??copy.unknown;
      status.textContent=kind&&ext&&!typeExtensions[kind].includes(ext)?copy.mismatch:copy.done;
    }catch(_){if(target===revision){q("kind").textContent=copy.unknown;status.textContent=copy.error;}}
  }
  file.addEventListener("change",()=>load(file.files?.[0]??null));
  clear.addEventListener("click",()=>{
    if(pendingNative)return;
    if(bridge)nativeRequest("clear");
    file.value="";load(null);status.textContent=copy.selected;
    (bridge?nativePick:file).focus();
  });
  const hashButton=q("hash-start"), hashControl=q("hash-controls"), hashStatus=q("hash-status");
  const hashValue=q("hash-value"), hashOutput=q("hash-output"), hashExpected=q("hash-expected"), match=q("hash-match");
  if((bridge||(window.isSecureContext && typeof window.crypto?.subtle?.digest==="function")) && hashButton){
    const maxBytes=64*1024*1024;
    const H=en?{
      choose:"Choose a file first.",limit:"This file exceeds the 64 MiB browser limit. Its checksum was not calculated.",
      working:"Calculating on this device…",ready:"SHA-256 ready.",error:"Could not calculate the checksum. The file was not changed.",
      invalid:"Enter exactly 64 hexadecimal characters.",
      equal:"The calculated and expected values match.",diff:"The values differ. Verify the source and the file version before using the download.",
      copied:"Checksum copied.",manual:"The checksum is selected. Copy it manually."
    }:{
      choose:"Сначала выбери файл.",limit:"Файл больше 64 МиБ. Контрольная сумма не вычислялась.",
      working:"Вычисляем на этом устройстве…",ready:"SHA-256 готова.",error:"Не удалось вычислить сумму. Файл не изменён.",
      invalid:"Введи ровно 64 шестнадцатеричных символа.",
      equal:"Вычисленная и ожидаемая суммы совпали.",diff:"Суммы различаются. Перед использованием проверь источник и версию файла.",
      copied:"Сумма скопирована.",manual:"Сумма выделена. Скопируй её вручную."
    };
    let running=false;
    function verdict(){
      match.textContent="";
      delete match.dataset.result;
      const expected=hashExpected.value.trim();
      if(!hashValue.value||!expected)return;
      const normalized=expectedHex(expected);
      if(!normalized){match.textContent=H.invalid;return;}
      const same=normalized===hashValue.value;
      match.dataset.result=same?"match":"different";
      match.textContent=same?H.equal:H.diff;
    }
    function ready(){
      hashButton.disabled=running||!selected||selected.size>maxBytes;
      if(bridge){nativePick.disabled=running;clear.disabled=running;}
      if(!selected)hashStatus.textContent=H.choose;
      else if(selected.size>maxBytes)hashStatus.textContent=H.limit;
    }
    afterSelection.push(()=>{
      hashValue.value="";hashOutput.hidden=true;
      hashStatus.textContent="";
      verdict();ready();
    });
    hashButton.addEventListener("click",async()=>{
      if(running||!selected||selected.size>maxBytes)return;
      const source=selected,target=revision;
      running=true;ready();hashValue.value="";hashOutput.hidden=true;verdict();
      hashStatus.textContent=H.working;
      try{
        let digest;
        if(source.localNative) {
          const reply=await nativeRequest("hash");
          if(reply.result==="large"){if(target===revision)hashStatus.textContent=H.limit;return;}
          if(reply.result!=="hashed"||typeof reply.hash!=="string"||!/^[0-9a-f]{64}$/.test(reply.hash))throw Error("native digest unavailable");
          digest=reply.hash;
        } else {
          const bytes=await source.arrayBuffer();
          if(target!==revision)return;
          digest=toHex(await window.crypto.subtle.digest("SHA-256",bytes));
        }
        if(target!==revision)return;
        hashValue.value=digest;hashOutput.hidden=false;
        hashStatus.textContent=H.ready;verdict();
      }catch(_){if(target===revision)hashStatus.textContent=H.error;}
      finally{running=false;ready();}
    });
    hashExpected.addEventListener("input",verdict);
    q("hash-copy").addEventListener("click",async()=>{
      if(!hashValue.value)return;
      const selectedHash=hashValue.value;
      try{
        await navigator.clipboard.writeText(selectedHash);
        if(hashValue.value===selectedHash)hashStatus.textContent=H.copied;
      }catch(_){
        if(hashValue.value===selectedHash){hashValue.focus();hashValue.select();hashStatus.textContent=H.manual;}
      }
    });
    q("hash-unavailable").hidden=true;hashControl.hidden=false;ready();
  }
})();
