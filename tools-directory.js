/* A static catalogue filter. Query and choices are never saved or sent. */
(() => {
  "use strict";
  const page=document.querySelector("[data-tools-directory]");
  if(!page)return;
  const get=key=>page.querySelector("[data-tools-"+key+"]");
  const input=get("query"),category=get("category"),access=get("access"),clear=get("clear");
  const count=get("count"),empty=get("empty"),filter=get("filter");
  const groups=[...page.querySelectorAll("[data-tool-group]")];
  const cards=[...page.querySelectorAll("[data-tool-entry]")];
  const en=document.documentElement.lang==="en";
  const native=Boolean(document.querySelector('meta[name="techpomoshnik-native-app"]'));
  const words=text=>String(text).normalize("NFKC").toLowerCase().replace(/ё/g,"е").match(/[\p{L}\p{N}]+/gu)||[];
  const cardWords=new Map(cards.map(card=>[card,words(card.textContent).join(" ")]));
  if(native){
    for(const card of cards.filter(el=>el.dataset.access!=="local")){
      const link=card.querySelector("h3 a"),rel=link.getAttribute("href");
      if(!/^diagnostics\.html#(?:camera|mic|network)-test$/.test(rel))continue;
      link.href="https://daveban0.github.io/techpomoshnik/"+(en?"en/":"")+rel;
      link.textContent+=(en?" (opens in browser)":" (в браузере)");
    }
  }
  function render(){
    const tokens=words(input.value.slice(0,72));
    let visible=0;
    for(const card of cards){
      const inGroup=category.value==="all"||card.dataset.group===category.value;
      const inMode=access.value==="all"||card.dataset.access===access.value;
      card.hidden=!inGroup||!inMode||!tokens.every(token=>cardWords.get(card).includes(token));
      if(!card.hidden)visible++;
    }
    for(const group of groups)group.hidden=![...group.querySelectorAll("[data-tool-entry]")].some(card=>!card.hidden);
    count.textContent=en?`Showing ${visible} of ${cards.length} tools.`:`Показано: ${visible} из ${cards.length}.`;
    clear.hidden=!input.value&&category.value==="all"&&access.value==="all";
    empty.hidden=visible!==0;
  }
  function reset(){
    input.value="";category.value="all";access.value="all";render();
  }
  input.addEventListener("input",render);
  category.addEventListener("change",render);
  access.addEventListener("change",render);
  clear.addEventListener("click",()=>{reset();input.focus();});
  page.querySelector(".prep-jump").addEventListener("click",event=>{
    const route=event.target.closest('a[href^="#tools-"]')?.getAttribute("href");
    if(route&&groups.some(group=>"#"+group.id===route&&group.hidden))reset();
  });
  render();filter.hidden=false;
})();
