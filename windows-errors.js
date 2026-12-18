/* Look up public error codes locally. No logs, storage or external requests. */
(() => {
  "use strict";
  const root=document.querySelector("[data-error-library]");
  if(!root)return;
  const en=document.documentElement.lang==="en";
  const q=(key)=>root.querySelector("[data-error-"+key+"]");
  const input=q("input"),clear=q("clear"),status=q("status");
  const cards=[...root.querySelectorAll("[data-update-code]")];
  const format=en?"Enter eight hexadecimal digits, optionally prefixed by 0x. Example: 0x80070070.":"Введи восемь шестнадцатеричных символов, можно с 0x. Например, 0x80070070.";
  const unknown=en?"This code is not in the reference. Check update history or use the official help link near the bottom.":"Этого кода нет в справочнике. Проверь журнал обновлений или открой официальную справку внизу страницы.";
  function codes(raw){
    const text=raw.slice(0,96).normalize("NFKC").replace(/0х(?=[0-9a-f])/giu,"0x").trim();
    if(/^(?:0x)?[0-9a-f]{8}$/i.test(text))return [text.slice(-8).toUpperCase()];
    return [...new Set([...text.matchAll(/(?:^|[^\p{L}\p{N}])0x([0-9a-f]{8})(?![\p{L}\p{N}])/giu)].map(match=>match[1].toUpperCase()))];
  }
  function showAll(){
    cards.forEach(card=>{card.hidden=false;});
    input.removeAttribute("aria-invalid");status.textContent="";
  }
  q("form").addEventListener("submit",event=>{
    event.preventDefault();
    const text=input.value.trim();
    if(!text){showAll();clear.hidden=true;return;}
    clear.hidden=false;
    const tokens=codes(text);
    input.toggleAttribute("aria-invalid",!tokens.length);
    if(!tokens.length){
      showAll();input.setAttribute("aria-invalid","true");status.textContent=format;return;
    }
    const matches=cards.filter(card=>tokens.includes(card.dataset.updateCode));
    if(!matches.length){
      showAll();status.textContent=unknown;return;
    }
    cards.forEach(card=>{card.hidden=!matches.includes(card);});
    input.removeAttribute("aria-invalid");
    status.textContent=en?`Found: ${matches.length}.`:`Найдено: ${matches.length}.`;
    matches[0].querySelector("h2").focus();
  });
  input.addEventListener("input",()=>{
    if(!input.value.trim()){clear.hidden=true;showAll();}
    else{clear.hidden=false;input.removeAttribute("aria-invalid");status.textContent="";}
  });
  clear.addEventListener("click",()=>{input.value="";clear.hidden=true;showAll();input.focus();});
  root.querySelector(".prep-jump").addEventListener("click",event=>{
    if(!event.target.closest('a[href^="#code-"]'))return;
    input.value="";clear.hidden=true;showAll();
  });
  const explicitLink=()=>{
    if(cards.some(card=>"#"+card.id===location.hash&&card.hidden)){
      input.value="";clear.hidden=true;showAll();
    }
  };
  window.addEventListener("hashchange",explicitLink);
  q("find").hidden=false;
})();
