(function(){
"use strict";
const stopWords={
 ru:new Set(["и","в","на","по","с","со","для","как","что","не","нет","а","или","мой","моя","мое","мои","это","при","из","к","у","же","ли","бы","но","за","от","до","после","почему","помогите","помощь"]),
 en:new Set(["the","a","an","and","or","to","of","for","on","in","is","are","my","me","it","this","that","with","from","when","how","what","why","please","help","does","do","not","no","won","will","cant","cannot"])
};
const synonymGroups={
 ru:[
  {aliases:["вайфай","вай фай","wifi","wi fi","роутер","беспроводная сеть"],terms:["wifi","подключение","сеть"]},
  {aliases:["нет интернета","интернет не работает","мобильные данные","сотовая связь","не ловит сеть","4g","5g","lte"],terms:["мобильный","интернет","сеть","данные","оператор"]},
  {aliases:["садится","быстро разряжается","разряд","аккумулятор","заряд","батарейка"],terms:["батарея","разряжается","питание"]},
  {aliases:["пуши","оповещения","нет уведомлений","не всплывают"],terms:["уведомления","звук"]},
  {aliases:["блютуз","блютус"],terms:["bluetooth","подключение"]},
  {aliases:["лагает","тормозит","зависает","медленный"],terms:["медленно","скорость","работает"]},
  {aliases:["нет звука","пропал звук","не слышно"],terms:["звук","аудио"]},
  {aliases:["не печатает","печать"],terms:["принтер","печатает"]},
  {aliases:["память заполнена","мало места","не хватает места"],terms:["освободить","место","хранилище"]},
  {aliases:["телефон тупит","тормозит телефон","всё зависает","все зависает","лагает"],terms:["медленно","зависает","скорость","работает"]},
  {aliases:["не коннектится","не подключается","не сопрягается","не видит наушники","наушники не работают"],terms:["bluetooth","подключается","сопряжение","устройство"]},
  {aliases:["пропал интернет","нет сети","не грузит сайты","сайты не открываются"],terms:["интернет","сеть","подключение","сайты"]},
  {aliases:["не печатает","принтер молчит","бумага не печатается"],terms:["принтер","печать","устройство"]},
  {aliases:["не обновляется","обновление не ставится","ошибка обновления"],terms:["обновление","установить","windows","система"]},
  {aliases:["не синхронизируется","данные не приходят","не передаются данные"],terms:["синхронизация","данные","подключение"]},
  {aliases:["экран черный","чёрный экран","не реагирует","завис экран"],terms:["экран","управление","зависли"]},
  {aliases:["зарядка","телефон не заряжается","медленно заряжается","не заряжается","не идет заряд"],terms:["заряд","заряжается","питание"]},
  {aliases:["внешний монитор","монитор не работает","нет изображения на мониторе","второй экран"],terms:["монитор","экран","дисплей","изображение"]}
 ],
 en:[
  {aliases:["wi fi","wifi","wireless","router","wireless network"],terms:["wifi","connect","network"]},
  {aliases:["no internet","mobile data","cellular data","no signal","4g","5g","lte"],terms:["mobile","internet","network","data","carrier"]},
  {aliases:["battery dies","drains fast","battery drain","wont hold charge","power runs out"],terms:["battery","drain","power"]},
  {aliases:["push alerts","pop ups","no notifications","alerts missing"],terms:["notifications","alerts"]},
  {aliases:["bluetooth pairing","bluetooth wont connect"],terms:["bluetooth","pair","connect"]},
  {aliases:["lagging","slow phone","freezing","keeps freezing"],terms:["slow","performance","freeze"]},
  {aliases:["no audio","sound is gone","cant hear"],terms:["sound","audio"]},
  {aliases:["wont print","cannot print"],terms:["printer","printing"]},
  {aliases:["out of space","storage full","low storage"],terms:["free","storage","space"]},
  {aliases:["phone is lagging","phone is slow","everything freezes","keeps freezing"],terms:["slow","freeze","performance"]},
  {aliases:["wont pair","wont connect","headphones wont connect","cant pair"],terms:["bluetooth","connect","pair","device"]},
  {aliases:["internet is down","sites wont load","no connection"],terms:["internet","network","connect","website"]},
  {aliases:["printer is silent","printer wont work"],terms:["printer","print","device"]},
  {aliases:["update wont install","update failed","cannot update"],terms:["update","install","windows","system"]},
  {aliases:["not syncing","data is missing","wont sync"],terms:["sync","data","connect"]},
  {aliases:["black screen","screen is frozen","not responding"],terms:["screen","display","freeze"]},
  {aliases:["wont charge","will not charge","phone will not charge","charging slowly","not charging"],terms:["charge","charging","battery","power"]},
  {aliases:["external monitor","second screen","no picture on monitor","monitor not working"],terms:["monitor","screen","display","picture"]}
 ]
};
function normalize(value){
 return String(value||"").toLocaleLowerCase().replace(/ё/g,"е").normalize("NFD").replace(/и\u0306/gu,"й").replace(/\p{Diacritic}/gu,"").replace(/[^a-zа-я0-9]+/giu," ").trim().replace(/\s+/g," ");
}
function distanceOne(a,b){
 if(a===b)return true;
 if(Math.abs(a.length-b.length)>1||Math.min(a.length,b.length)<5)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue;}
  if(++edits>1)return false;
  if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}
 }
 return edits+(i<a.length||j<b.length?1:0)<=1;
}
window.rankGuideSearch=function(items,query,category,language){
 const q=normalize(query);
 const ignored=stopWords[language]||new Set();
 const tokens=q.split(" ").filter(token=>token.length>1&&!ignored.has(token));
 const inCategory=item=>!category||category==="Все"||category==="All"||item.cat===category;
 if(!q)return items.filter(inCategory);
 if(q.length>=4){
  const exactTitles=items.filter(item=>inCategory(item)&&normalize(item.title).includes(q));
  if(exactTitles.length)return exactTitles;
 }
 const groups=synonymGroups[language]||[];
 const exactAliasGroup=groups.find(group=>group.aliases.some(alias=>normalize(alias)===q));
 if(exactAliasGroup&&tokens.length<=1){
  const aliasMatches=items.filter(item=>inCategory(item)&&exactAliasGroup.aliases.some(alias=>normalize([item.title,item.desc,item.cat].join(" ")).includes(normalize(alias))));
  if(aliasMatches.length)return aliasMatches;
 }
 const expanded=[];
 groups.forEach(group=>{
  if(group.aliases.some(alias=>q.includes(normalize(alias))))expanded.push(...group.terms.map(normalize));
 });
 const terms=[...new Set([...tokens,...expanded])];
 const hasSynonymAlias=groups.some(group=>group.aliases.some(alias=>q.includes(normalize(alias))));
 const minimumMatches=tokens.length>=3&&!hasSynonymAlias?2:1;
 return items.map((item,index)=>{
  if(category&&category!=="Все"&&category!=="All"&&item.cat!==category)return null;
  const title=normalize(item.title),desc=normalize(item.desc),cat=normalize(item.cat);
  const corpus=normalize([item.title,item.desc,item.cat].join(" "));
  let score=0,matched=0;
  if(q.length>1&&title.includes(q))score+=14;
  else if(q.length>1&&desc.includes(q))score+=7;
  terms.forEach(term=>{
   let best=0;
   if(title.split(" ").some(word=>word===term))best=7;
   else if(title.includes(term))best=5;
   else if(desc.includes(term))best=3;
   else if(cat.includes(term))best=2;
   else if(corpus.split(" ").some(word=>distanceOne(term,word)))best=1;
   if(best){score+=best;matched++;}
  });
  if(tokens.length>1&&tokens.every(token=>corpus.includes(token)))score+=4;
  return score?{item,index,score,matched}:null;
 }).filter(result=>result&&result.matched>=minimumMatches).sort((a,b)=>b.score-a.score||b.matched-a.matched||a.index-b.index).map(result=>result.item);
};
const latinKeys="qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const cyrillicKeys="йцукенгшщзхъфывапролджэячсмитьбюё";
function alternateLayout(query){
 const text=String(query||"").trim().slice(0,180).toLocaleLowerCase();
 const english=/[a-z]/.test(text),russian=/[а-яё]/.test(text);
 if(english===russian||(text.match(/[a-zа-яё]/g)||[]).length<3)return "";
 const from=english?latinKeys:cyrillicKeys,to=english?cyrillicKeys:latinKeys;
 return [...text].map(letter=>{const index=from.indexOf(letter);return index<0?letter:to[index];}).join("");
}
window.guideSearchRecovery=function(items,query,category,language){
 const all=language==="en"?"All":"Все";
 if(category!==all&&window.rankGuideSearch(items,query,all,language).length)return {kind:"all",query};
 const alternative=alternateLayout(query);
 if(!alternative||alternative===query)return null;
 if(window.rankGuideSearch(items,alternative,category,language).length)return {kind:"layout",query:alternative};
 if(category!==all&&window.rankGuideSearch(items,alternative,all,language).length)return {kind:"layout-all",query:alternative};
 return null;
};
window.createGuideSearchAssist=function({input,items,language,apply}){
 const panel=document.getElementById("guideSearchAssist");
 const status=document.getElementById("guideAssistStatus");
 const list=document.getElementById("guideAssistList");
 const action=document.getElementById("guideAssistAction");
 if(!panel||!status||!list||!action)return ()=>{};
 const en=language==="en";
 let selected=null;
 const announce=message=>{if(status.textContent!==message)status.textContent=message;};
 input.removeAttribute("list"); // Named links replace the overlapping native popup.
 action.addEventListener("click",()=>{
  if(!selected)return;
  const {kind,query}=selected;
  input.focus({preventScroll:true});
  apply(query,kind!=="layout");
 });
 return (query,category,matches)=>{
  selected=null;
  list.replaceChildren();
  list.hidden=true;
  action.hidden=true;
  if(query.length<2){panel.hidden=true;announce("");return;}
  if(matches.length){
   panel.hidden=false;
   announce(en?"Quick results":"Быстрые результаты");
   for(const guide of matches.slice(0,3)){
    const row=document.createElement("li"),link=document.createElement("a");
    link.href=guide.url;
    link.textContent=guide.title;
    row.append(link);list.append(row);
   }
   list.hidden=false;
   return;
  }
  selected=window.guideSearchRecovery(items,query,category,language);
  if(!selected){panel.hidden=true;announce("");return;}
  panel.hidden=false;
  const all=selected.kind==="all",reset=selected.kind==="layout-all";
  announce(all?(en?"There are matches in other topics.":"В других темах есть совпадения.")
    :(en?"That might be the wrong keyboard layout.":"Похоже, включена другая раскладка."));
  action.textContent=all?(en?"Search all topics":"Искать во всех темах")
    :(en?`Search for “${selected.query}”${reset?" in all topics":""}`:`Искать «${selected.query}»${reset?" во всех темах":""}`);
  action.hidden=false;
 };
};
})();
