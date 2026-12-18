/* A reproducible manual comparison. No battery API, storage or network. */
(() => {
  "use strict";
  const page=document.querySelector("[data-battery-tool]");
  if(!page)return;
  const en=document.documentElement.lang==="en",fmt=new Intl.NumberFormat(en?"en":"ru",{maximumFractionDigits:1});
  const form=page.querySelector("[data-battery-form]"),result=page.querySelector("[data-battery-result]");
  const panels=[...page.querySelectorAll("[data-battery-panel]")];
  const [a,b]=panels;
  const copy=en?{
    first:"First",second:"Second",at:"percentage points per hour",pts:"points over",mins:"min",
    invalid:"Use whole percentages from 0 to 100 and a time from 1 to 4320 minutes. The ending charge cannot exceed the starting charge.",
    low:"Short runs or a change of one point are sensitive to rounding. Compare again over longer, similar sessions.",
    same:"Less than 0.5 points per hour apart. The measurements alone do not show a clear difference.",
    lower:"The measurement with lower drain was", suffix:"points per hour lower in this comparison.",
  }:{
    first:"Первый",second:"Второй",at:"п. п. в час",pts:"п. п. за",mins:"мин",
    invalid:"Укажи целые проценты от 0 до 100 и время от 1 до 4320 минут. Конечный заряд не должен быть выше начального.",
    low:"Короткий замер или разница в один пункт зависят от округления. Сравни более длинные замеры в одинаковых условиях.",
    same:"Разница меньше 0,5 п. п. в час. По этим данным явного различия не видно.",
    lower:"Меньше расход в замере:", suffix:"п. п. в час разницы для этих замеров.",
  };
  function measurement(start,end,minutes) {
    const raw=[start,end,minutes].map(value=>String(value).trim());
    if(raw.some(value=>!/^\d{1,4}$/.test(value)))return null;
    const [before,after,time]=raw.map(Number);
    if(before>100||after>before||time<1||time>4320)return null;
    const loss=before-after;
    return {loss,time,rate:loss*60/time,uncertain:time<30||loss<=1};
  }
  window.TechPomoshnikBattery=Object.freeze({measurement});
  const read=panel=>measurement(...["start","end","duration"].map(key=>panel.querySelector("[data-battery-"+key+"]").value));
  const rendered=(name,x)=>name+": "+fmt.format(x.loss)+" "+copy.pts+" "+fmt.format(x.time)+" "+copy.mins+" · "+fmt.format(x.rate)+" "+copy.at+".";
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const first=read(a),second=b.open?read(b):null;
    if(!first||b.open&&!second){result.textContent=copy.invalid;return;}
    const lines=[rendered(copy.first,first)];
    if(second)lines.push(rendered(copy.second,second));
    if(first.uncertain||second?.uncertain)lines.push(copy.low);
    else if(second){
      const diff=Math.abs(first.rate-second.rate);
      if(diff<.5)lines.push(copy.same);
      else lines.push(copy.lower+" "+(first.rate<second.rate?copy.first:copy.second)+". "+fmt.format(diff)+" "+copy.suffix);
    }
    result.textContent=lines.join("\n");
  });
  form.addEventListener("input",()=>{result.textContent="";});
  form.addEventListener("reset",()=>{result.textContent="";b.open=false;});
  b.addEventListener("toggle",()=>{result.textContent="";});
  form.hidden=false;
})();
