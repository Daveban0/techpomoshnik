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
  window.TechPomoshnikFileTools=Object.freeze({classify,getExtension});
  const host=document.querySelector("[data-file-tools]");
  if(!host)return;
  const q=name=>host.querySelector("[data-file-"+name+"]");
  const controls=q("controls"), file=q("input"), clear=q("clear"), output=q("report"), status=q("status");
  const native=Boolean(document.querySelector('meta[name="techpomoshnik-native-app"]'));
  const en=document.documentElement.lang==="en";
  const copy=en?{
    read:"Reading the first bytes on this device…", empty:"Empty file: there are no bytes to identify.",
    done:"File details ready. No content was uploaded.", error:"Could not read these bytes. The file was not changed.",
    unknown:"Unknown or unsupported signature",zip:"ZIP-family container (including some APKs and documents)",
    mz:"MZ signature, often a Windows executable",bmff:"ISO media container, not an exact file type",
    mismatch:"The recognized family differs from the extension. This alone does not mean the file is dangerous.",
    bytes:"bytes", selected:"File cleared."
  }:{
    read:"Читаем первые байты на этом устройстве…", empty:"Файл пуст: нет байтов для определения типа.",
    done:"Сведения готовы. Ничего не отправлено.", error:"Не удалось прочитать байты. Файл не изменён.",
    unknown:"Сигнатура не найдена или не поддерживается",zip:"Семейство ZIP (включая некоторые APK и документы)",
    mz:"Сигнатура MZ, часто у исполняемого файла Windows",bmff:"Семейство ISO Media, не точный тип файла",
    mismatch:"Семейство формата не совпадает с расширением. Это само по себе не означает, что файл опасен.",
    bytes:"байт", selected:"Файл убран."
  };
  if(native||typeof window.Blob?.prototype?.arrayBuffer!=="function") {
    q("native").hidden=false;
    return;
  }
  controls.hidden=false;
  const fmt=new Intl.NumberFormat(en?"en":"ru",{maximumFractionDigits:2});
  const typeNames={png:"PNG",jpeg:"JPEG",gif:"GIF",webp:"WebP",wave:"WAV / WAVE",pdf:"PDF",zip:copy.zip,
    seven:"7-Zip",rar:"RAR",gzip:"GZIP",mz:copy.mz,bmff:copy.bmff};
  function humanSize(value) {
    const full=fmt.format(value)+" "+copy.bytes;
    if(value<1024)return full;
    const units=["KiB","MiB","GiB","TiB"];
    let quotient=value,index=-1;
    while(quotient>=1024&&index<units.length-1){quotient/=1024;index++;}
    return fmt.format(quotient)+" "+units[index]+" ("+full+")";
  }
  let selected=null, revision=0;
  const afterSelection=[];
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
      const bytes=new Uint8Array(await next.slice(0,32).arrayBuffer());
      if(target!==revision)return;
      const kind=classify(bytes);
      q("kind").textContent=typeNames[kind]??copy.unknown;
      status.textContent=kind&&ext&&!typeExtensions[kind].includes(ext)?copy.mismatch:copy.done;
    }catch(_){if(target===revision){q("kind").textContent=copy.unknown;status.textContent=copy.error;}}
  }
  file.addEventListener("change",()=>load(file.files?.[0]??null));
  clear.addEventListener("click",()=>{file.value="";load(null);status.textContent=copy.selected;file.focus();});
})();
