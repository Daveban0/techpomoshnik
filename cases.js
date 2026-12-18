/* A local journal. No account, network or URL-based entry data. */
(() => {
  "use strict";
  const root = document.querySelector("[data-case-workspace]");
  if (!root) return;
  const KEY = "techpomoshnik-cases-v1";
  const LIMIT = 20;
  const fields = ["title","device","state","observation","attempts"];
  const devices = ["android","windows","watch","other"];
  const states = ["todo","doing","done"];
  const max = {title:72,observation:400,attempts:650};
  const en = document.documentElement.lang === "en";
  const T = en ? {
    names:["Android","Windows","Smartwatch","Other"], statuses:["Not started","Checking","Solved"],
    noCases:"No cases yet. Add your first one to remember what you tried.", noMatch:"No cases with this status.",
    edit:"Edit", deletion:"Delete", no:"Keep the case", confirm:"Delete this case for good?",
    result:"Result so far", issue:"What is happening", steps:"What you tried", added:"Case saved.", removed:"Case deleted.",
    unavailable:"Local data is unavailable or could not be read. Existing data was not changed.",
    stale:"This case changed or was removed in another tab. Copy any edits you need, cancel, and reopen the case.",
    max:"You can keep up to 20 cases. Remove an old one before adding another.",
    emptyTitle:"Enter a short title before saving.", updated: date => "Updated " + date,
    closeDraft:"Discard unsaved edits", keepDraft:"Continue editing", discard:"Leave without saving?", unsaved:"Unsaved edits were discarded."
  } : {
    names:["Android","Windows","Умные часы","Другое"], statuses:["Не начато","Проверяю","Решено"],
    noCases:"Пока нет записей. Добавь первый случай, чтобы запомнить результаты.", noMatch:"Случаев с таким статусом нет.",
    edit:"Изменить", deletion:"Удалить", no:"Оставить случай", confirm:"Удалить этот случай без восстановления?",
    result:"Текущий результат", issue:"Что происходит", steps:"Что уже пробовал", added:"Случай сохранён.", removed:"Случай удалён.",
    unavailable:"Локальные данные недоступны или не читаются. Существующие записи не изменены.",
    stale:"Этот случай изменён или удалён в другой вкладке. Скопируй нужные правки, закрой форму и открой случай заново.",
    max:"Можно хранить до 20 случаев. Чтобы добавить новый, удали ненужную запись.",
    emptyTitle:"Укажи короткое название перед сохранением.", updated: date => "Обновлено: " + date,
    closeDraft:"Не сохранять", keepDraft:"Продолжить редактировать", discard:"Закрыть форму без сохранения?", unsaved:"Несохранённые правки отброшены."
  };
  const q = selector => root.querySelector(selector);
  const status = q("[data-case-status]"), list = q("[data-case-list]"), empty = q("[data-case-empty]");
  const add = q("[data-case-new]"), editor = q("[data-case-editor]"), form = q("[data-case-form]");
  const selector = q("[data-case-filter]"), cancel = q("[data-case-cancel]");
  const input = Object.fromEntries(fields.map(key => [key,q(`[data-case-field="${key}"]`)]));
  const draftDefaults = {title:"",device:"other",state:"todo",observation:"",attempts:""};
  const date = new Intl.DateTimeFormat(en?"en":"ru",{year:"numeric",month:"short",day:"numeric"});
  let active = null;
  let from = add;
  let records = [];
  let ready = false;
  const keyMatch = value => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
  const time = value => Number.isInteger(value) && value>=0 && value<8e15;
  const str = (value,limit) => typeof value === "string" && value.length<=limit;
  function validItem(value) {
    return value && !Array.isArray(value) && typeof value === "object"
      && Object.keys(value).length === 8 && keyMatch(value.id)
      && devices.includes(value.device) && states.includes(value.state)
      && str(value.title,max.title) && value.title.trim().length>0
      && str(value.observation,max.observation) && str(value.attempts,max.attempts)
      && time(value.created) && time(value.updated) && value.updated>=value.created;
  }
  function checkList(value) {
    if (!Array.isArray(value) || value.length>LIMIT || value.some(item=>!validItem(item)) || new Set(value.map(item=>item.id)).size!==value.length) throw Error("Bad journal data");
    return value;
  }
  function read() {
    const raw=window.localStorage.getItem(KEY);
    if (raw===null) return [];
    if (raw.length>70000) throw Error("Journal too large");
    return checkList(JSON.parse(raw));
  }
  function write(value) {
    checkList(value);
    if(value.length) window.localStorage.setItem(KEY,JSON.stringify(value));
    else window.localStorage.removeItem(KEY);
  }
  function makeId() {
    const buffer=new Uint8Array(16);
    window.crypto.getRandomValues(buffer);
    return Array.from(buffer,b=>b.toString(16).padStart(2,"0")).join("");
  }
  const node = (tag,text,cls) => {
    const element=document.createElement(tag);
    if(text!==undefined) element.textContent=text;
    if(cls) element.className=cls;
    return element;
  };
  function button(text,onClick) {
    const control=node("button",text);control.type="button";control.addEventListener("click",onClick);return control;
  }
  function focusReport() { status.tabIndex=-1;status.focus(); }
  function readFresh() {
    try { records=read();ready=true;return records; }
    catch (_) { ready=false;status.textContent=T.unavailable;return null; }
  }
  function snapshot(record) { return JSON.stringify(record || null); }
  function currentFields() {return Object.fromEntries(fields.map(key=>[key,input[key].value.trim()]));}
  function render() {
    const expanded=new Set([...list.querySelectorAll("details[open]")].map(x=>x.dataset.caseEntry));
    list.replaceChildren();
    for (const entry of [...records].sort((a,b)=>b.updated-a.updated || b.created-a.created || a.id.localeCompare(b.id))) {
      if(selector.value!=="all" && entry.state!==selector.value) continue;
      const li=node("li",undefined,"case-entry");
      const detail=node("details");
      detail.dataset.caseEntry=entry.id;
      detail.open=expanded.has(entry.id);
      const summary=node("summary",entry.title); detail.append(summary);
      const meta=node("div",undefined,"case-meta");
      const badge=node("span",T.statuses[states.indexOf(entry.state)],"case-badge");
      badge.dataset.state=entry.state;
      meta.append(badge,node("span",T.names[devices.indexOf(entry.device)],"case-muted"),
        node("span",T.updated(date.format(new Date(entry.updated))),"case-muted"));
      detail.append(meta);
      for(const [value,title] of [[entry.observation,T.issue],[entry.attempts,T.steps]]) {
        if(value) detail.append(node("strong",title),node("p",value));
      }
      const actions=node("div",undefined,"case-actions");
      const edit=button(T.edit,event=>open(entry,event.currentTarget));
      const confirm=node("div",undefined,"case-delete");confirm.hidden=true;
      const erase=button(T.deletion,()=>{confirm.hidden=false;erase.disabled=true;keep.focus();});
      const keep=button(T.no,()=>{confirm.hidden=true;erase.disabled=false;erase.focus();});
      const remove=button(T.deletion,()=>eraseCase(entry));
      edit.setAttribute("aria-label",T.edit+": "+entry.title);
      erase.setAttribute("aria-label",T.deletion+": "+entry.title);
      confirm.append(node("p",T.confirm),keep,remove);
      actions.append(edit,erase);
      detail.append(actions,confirm);li.append(detail);list.append(li);
    }
    empty.hidden=list.children.length>0;
    if(!empty.hidden)empty.textContent=records.length?T.noMatch:T.noCases;
    q("[data-case-filters]").hidden=records.length===0;
    add.disabled=!ready||records.length>=LIMIT;
  }
  function open(entry,origin) {
    if(!ready || (!entry&&records.length>=LIMIT)) return;
    if(!editor.hidden) {input.title.focus();return;}
    from=origin;
    cancelConfirm.hidden=true;
    active=entry?{id:entry.id,hash:snapshot(entry)}:{id:null,hash:null};
    for(const key of fields) input[key].value=entry?.[key]??draftDefaults[key];
    active.initial=snapshot(currentFields());
    editor.hidden=false;status.textContent="";
    input.title.focus();
  }
  function close() {
    active=null;cancelConfirm.hidden=true;
    editor.hidden=true;form.reset();
    if(from?.isConnected&&!from.disabled)from.focus();
    else q("#case-list-title").focus();
  }
  function eraseCase(entry) {
    const items=readFresh();
    if(!items) {focusReport();return;}
    if(snapshot(items.find(i=>i.id===entry.id))!==snapshot(entry)) {
      render();status.textContent=T.stale;focusReport();return;
    }
    try {
      write(items.filter(i=>i.id!==entry.id));readFresh();render();status.textContent=T.removed;
      q("#case-list-title").focus();
    }catch(_){status.textContent=T.unavailable;focusReport();}
  }
  const cancelConfirm=node("div",undefined,"case-delete");cancelConfirm.hidden=true;
  const backToDraft=button(T.keepDraft,()=>{cancelConfirm.hidden=true;input.title.focus();});
  const leaveDraft=button(T.closeDraft,()=>{close();status.textContent=T.unsaved;});
  cancelConfirm.append(node("p",T.discard),backToDraft,leaveDraft);form.append(cancelConfirm);
  cancel.addEventListener("click",()=>{
    if(active&&snapshot(currentFields())!==active.initial) {
      cancelConfirm.hidden=false;backToDraft.focus();
    }else close();
  });
  form.addEventListener("submit",event=>{
    event.preventDefault();
    if(!active)return;
    const changes=currentFields();
    if(!changes.title) {status.textContent=T.emptyTitle;input.title.focus();return;}
    const items=readFresh();
    if(!items){focusReport();return;}
    const previous=items.find(i=>i.id===active.id);
    if(active.id && snapshot(previous)!==active.hash){status.textContent=T.stale;focusReport();return;}
    if(!active.id&&items.length>=LIMIT){status.textContent=T.max;focusReport();return;}
    try {
      const now=Date.now(), created=previous?.created??now;
      const entry={id:active.id??makeId(),...changes,created,updated:Math.max(now,created)};
      write([...items.filter(i=>i.id!==entry.id),entry]);
      readFresh();selector.value="all";close();render();
      const newEntry=list.querySelector(`[data-case-entry="${entry.id}"]`);
      newEntry.open=true;newEntry.querySelector("summary").focus();status.textContent=T.added;
    }catch(_){status.textContent=T.unavailable;focusReport();}
  });
  add.addEventListener("click",()=>open(null,add));
  selector.addEventListener("change",render);
  window.addEventListener("storage",event=>{
    if(event.key===KEY||event.key===null){readFresh();render();}
  });
  readFresh();render();root.hidden=false;
  if(window.location.hash==="#add-case" && !add.disabled) {
    let draft=null;
    try {
      const raw=window.sessionStorage.getItem("techpomoshnik-case-draft-v1");
      window.sessionStorage.removeItem("techpomoshnik-case-draft-v1");
      if(raw && raw.length<=4800) draft=JSON.parse(raw);
    } catch (_) { /* The blank form still works without a stored draft. */ }
    open(null,add);
    const candidate={id:"0".repeat(32),...draft,created:0,updated:0};
    if(draft && validItem(candidate)) for(const key of fields)input[key].value=candidate[key];
    // Imported draft text is not yet saved. Cancel asks before dropping it.
    try {window.history.replaceState(null,"",window.location.pathname);}catch(_){}
  }
})();
