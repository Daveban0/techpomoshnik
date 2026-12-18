/* Local Arduino IDE / esptool error reference. No file read, execution or network. */
(() => {
  "use strict";
  const maximum=1600;
  const specific=[
    ["chip", /wrong chip argument|this chip is .{1,100}\bnot\b|chip mismatch/i],
    ["port", /cannot configure port|can't set com-state|cannot set com.state|no upload port provided|a serial exception error occurred|(?:could not|cannot|failed to) open (?:serial )?port|(?:serial port|com[0-9]+|\/dev\/tty[a-z0-9_.-]+).{0,95}(?:is busy|access (?:is )?denied|permission denied)/i],
    ["write", /invalid head of packet|possible serial noise or corruption|packet content transfer stopped|failed to write to target ram|serial data stream stopped/i],
    ["sync", /no serial data received|wrong boot mode detected|getting no sync reply|timed out waiting for packet header/i],
    ["build", /missing fqbn|fatal error:.{1,140}no such file or directory|undefined reference to .{1,16}(?:setup|loop)|was not declared in this scope/i]
  ];
  const generic=[
    ["sync", /failed to connect to (?:esp32\w*|esp8266)/i],
    ["build", /compilation error:|compilation terminated/i]
  ];
  function classify(value){
    const raw=typeof value==="string"?value:"";
    if(raw.length>maximum)return "long";
    const clean=raw.replace(/\x1b\[[0-9;]{0,20}[mGKHF]/g,"").trim();
    if(!clean)return "empty";
    const lines=clean.split(/\r\n?|\n/);
    for(const group of [specific,generic]){
      for(const line of lines){
        // The first meaningful symptom wins. A generic footer alone does not.
        const match=group.find(entry=>entry[1].test(line));
        if(match)return match[0];
      }
    }
    return "unknown";
  }
  window.classifyBoardLog=classify;
  const root=document.querySelector("[data-board-help]");
  if(!root)return;
  const panel=root.querySelector("[data-board-input]"),form=root.querySelector("[data-board-form]");
  const input=root.querySelector("[data-board-line]"),note=root.querySelector("[data-board-status]");
  const clear=root.querySelector("[data-board-clear]");
  const cards=[...root.querySelectorAll("[data-board-answer]")],links=[...root.querySelectorAll("[data-board-choose]")];
  const samples=[...root.querySelectorAll("[data-board-example]")];
  if(!panel||!form||!input||!note||!clear||!cards.length)return;
  function show(key,focus){
    const current=cards.find(card=>card.dataset.boardAnswer===key);
    for(const card of cards)card.hidden=card!==current;
    for(const link of links){
      if(link.dataset.boardChoose===key)link.setAttribute("aria-current","true");
      else link.removeAttribute("aria-current");
    }
    if(!current)return false;
    const heading=current.querySelector("h2");
    note.textContent=root.dataset.done+heading.textContent;
    if(focus)heading.focus();
    return true;
  }
  function search(){
    const which=classify(input.value);
    note.textContent="";
    if(show(which,true)){input.removeAttribute("aria-invalid");return;}
    input.setAttribute("aria-invalid","true");
    input.focus();
    note.textContent=which==="long"?root.dataset.truncate:root.dataset[which];
  }
  form.addEventListener("submit",event=>{event.preventDefault();search();});
  input.addEventListener("input",()=>{input.removeAttribute("aria-invalid");note.textContent="";show("",false);});
  clear.addEventListener("click",()=>{
    input.value="";input.removeAttribute("aria-invalid");show("",false);
    note.textContent=root.dataset.reset;input.focus();
  });
  for(const sample of samples)sample.addEventListener("click",()=>{input.value=sample.dataset.boardExample;search();});
  for(const link of links)link.addEventListener("click",event=>{
    if(event.altKey||event.ctrlKey||event.shiftKey||event.metaKey||event.button>0)return;
    event.preventDefault();input.removeAttribute("aria-invalid");show(link.dataset.boardChoose,true);
  });
  window.addEventListener("hashchange",()=>{if(location.hash.startsWith("#board-"))show(location.hash.slice(7),false);});
  window.addEventListener("pagehide",()=>{
    // Do not keep console text around in a back/forward-cache restore.
    input.value="";
    input.removeAttribute("aria-invalid");
    note.textContent="";
    show(location.hash.startsWith("#board-")?location.hash.slice(7):"",false);
  });
  panel.hidden=false;
  show(location.hash.startsWith("#board-")?location.hash.slice(7):"",false);
})();
