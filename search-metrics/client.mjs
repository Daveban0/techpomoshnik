import { topicForQuery } from "./categories.mjs";

export function prepareEvent(query, hit, language) {
  if(typeof query!=="string"||!query.trim())return null;
  return {topic:topicForQuery(query),result:hit?"found":"empty",lang:language==="en"?"en":"ru"};
}

function connect() {
  const meta=document.querySelector('meta[name="search-metrics-endpoint"]');
  const form=document.getElementById("searchForm");
  const input=form?.querySelector('input[type="search"]');
  if(!meta?.content||!form||!input)return;
  let url;
  try {url=new URL(meta.content);}catch{return;}
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash)return;
  const en=document.documentElement.lang==="en", key="techpomoshnik-search-metrics-opt-in-v1";
  const label=document.createElement("label");
  const consent=document.createElement("input");
  consent.type="checkbox";
  try{consent.checked=localStorage.getItem(key)==="yes";}catch{}
  label.style.cssText="display:flex;align-items:flex-start;gap:.45rem;min-height:44px;margin:6px 0;color:#e5efff";
  label.append(consent, document.createTextNode(en
    ?"Share search topic and whether results were found (never what you typed). Optional."
    :"Передавать тему поиска и факт наличия результатов, но не введённый текст. Необязательно."));
  form.insertAdjacentElement("afterend",label);
  consent.addEventListener("change",()=>{
    try{if(consent.checked)localStorage.setItem(key,"yes");else localStorage.removeItem(key);}catch{}
  });
  form.addEventListener("submit",()=>{
    if(!consent.checked)return;
    const event=prepareEvent(input.value,Boolean(document.querySelector("#grid .card")),en?"en":"ru");
    if(!event)return;
    void fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(event),
      credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",keepalive:true}).catch(()=>{});
  });
}
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",connect,{once:true});
