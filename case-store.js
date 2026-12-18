/* Shared validated journal storage for the journal and portable backups. */
(() => {
  "use strict";
  const KEY = "techpomoshnik-cases-v1";
  const LIMIT = 20;
  const fields = ["title","device","state","observation","attempts"];
  const devices = ["android","windows","watch","other"];
  const states = ["todo","doing","done"];
  const max = {title:72,observation:400,attempts:650};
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
    if (raw.length>160000) throw Error("Journal too large");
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
  window.TechPomoshnikCaseStore=Object.freeze({KEY,LIMIT,fields:Object.freeze(fields),devices:Object.freeze(devices),
    states:Object.freeze(states),checkList,validItem,read,write,makeId});
})();
