/* Transfer only an explicitly chosen local diagnostic summary to a journal draft. */
(() => {
  "use strict";
  const allowedDevices=new Set(["android","windows","watch","other"]);
  const allowedStates=new Set(["todo","doing","done"]);
  window.TechPomoshnikCaseDraft=Object.freeze({
    open(title,device,state,attempts) {
      if(typeof title!=="string"||!title.trim()||typeof attempts!=="string"
        ||!allowedDevices.has(device)||!allowedStates.has(state))return false;
      const draft={title:title.trim().slice(0,72),device,state,observation:"",attempts:attempts.trim().slice(0,650)};
      try{window.sessionStorage.setItem("techpomoshnik-case-draft-v1",JSON.stringify(draft));}catch(_){/* A blank case form remains available. */}
      window.location.href="cases.html#add-case";
      return true;
    }
  });
})();
