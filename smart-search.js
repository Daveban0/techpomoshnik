(function(){
"use strict";
const stopWords={
 ru:new Set(["и","в","на","по","с","со","для","как","что","не","нет","а","или","мой","моя","мое","мои","это","при","из","к","у","же","ли","бы","но","за","от","до","после","почему","помогите","помощь"]),
 en:new Set(["the","a","an","and","or","to","of","for","on","in","is","are","my","me","it","this","that","with","from","when","how","what","why","please","help","does","do","not","no","won","will","wont","dont","doesnt","cant","cannot","couldnt","isnt","arent"])
};
const synonymGroups={
 ru:[
  // BEGIN READABILITY GUIDES ru
  {"aliases":["увеличить шрифт на телефоне","текст мелкий на андроиде","мелкие кнопки на андроид","размер шрифта android"],"terms":["шрифт","текст","android"],"preferred":["мелкий текст на android"],"weight":24},
  {"aliases":["увеличить текст на компьютере","масштаб дисплея windows","мелкие буквы в виндовс","размер текста windows"],"terms":["текст","масштаб","windows"],"preferred":["мелкий текст в windows 11"],"weight":24},
  {"aliases":["мелкие надписи на умных часах","увеличить шрифт на часах","на часах трудно читать уведомления","мелкий шрифт wear os"],"terms":["шрифт","текст","wear os"],"preferred":["мелкий текст на wear os"],"weight":24},
  // END READABILITY GUIDES ru
  {"aliases":["часы показывают неправильное время","неверный часовой пояс на часах","часы отстают на час","wear os сбилось время"],"terms":["время","часовой пояс","wear os"],"preferred":["wear os показывают не то время","wear os показывают неправильное время"]},
  {"aliases":["не реагирует тачпад ноутбука","тачпад не работает","не работает сенсорная панель","курсор не двигается тачпад"],"terms":["тачпад","курсор","windows"],"preferred":["тачпад windows не двигает","тачпад ноутбука windows не двигает"]},
  {"aliases":["не переносятся данные на новый телефон","не переносятся приложения","новый телефон не копирует данные","перенести данные андроид"],"terms":["перенос","данные","android"],"preferred":["перенести данные на новый android","перенести приложения и данные на новый android"]},
  {"aliases":["циферблат не появился","циферблат не ставится","wear os не вижу циферблат","как добавить циферблат на часы"],"terms":["циферблат","wear os","часы"],"preferred":["циферблат не появился","не получается добавить циферблат"]},
  {"aliases":["windows не слышит микрофон","в винде меня не слышат","микрофон usb еле слышно","микрофон тихо в windows"],"terms":["ввод","микрофон","звук"],"preferred":["windows не слышит микрофон","windows не слышно микрофон"]},
  {"aliases":["плей маркет не качает","плей маркет не скачивает","google play ожидание","приложение зависло на скачивании"],"terms":["google play","загрузка","маркет"],"preferred":["маркет не скачивает","google play завис"]},
  {aliases:["нет карты маршрута","часы не пишут gps","часы не записали трек","нет маршрута прогулки"],terms:["карта","gps","маршрут","часы"],preferred:["без карты маршрута","на карте нет маршрута"]},
  {aliases:["наушники подключены нет звука","наушники подключены но звука нет","блютуз без звука"],terms:["наушники","звук","вывод"],preferred:["bluetooth наушники подключены"]},
  {aliases:["фантомные касания","тачскрин не реагирует","не работает сенсор","мертвая зона экрана"],terms:["тачскрин","касания"],preferred:["тачскрин пропускает","android пропускает касания"]},
  {aliases:["флешку просит отформатировать","флешка не видна","флешка raw"],terms:["usb","накопитель","форматировать"],preferred:["просит ее отформатировать"]},
  {aliases:["браузер не видит камеру","камера не работает в браузере","браузер не видит микрофон"],terms:["браузер","камера","микрофон"],preferred:["браузер не видит камеру или микрофон"]},
  {aliases:["на телефоне wifi работает","на телефоне wi fi работает","на ноутбуке нет wifi","на ноутбуке нет wi fi"],terms:["ноутбук","wi fi","сеть"],preferred:["ноутбуке нет wi fi"]},
  {aliases:["компьютер не видит телефон","телефон не видит компьютер","передача файлов по usb","телефон только заряжается"],terms:["usb","файлы","телефон","передача"],preferred:["компьютер не видит телефон по usb"]},
  {aliases:["веб камера","вебкамера","не работает камера","камера черный экран"],terms:["камера","разрешения"],preferred:["камера не запускается"]},
  {aliases:["меня не слышно","микрофон не работает","не работает микрофон"],terms:["микрофон","запись","приложение"],preferred:["микрофон не работает"],weight:21},
  {aliases:["пароль слили","утек пароль","утечка пароля","слили пароль"],terms:["утечка","пароль","аккаунт"],preferred:["после утечки пароля"]},
  {aliases:["обновления зависло","зависло обновление","обновление зависло","не ставится обновление"],terms:["windows","обновление"],preferred:["обновление windows не устанавливается"]},
  {aliases:["комп долго включается","комп долго загружается","комп тормозит","долго загружается windows"],terms:["windows","медленно","автозагрузка"],preferred:["windows работает медленно"]},
  {aliases:["подключить наушники","подключаются наушники","не видит гарнитуру"],terms:["наушники","bluetooth","подключаются"],preferred:["наушники не подключаются"]},
  {aliases:["вайфай","вай фай","wifi","wi fi","роутер","беспроводная сеть"],terms:["wi fi","подключение","сеть"],preferred:["wi fi"]},
  {aliases:["нет интернета","интернет не работает","мобильные данные","сотовая связь","не ловит сеть","4g","5g","lte"],terms:["мобильный","интернет","сеть","данные","оператор"]},
  {aliases:["садится","быстро разряжается","разряд","аккумулятор","заряд","батарейка"],terms:["батарея","разряжается","питание"]},
  {aliases:["пуши","оповещения","нет уведомлений","не всплывают"],terms:["уведомления"],preferred:["не приходят уведомления"]},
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
  {aliases:["не загружается","не включается","не стартует","завис на логотипе","не грузится система"],terms:["загрузка","запуск","питание","включается","логотип"],preferred:["компьютер не включается","телефон не включается"]},
  {aliases:["экран черный","чёрный экран","не реагирует","завис экран"],terms:["экран","управление","зависли"]},
  {aliases:["зарядка","телефон не заряжается","медленно заряжается","не заряжается","не идет заряд"],terms:["заряд","заряжается","питание"]},
  {aliases:["внешний монитор","монитор не работает","нет изображения на мониторе","второй экран"],terms:["монитор","экран","дисплей","изображение"]}
 ],
 en:[
  // BEGIN READABILITY GUIDES en
  {"aliases":["increase phone font","android text too small","make android buttons bigger","android display too small"],"terms":["font","text","android"],"preferred":["small android text"],"weight":24},
  {"aliases":["increase pc text","windows display scale","windows text too small","bigger windows 11 text"],"terms":["text","display","windows"],"preferred":["small windows 11 text"],"weight":24},
  {"aliases":["watch text too small","larger watch font","increase wear os font","wear os notifications too small"],"terms":["watch","text","wear os"],"preferred":["small wear os text"],"weight":24},
  // END READABILITY GUIDES en
  {"aliases":["watch wrong time","wear os time zone wrong","wear os watch wrong time","watch off by one hour"],"terms":["watch","time zone","wear os"],"preferred":["wear os watch shows the wrong time"]},
  {"aliases":["windows touchpad does not move","trackpad not clicking","laptop touchpad not working","touchpad pointer frozen"],"terms":["touchpad","pointer","windows"],"preferred":["windows touchpad does not move","windows laptop touchpad does not move"]},
  {"aliases":["apps missing after android transfer","copy android apps and data","data not transferring to new android","apps not copied to new phone"],"terms":["transfer","apps","data"],"preferred":["apps or data are missing after a move","move apps and data to a new android phone"]},
  {"aliases":["wear os face missing","watch face not installed","watch face not showing","add watch face wear os"],"terms":["watch face","wear os"],"preferred":["watch face will not appear"]},
  {"aliases":["windows cannot hear microphone","windows usb mic too quiet","quiet microphone windows","windows microphone silent"],"terms":["microphone","input","volume"],"preferred":["windows microphone is silent","windows microphone is silent or too quiet"]},
  {"aliases":["google play pending","play store stuck downloading","play store pending download","android app download stuck"],"terms":["google play","download","pending"],"preferred":["google play download is stuck"]},
  {aliases:["watch no gps route","workout has no map","watch route missing"],terms:["route","map","watch","workout"],preferred:["watch saved a workout"]},
  {aliases:["bluetooth connected no sound","headphones connected but no sound","bluetooth headphones silent"],terms:["bluetooth","headphones","output"],preferred:["bluetooth headphones connect but windows"]},
  {aliases:["ghost touches","touchscreen dead zone","touchscreen not responding"],terms:["touchscreen","touches","taps"],preferred:["touchscreen misses","android misses touches"]},
  {aliases:["usb drive not showing","windows asks to format usb","usb drive is raw"],terms:["usb drive","format","windows"],preferred:["cannot see a usb drive"]},
  {aliases:["camera not working in browser","microphone blocked in browser","browser microphone permission"],terms:["browser","camera","microphone"],preferred:["browser cannot access the camera or microphone"]},
  {aliases:["wifi works on my phone","wi fi works on my phone","laptop has no wifi","laptop has no wi fi"],terms:["laptop","wifi","windows"],preferred:["laptop has no wi fi"]},
  {aliases:["wifi wont connect","wi fi wont connect"],terms:["connect to","wi fi"],preferred:["android will not connect to wi fi"]},
  {aliases:["computer cannot see phone","pc wont recognize my phone","usb file transfer","phone only charges"],terms:["usb","files","transfer","android"],preferred:["computer does not see your android phone over usb"]},
  {aliases:["web camera","webcam","camera wont open","camera not working"],terms:["camera","permissions"],preferred:["camera that will not open"]},
  {aliases:["can hear me","hear me on calls","cant hear me","microphone not working","mic not working"],terms:["microphone","audio","permission"],preferred:["microphone access","your apps cannot hear you"],weight:21},
  {aliases:["password was leaked","password leaked","leaked password","password leak"],terms:["password","leak","account"],preferred:["after a password leak"]},
  {aliases:["cant open a website","website wont load","website doesnt load","site wont load"],terms:["website","browser","connection"],preferred:["website will not load"]},
  {aliases:["drive is full","disk is full","low disk space","windows disk full","c drive"],terms:["disk","storage","space"],preferred:["storage in windows"]},
  {aliases:["wi fi","wifi","wireless","router","wireless network"],terms:["wifi","connect","network"],preferred:["wi fi"]},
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
  {aliases:["wont boot","wont turn on","will not boot","will not turn on","stuck on logo","no power"],terms:["boot","startup","power","logo"],preferred:["computer wont turn on","android phone wont turn on"]},
  {aliases:["black screen","screen is frozen","not responding"],terms:["screen","display","freeze"]},
  {aliases:["wont charge","will not charge","phone will not charge","charging slowly","not charging"],terms:["charge","charging","battery","power"]},
  {aliases:["external monitor","second screen","no picture on monitor","monitor not working"],terms:["monitor","screen","display","picture"]}
 ]
};
function normalize(value){
 return String(value||"").toLocaleLowerCase().replace(/([a-z])['’](?=[a-z])/g,"$1").replace(/ё/g,"е").normalize("NFD").replace(/и\u0306/gu,"й").replace(/\p{Diacritic}/gu,"").replace(/[^a-zа-я0-9]+/giu," ").trim().replace(/\s+/g," ").replace(/(^| )wi fi(?= |$)/g,"$1wifi").replace(/(^| )вай фай(?= |$)/g,"$1вайфай");
}
function distanceOne(a,b){
 if(a===b)return true;
 if(Math.abs(a.length-b.length)>1||Math.min(a.length,b.length)<5)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue;}
  if(!edits&&a.length===b.length&&i+1<a.length&&a[i]===b[j+1]&&a[i+1]===b[j]&&a.slice(i+2)===b.slice(j+2))return true;
  if(++edits>1)return false;
  if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}
 }
 return edits+(i<a.length||j<b.length?1:0)<=1;
}
// Promote a precise guide only when the query includes both sides of a
// common symptom (for example: a Windows device AND missing audio).
const guideIntents=[
 ["84", [/wrong chip argument|this chip is|(?:esp32|esp8266|esptool).*(?:не тот чип|другая плат|неверн[а-я]* (?:чип|плат|модел))|esp32 (?:вместо|не) esp32/u],
         [/wrong chip argument|this chip is|\b(?:esp32|esp8266|esptool)\b.*(?:wrong board|wrong chip|different chip|chip mismatch)|chip mismatch.*\b(?:esp32|esp8266|esptool)\b/u]],
 ["83", [/cannot configure port|no upload port provided|can t set com state|cant set com state|(?:arduino|\bэс(п|пи)32|esp32|esp8266|esptool|ch340|\bcom\d*\b).*(?:не вид[а-я]*|нет порт|не открыв[а-я]*|не находит|не прошив[а-я]*|занят|permissionerror|пропал|отказано)|(?:нет|пропал|не видит) (?:com|ком) порт.*(?:arduino|esp32|esp8266)/u],
         [/cannot configure port|no upload port provided|cant set com state|(?:arduino|esp32|esp8266|esptool|ch340|\bcom\d*\b).*(?:port (?:busy|missing|not shown|not found)|permissionerror|access denied|doesnt show|not uploading|cant (?:open|configure|upload)|failed to open)|(?:no|missing) (?:serial|com) port.*(?:arduino|esp32|esp8266)/u]],
 ["03", [/\bwifi\b|вайфай/u,/не лов[а-я]*|не находит|не подключа[а-я]*/u,/^(?!.*(?:windows|винд|ноутбук|компьютер|ноут|ноуте|(?:^| )пк(?: |$)|часы|часах|часов|wear os|ipad|iphone|айфон)).*$/u],
        [/\bwifi\b/u,/\b(?:wont connect|cant connect|doesnt connect|not connecting|not working)\b/u,/^(?!.*\b(?:windows|pc|laptop|computer|wear os|watch|smartwatch|iphone|ipad)\b).*$/u]],
 ["85", [/авто ?поворот|автоматическ[а-я]* поворот[а-я]* экран[а-я]*|(?:android|андроид|телефон|смартфон).*экран[а-я]* не поворачива[а-я]*|экран[а-я]* телефон[а-я]* не поворачива[а-я]*/u,/^(?!.*(?:windows|винд|ноутбук|компьютер|wear os|часах|монитор)).*$/u],
         [/\b(?:auto ?rotat\w*|automatic (?:screen )?rotation|(?:android|phone) screen (?:wont|doesnt) rotate|screen wont rotate (?:on )?(?:android|phone))\b/u,/^(?!.*\b(?:windows|laptop|computer|monitor|watch|wear os)\b).*$/u]],
 ["86", [/(?:^| )(?:час(?:ы|ах|ов|ам)|wear os)(?: |$)/u,/\bwifi\b|вайфай/u,/не|без телефон|нет связи|пропада[а-я]*|подключ[а-я]*/u],
         [/\b(?:watch|smartwatch|wear os)\b/u,/\bwifi\b/u,/\b(?:not|wont|without|cannot|cant|connect\w*|drops?)\b/u]],
 ["13", [/(?:меня (?:совсем |почти )?не слыш[а-я]*|микрофон[а-я]* (?:в |на )?(?:звон|вызов))/u, /звон[а-я]*|вызов[а-я]*|собеседник[а-я]*/u, /^(?!.*(?:windows|винд|ноутбук|компьютер|гарнитур|наушник)).*$/u],
        [/\b(?:they cant hear me|people cant hear me|caller cant hear me|cant hear my voice|they cannot hear me)\b/u,/\b(?:call\w*|android|phone)\b/u,/^(?!.*\b(?:windows|laptop|computer|headset|headphones)\b).*$/u]],
 ["80", [/(?:android|андроид|телефон|смартфон)/u,/звон[а-я]*|вызов/u,/(?:не слыш[а-я]*|нет звука).*(?:собеседник|говорящ)|собеседник[а-я]*.*(?:не слыш[а-я]*|нет звука)/u],
        [/\b(?:android|phone|smartphone)\b/u,/\b(?:call\w*|earpiece)\b/u,/\b(?:cant hear|cannot hear|no sound|silent)\b/u]],
 ["81", [/(?:windows|винд|ноутбук|ноут|лэптоп)/u,/не заряжа[а-я]*|не идет заряд|стоит на \d{2} процент|разряжа[а-я]*.*(?:подключ|зарядк)/u],
        [/\b(?:windows|laptop|notebook|surface)\b/u,/\b(?:not charging|wont charge|stops? charging|charging slowly|discharg\w* while plugged|stuck at 80)\b/u]],
 ["82", [/(?:^| )(?:час(?:ы|ах|ов|ам)|wear os)(?: |$)/u,/сенсор|тач|касан[а-я]*|нажати[а-я]*/u,/не работа[а-я]*|не реагиру[а-я]*|завис[а-я]*|пропуска[а-я]*/u],
        [/\b(?:watch|smartwatch|wear os)\b/u,/\b(?:touch ?screen|touch|tap\w*)\b/u,/\b(?:unresponsive|doesnt respond|not responding|wont respond|not working|frozen|wont register|not registering|doesnt register|dont register|misses taps)\b/u]],
 ["77", [/(?:android|андроид|телефон|смартфон)/u,/\bwifi\b|вайфай/u,/(?:нет|без) интернет[а-я]*|интернет[а-я]* не работа[а-я]*/u],
        [/\b(?:android|phone|smartphone)\b/u,/\b(?:wifi|wireless)\b/u,/\b(?:no internet|without internet|internet doesnt work)\b/u]],
 ["78", [/(?:windows|винд|пк|ноут|компьютер)/u,/наушник|гарнитур/u,/звон[а-я]*|созвон[а-я]*|микрофон[а-я]*/u,/глух|плох|портит|качеств|хуже/u],
        [/\b(?:windows|pc|laptop|computer)\b/u,/\b(?:headphones|headset|earbuds)\b/u,/\b(?:calls?|microphone|mic)\b/u,/\b(?:muffled|bad|worse|low quality)\b/u]],
 ["79", [/(?:^| )(?:час(?:ы|ах|ов|ам)|wear os)(?: |$)/u,/телефон|bluetooth|блюту|wear os/u,/отключа[а-я]*|теря[а-я]* связь|отвалива[а-я]*|обрыва[а-я]*/u],
        [/\b(?:watch|smartwatch|wear os)\b/u,/\b(?:phone|bluetooth|wear os)\b/u,/\b(?:disconnect\w*|drops? (?:the )?connection)\b/u]],
 ["76", [/(?:^| )(?:час(?:ы|ах|ов|ам)|wear os)(?: |$)/u,/экран|запясть|циферблат|подняти[а-я]*/u,/гас[а-я]*|пробужд[а-я]*|просыпа[а-я]*|не включа[а-я]*|тайм ?аут|always on/u],
        [/\b(?:watch|smartwatch|wear os)\b/u,/\b(?:screen|display|wrist|face|gesture|tilt)\b/u,/\b(?:timeout|time out|always on|wake\w*|goes dark|turns off)\b/u]],
 ["74", [/(?:^| )(?:android|андроид[а-я]*|телефон[а-я]*|смартфон[а-я]*)(?: |$)/u,/экран[а-я]*|диспле[йяе]/u,/гас[а-я]*|тух[а-я]*|выключа[а-я]*|тайм ?аут|always on/u],
        [/\b(?:android|phone|smartphone)\b/u,/\b(?:screen|display)\b/u,/\b(?:timeout|times? out|stays on|always on|goes dark|turns off|wont turn off)\b/u]],
 ["75", [/(?:^| )(?:windows|винд[а-я]*|пк|ноут[а-я]*|комп(?:ьютер)?[а-я]*)(?: |$)/u,/экран[а-я]*|диспле[йяе]|монитор[а-я]*|в сон|спящ[а-я]* режим/u,/гас[а-я]*|тух[а-я]*|выключа[а-я]*|тайм ?аут|в сон|спящ[а-я]* режим/u],
        [/\b(?:windows|pc|laptop|computer)\b/u,/\b(?:sleep|screen|display|monitor)\b/u,/\b(?:timeout|times? out|goes dark|goes to sleep|turns off|wont turn off|sleep too soon)\b/u]],
 ["57", [/(?:^| )(?:наушник|гарнитур)[а-я]*(?: |$)/u, /\b(?:windows|bluetooth)\b|(?:винд|блюту)[а-я]*/u, /звук[а-я]*|тишин[а-я]*/u, /подключ[а-я]*|сопряж[а-я]*/u],
        [/\b(?:headphones|headset|earbuds)\b/u,/\b(?:windows|bluetooth)\b/u,/\b(?:sound|audio|silent)\b/u,/\b(?:connect\w*|pair\w*|sees)\b/u]],
 ["51", [/телефон[а-я]*|\bandroid\b/u, /(?:\busb\b|кабел[а-я]*|компьютер[а-я]*|(?:^| )пк(?: |$))/u, /только заряжа[а-я]*|передач[а-я]* файлов|не видит/u],
        [/\b(?:android|phone)\b/u,/\b(?:usb|cable|pc|computer)\b/u,/\b(?:only (?:to )?charg\w*|file transfer|doesnt see|wont recognize)\b/u]],
 ["06", [/(?:^| )(?:windows|винд[а-я]*|пк|ноут[а-я]*|комп(?:ьютер)?[а-я]*)(?: |$)/u,/звук[а-я]*|аудио/u,/не работа[а-я]*|нет|пропал[а-я]*|не слыш[а-я]*/u],
        [/\b(?:windows|pc|computer|laptop)\b/u,/\b(?:audio|sound)\b/u,/\b(?:no|missing|gone|wont|not|doesnt)\b/u]],
 ["56", [/(?:^| )(?:ноут[а-я]*|комп(?:ьютер)?[а-я]*|пк|винд[а-я]*|windows)(?: |$)/u,/(?:^| )(?:wifi|вайфай|беспровод[а-я]*)(?: |$)/u,/не |нет|пропал[а-я]*|отвалил[а-я]*/u],
        [/\b(?:laptop|computer|pc|windows)\b/u,/\b(?:wifi|wireless)\b/u,/\b(?:no|missing|vanished|gone|wont|not|doesnt|drops?)\b/u]],
 ["34", [/(?:^| )(?:windows|винд[а-я]*|пк|ноут[а-я]*|комп(?:ьютер)?[а-я]*)(?: |$)/u,/мало места|не хватает места|память заполнен[а-я]*|диск[а-я]* заполнен[а-я]*/u],
        [/\b(?:windows|pc|computer|laptop)\b/u,/\b(?:low disk space|out of space|storage is full|disk is full|not enough space)\b/u]],
 ["08", [/^(?!.*(?:шрифт|мелк|отключить|настроить)).*$/u, /(?:^| )час(?:ах|ы|ов|ам)(?: |$)|\bwear os\b/u,/уведомлен[а-я]*|оповещен[а-я]*|пуш[а-я]*/u,/пропал[а-я]*|не приход[а-я]*|перестал[а-я]*|нет/u],
        [/^(?!.*\b(?:font|text|small|size|configure|disable)\b).*$/u,/\b(?:watch|smartwatch|wear os)\b/u,/\b(?:notifications|alerts)\b/u,/\b(?:missing|no|stopped|wont|not|dont|arent)\b/u]],
 ["61", [/плей ?маркет|\bgoogle play\b/u,/груз[а-я]*|кач[а-я]*|ожида[а-я]*|завис[а-я]*/u],
        [/\b(?:play store|google play)\b/u,/\b(?:pend\w*|load\w*|spin\w*|download\w*|stuck)\b/u]],
 ["58", [/экран[а-я]*|тачскрин[а-я]*|сенсор[а-я]*/u, /(?:телефон[а-я]*|смартфон[а-я]*|андроид[а-я]*|android)/u,/не слуша[а-я]*|не реагиру[а-я]*|сам нажима[а-я]*|фантомн[а-я]*/u],
        [/\b(?:screen|touchscreen|touch)\b/u,/\b(?:android|phone)\b/u,/\b(?:unresponsive|doesnt respond|ghost touches|misses taps)\b/u]],
 ["89", [/bitlocker|битлок[еэ]р/u,/ключ|код восстановления|запрашива[а-я]*|прос[а-я]*|recovery/u,/^(?!.*(?:отключить|обход|удалить|взломать)).*$/u],
        [/\bbitlocker\b/u,/\b(?:recovery|key|48 digit|asking|asks|prompt)\b/u,/^(?!.*\b(?:disable|bypass|crack|remove)\b).*$/u]],
 ["88", [/автоматическ[а-я]* восстанов[а-я]*|восстанов[а-я]* при загруз[а-я]*|(?:windows|винд[а-я]*).*не (?:груз[а-я]*|загружа[а-я]*|запуска[а-я]*)/u,/^(?!.*(?:установ[а-я]* обнов|не запуска[а-я]* обнов|не запуска[а-я]* прилож|нет сигнал|не включа[а-я]* пк)).*$/u],
        [/\b(?:automatic repair|startup repair|windows(?: 11)? (?:wont|cant|will not|doesnt) (?:start|boot))\b/u,/^(?!.*\b(?:app|update|password|no power)\b).*$/u]],
 ["87", [/(?:android|андроид|телефон|смартфон)/u,/перезагружа[а-я]*|перезапуска[а-я]*|(?:завис|застрял)[а-я]* на логотип[а-я]*|циклич[а-я]* загруз[а-я]*/u,/^(?!.*(?:как перезагрузить|по расписанию|айфон|iphone|wi ?fi|вайфай)).*$/u],
        [/\b(?:android|phone|smartphone)\b/u,/\b(?:keeps? (?:restarting|rebooting)|boot ?loop|stuck on (?:the |its )?(?:boot )?logo|restarts? itself)\b/u,/^(?!.*\b(?:iphone|ipad|simulator|how to restart|wifi)\b).*$/u]],
 ["90", [/install failed update incompatible|конфликт пакет[а-я]*|(?:apk|апк).*(?:не став[а-я]*|не устан[а-я]*|не обнов[а-я]*|подпис[а-я]*|конфликт[а-я]*)|(?:не став[а-я]*|не устан[а-я]*|не обнов[а-я]*).*(?:apk|апк)/u],
        [/\b(?:install failed update incompatible|package conflict)\b|\bapk\b.*(?:wont install|not installed|doesnt install|signature mismatch|update failed|cant update)|(?:cant install|wont install).*\bapk\b/u],62],
 ["91", [/\bwindows\b|винд|пк|монитор|ноут[а-я]*/u,/герц|частот[а-я]* обнов[а-я]*|(?:60|120|144|165|240)\s*(?:гц|hz)/u],
        [/\b(?:windows|pc|laptop|monitor|display)\b/u,/\brefresh rate\b|\b(?:60|120|144|165|240) ?hz\b/u],61],
 ["92", [/влаг[а-я]*|жидкост[а-я]*|мусор[а-я]*|знач[а-я]* капл[а-я]*/u, /usb|заряд[а-я]*|разъем[а-я]*|порт|телефон|самсунг|пиксел/u],
        [/\b(?:liquid|moisture|debris|water drop|unplug charger)\b/u, /\b(?:usb|charging|charger|port|android|phone|galaxy|pixel)\b/u],70],
 ["93", [/windows|винд|пк|ноут[а-я]*|компьютер[а-я]*|powercfg/u,/выходит из сна|просыпа[а-я]*|пробужда[а-я]*|пробужден[а-я]*|lastwake|waketimers/u,/^(?!.*(?:не просыпа|не пробужда|не выходит из сна)).*$/u],
        [/\b(?:windows|pc|computer|laptop|powercfg)\b/u,/\b(?:wakes? (?:up |from sleep )?(?:on its own|by itself|unexpectedly)|wakes? (?:up )?from sleep|lastwake|waketimers)\b/u,/^(?!.*\b(?:wont|doesnt|cant|cannot|will not) wake\b).*$/u],70],
 ["94", [/\b(?:sms|rcs)\b|смс|ркс/u,/не (?:отправ[а-я]*|приход[а-я]*|достав[а-я]*|работа[а-я]*)|завис[а-я]*|не уда[а-я]*|ошибк[а-я]*/u,/^(?!.*(?:мошенн|фишинг|подозрит|подтвержд|вход в аккаунт|код входа|проверочн)).*$/u],
        [/\b(?:sms|rcs)\b/u,/\b(?:wont|doesnt|not|cannot|cant|stuck|failed|failure|fails|pending)\b/u,/^(?!.*\b(?:scam|phishing|suspicious|login|verification code|2fa)\b).*$/u],71],
 ["95", [/batteryreport|износ[а-я]* (?:батар[а-я]*|аккумулятор[а-я]*)|емкост[а-я]* (?:батар[а-я]*|аккумулятор[а-я]*)|отчет[а-я]* о батар[а-я]*/u,/batteryreport|windows|винд|ноут[а-я]*|powercfg/u,/^(?!.*(?:андроид|android|айфон|iphone)).*$/u],
        [/\b(?:batteryreport|battery health|battery wear|battery report|battery capacity|full charge capacity)\b/u,/\b(?:batteryreport|windows|laptop|powercfg)\b/u,/^(?!.*\b(?:android|iphone|macbook)\b).*$/u],71],
 ["96", [/точк[а-я]* доступ[а-я]*|разда[а-я]* интернет[а-я]*|usb модем|хотспот/u,/не работ[а-я]*|нет интернет[а-я]*|без интернет[а-я]*|подключ[а-я]*|не вид[а-я]*|не находит/u],
        [/\b(?:hotspot|tethering)\b/u,/\b(?:no internet|connected|wont connect|not working|not visible|not showing|cant see)\b/u,/^(?!.*\b(?:iphone|ipad)\b).*$/u],76],
 ["97", [/windows|винд[а-я]*|ноут[а-я]*|пк/u,/черн[а-я]* экран|пуст[а-я]* экран|пуст[а-я]* рабоч[а-я]* стол/u,/после вход[а-я]*|после парол[а-я]*|курс[а-я]*|вид[а-я]* мыш[а-я]*/u],
        [/\b(?:windows|pc|laptop)\b/u,/\b(?:black screen|blank screen|blank desktop)\b/u,/\b(?:after sign in|after signing in|after login|after password|cursor|pointer)\b/u],78],
 ["98", [/wear os|(?:^| )час(?:ы|ах|ов)(?: |$)/u,/микрофон|диктов[а-я]*|голос[а-я]* ввод|помощник не слыш[а-я]*/u],
        [/\b(?:wear os|watch|smartwatch)\b/u,/\b(?:microphone|voice typing|dictation|assistant cannot hear|assistant cant hear)\b/u],76],
 ["99", [/андроид|android|прилож[а-я]*/u,/фото[а-я]*|галере[а-я]*|сним[а-я]*/u,/не вид[а-я]*|не показыва[а-я]*|доступ[а-я]*|только выбран[а-я]*/u],
        [/\b(?:android|app)\b/u,/\b(?:photos|photo library|gallery|pictures)\b/u,/\b(?:cant see|cannot see|doesnt see|not showing|access|selected|missing)\b/u],75],
 ["100", [/windows|винд[а-я]*|ноут[а-я]*|пк/u,/сбива[а-я]* (?:время|дат[а-я]*)|неверн[а-я]* (?:время|дат[а-я]*)|часов[а-я]* пояс/u],
         [/\b(?:windows|pc|laptop)\b/u,/\b(?:wrong time|wrong date|time zone|clock resets?|clock is wrong|date resets?)\b/u],75],
 ["101", [/gboard|андроид|android|телефон[а-я]*/u,/клавиатур[а-я]*/u,/не появ[а-я]*|не открыв[а-я]*|пропал[а-я]*|не показыва[а-я]*/u],
         [/\b(?:gboard|android|phone)\b/u,/\b(?:keyboard|gboard)\b/u,/\b(?:missing|disappears?|wont appear|doesnt appear|not showing|gone)\b/u],76]
];
function contextualGuideWeights(query,language){
 const slot=language==="en"?1:0, weights=new Map();
 guideIntents.forEach(([id,ru,en,weight],index)=>{
  if((slot?en:ru).every(condition=>condition.test(query)))weights.set("guide-"+id+".html",weight??80-index*3);
 });
 return weights;
}
// Keep the catalogue index in memory only. Normalizing titles or scanning every
// word again on each keystroke makes otherwise small searches expensive on phones.
const indexedCards=new WeakMap();
const preparedSynonyms=new Map();
function synonymIndex(language){
 if(!preparedSynonyms.has(language)){
  preparedSynonyms.set(language,(synonymGroups[language]||[]).map(group=>({
   aliases:group.aliases.map(normalize),terms:group.terms.map(normalize),preferred:group.preferred?.map(normalize),weight:group.weight
  })));
 }
 return preparedSynonyms.get(language);
}
const containsPhrase=(text,phrase)=>(" "+text+" ").includes(" "+phrase+" ");
function guideIndex(item){
 let entry=indexedCards.get(item);
 if(entry&&entry.originalTitle===item.title&&entry.originalDescription===item.desc&&entry.originalCategory===item.cat)return entry;
 const title=normalize(item.title),desc=normalize(item.desc),cat=normalize(item.cat),corpus=[title,desc,cat].join(" ");
 const titleWords=new Set(title.split(" ")),buckets=new Map();
 for(const word of new Set(corpus.split(" "))){
  // A misspelling can match only words within one character in length.
  if(word.length<5)continue;
  if(!buckets.has(word.length))buckets.set(word.length,[]);
  buckets.get(word.length).push(word);
 }
 entry={originalTitle:item.title,originalDescription:item.desc,originalCategory:item.cat,title,desc,cat,corpus,aliasCorpus:normalize([item.title,item.desc,item.cat].join(" ")),titleWords,buckets,scores:new Map()};
 indexedCards.set(item,entry);
 return entry;
}
function guideTermScore(entry,term){
 if(entry.scores.has(term))return entry.scores.get(term);
 let best=0;
 if(entry.titleWords.has(term))best=7;
 else if(entry.title.includes(term))best=5;
 else if(entry.desc.includes(term))best=3;
 else if(entry.cat.includes(term))best=2;
 else if(term.length>=5){
  for(let length=term.length-1;length<=term.length+1;length++){
   if(entry.buckets.get(length)?.some(word=>distanceOne(term,word))){best=1;break;}
  }
 }
 if(entry.scores.size>=32)entry.scores.delete(entry.scores.keys().next().value);
 entry.scores.set(term,best);
 return best;
}
// Generic words such as “quickly” or “phone” are not evidence of battery drain.
function phoneDrainQuery(query,language){
 if(language==="en"){
  return /\b(?:android|phone|smartphone|pixel|galaxy)\b/u.test(query)&&
   /\b(?:drain\w*|dies (?:fast|quickly)|runs? out (?:fast|quickly)|los(?:es|ing) charge)\b/u.test(query)&&
   !/\b(?:iphone|ipad|ios|windows|laptop|computer|pc|watch|smartwatch|wear os)\b/u.test(query);
 }
 return /(?:^| )(?:android|андроид[а-я]*|телефон[а-я]*|смартфон[а-я]*|самсунг[а-я]*|пиксел[а-я]*)(?: |$)/u.test(query)&&
  /(?:^| )(?:сад[ия][а-я]*|сели|разряж[а-я]*|теря[а-я]* заряд|быстро расход[а-я]* заряд)(?: |$)/u.test(query)&&
  !/(?:^| )(?:iphone|ipad|ios|айфон[а-я]*|айпад[а-я]*|windows|винд[а-я]*|ноут[а-я]*|компьютер[а-я]*|пк|час(?:ы|ах|ов|ам)|wear os)(?: |$)/u.test(query);
}
function phoneDrainGuide(item,title,language){
 return item.cat==="Android"&&(item.url==="guide-02.html"||
  (language==="en"?/\b(?:battery (?:life|drain\w*)|drains? (?:fast|quickly)|power consumption)\b/u:
   /батаре[а-я]* (?:быстро|сад[ия]|разряж)|разряж[а-я]*|расход[а-я]* (?:заряд|энерги|батаре)/u).test(title));
}
// Narrow high-confidence device + symptom combinations before fuzzy ranking.
function scopedGuideIntent(query,language){
 const en=language==="en";
 const windows=(en?/\b(?:windows|win(?:10|11)|laptops?|pcs?|computers?)\b/u:/(?:^| )(?:windows|винд[а-я]*|ноут[а-я]*|пк|комп(?:ьютер)?[а-я]*)(?: |$)/u).test(query);
 const watch=(en?/\b(?:watch(?:es)?|smartwatch(?:es)?|wear os)\b/u:/(?:^| )(?:час(?:ы|ах|ов|ам|ами)|смарт часы|wear os)(?: |$)/u).test(query);
 const android=(en?/\b(?:android|phones?|smartphones?|pixel|galaxy|samsung)\b/u:/(?:^| )(?:android|андр(?:оид|ойд)[а-я]*|телефон[а-я]*|смартфон[а-я]*|самсунг[а-я]*|пиксел[а-я]*)(?: |$)/u).test(query);
 const unsupported=(en?/\b(?:iphone|ipad|ios|macbook|macos|linux|apple watch)\b/u:/(?:^| )(?:iphone|ipad|ios|айфон[а-я]*|айпад[а-я]*|macbook|макбук[а-я]*|macos|linux|линукс[а-я]*|apple watch|эпл вотч)(?: |$)/u).test(query);
 const drain=en
  ? /\b(?:battery|charge)\b/u.test(query)&&/\b(?:drain\w*|dies|dead|runs? out|los(?:es|ing) charge|battery life)\b/u.test(query)
  : /(?:^| )(?:разряж[а-я]*|сад[ия][а-я]*|сел(?:а|и)?|расход[а-я]* (?:заряд|батаре)[а-я]*)(?: |$)/u.test(query);
 if(drain&&!/экран|диспле|монитор|\b(?:screen|display|monitor)\b/u.test(query)){
  if(unsupported&&!/\b(?:android|windows|wear os)\b|андр(?:оид|ойд)|винд/u.test(query))return [];
  if(!unsupported&&windows&&!watch&&!android)return ["95"];
  if(!unsupported&&watch&&!windows&&!android)return ["42","26"];
 }
 if(Number(windows)+Number(watch)+Number(android)!==1||unsupported)return null;
 const wifi=(en?/\b(?:wifi|wireless network)\b/u:/(?:^| )(?:wifi|вайфа(?:й|я|ю|ем|е)|беспровод[а-я]* сет[а-я]*)(?: |$)/u).test(query);
 const connectionProblem=(en?/\b(?:cannot|cant|wont|not|doesnt|no wifi|no internet|disconnect\w*|drops?|missing|vanished|gone)\b/u:/(?:^| )(?:не|нет|пропал[а-я]*|отвалил[а-я]*|отключа[а-я]*|без интернет[а-я]*)(?: |$)/u).test(query);
 if(wifi&&connectionProblem&&!/hotspot|tethering|разда[а-я]* интернет|точк[а-я]* доступ[а-я]*|хотспот/u.test(query)){
  if(windows)return ["56"];
  if(watch)return ["86"];
  const androidNoInternet=en?/\b(?:no internet|without internet|internet (?:doesnt|wont|not) work)\b/u:/нет интернет[а-я]*|без интернет[а-я]*|интернет[а-я]* не работа[а-я]*/u;
  return androidNoInternet.test(query)?["77"]:["03"];
 }
 const mic=(en?/\b(?:microphones?|mics?)\b/u:/микрофон[а-я]*/u).test(query);
 const audioProblem=(en?/\b(?:no|quiet|silent|not|doesnt|wont|cant|cannot|stopped)\b/u:/не работа[а-я]*|не слыш[а-я]*|нет звука|тихи[йе]|тихо/u).test(query);
 if(windows&&mic&&audioProblem&&!/\bbrowser\b|браузер/u.test(query))return ["64"];
 return null;
}
window.rankGuideSearch=function(items,query,category,language){
 const raw=String(query??"").slice(0,180);
 const q=normalize(raw);
 const ignored=stopWords[language]||new Set();
 const tokens=q.split(" ").filter(token=>token.length>1&&!ignored.has(token));
 const inCategory=item=>!category||category==="Все"||category==="All"||item.cat===category;
 if(!q)return raw.trim()?[]:items.filter(inCategory);
 if(q.length>=4){
  const exactTitles=items.filter(item=>inCategory(item)&&guideIndex(item).title.includes(q));
  if(exactTitles.length)return exactTitles;
 }
 // The scenario picker shares this ranker but doesn't use the guide catalogue.
 if(items.some(item=>item.url==="guide-02.html")){
  const intent=scopedGuideIntent(q,language);
  if(intent){
   if(!intent.length)return [];
   const direct=intent.map(id=>items.find(item=>item.url==="guide-"+id+".html")).filter(Boolean);
   if(direct.length)return direct.filter(inCategory);
  }
 }
 const drain=phoneDrainQuery(q,language);
 const batteryMatches=drain?items.filter(item=>phoneDrainGuide(item,guideIndex(item).title,language)):[];
 if(batteryMatches.length){
  // Let explicit filters win; an incompatible filter can offer the standard “All” recovery.
  return batteryMatches.filter(inCategory).sort((a,b)=>Number(b.url==="guide-02.html")-Number(a.url==="guide-02.html"));
 }
 const groups=synonymIndex(language);
 const exactAliasGroup=groups.find(group=>group.aliases.includes(q));
 if(exactAliasGroup&&tokens.length<=1){
  const aliasMatches=items.filter(item=>inCategory(item)&&exactAliasGroup.aliases.some(alias=>containsPhrase(guideIndex(item).aliasCorpus,alias)));
  if(aliasMatches.length)return aliasMatches;
 }
 const matches=groups.filter(group=>group.aliases.some(alias=>containsPhrase(q,alias)));
 const terms=[...new Set([...tokens,...matches.flatMap(group=>group.terms)])];
 const preferred=matches.filter(group=>group.preferred?.length);
 const contexts=contextualGuideWeights(q,language);
 const minimumMatches=tokens.length>=3&&!matches.length?2:1;
 return items.map((item,index)=>{
  if(category&&category!=="Все"&&category!=="All"&&item.cat!==category)return null;
  const entry=guideIndex(item);
  const {title,desc,corpus}=entry;
  const contextBoost=contexts.get(item.url)||0;
  let score=contextBoost+preferred.reduce((max,group)=>group.preferred.some(phrase=>containsPhrase(title,phrase))?Math.max(max,group.weight??12):max,0),matched=0;
  if(q.length>1&&title.includes(q))score+=14;
  else if(q.length>1&&desc.includes(q))score+=7;
  terms.forEach(term=>{
   const best=guideTermScore(entry,term);
   if(best){score+=best;matched++;}
  });
  if(tokens.length>1&&tokens.every(token=>corpus.includes(token)))score+=4;
  return score?{item,index,score,matched,contextBoost}:null;
 }).filter(result=>result&&(result.contextBoost||result.matched>=minimumMatches)).sort((a,b)=>b.score-a.score||b.matched-a.matched||a.index-b.index).map(result=>result.item);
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
const toolDefs = [
 {url:"devices.html#usb-c-dock",
  ru:{title:"Подключение док-станции USB‑C",desc:"Сверь питание, видео и данные отдельно, а затем сравни с прямым подключением.",
      terms:/^(?:usb|юсб|type)$/u,require:/^(?:док|докстанци[а-я]*|станци[а-я]*|хаб[а-я]*)$/u,
      skip:/^(?:arduino|esp32|esp8266|ардуин[а-я]*|sha256|документ[а-я]*|уязвим[а-я]*)$/u},
  en:{title:"USB-C dock or hub checks",desc:"Check power, video and data separately and compare with a direct connection.",
      terms:/^(?:usb|type)$/u,require:/^(?:dock|docks|docking|hub|hubs)$/u,
      skip:/^(?:arduino|esp32|esp8266|sha256|exploit|vulnerability)$/u}},
 {url:"connection-help.html#usb",
  ru:{title:"Проверка USB и кабелей",desc:"Начни с безопасной проверки телефона, флешки или USB-C монитора.",
      terms:/^(?:usb|юсб|кабел[а-я]*|провод[а-я]*)$/u,
      require:/^(?:диагност[а-я]*|помощник[а-я]*|провер[а-я]*)$/u,
      skip:/^(?:arduino|esp32|esp8266|ардуин[а-я]*|скорост[а-я]*|врем[а-я]*|sha256)$/u},
  en:{title:"USB and cable checks",desc:"Start with safe checks for a phone, drive or USB-C display.",
      terms:/^(?:usb|cables?|wired)$/u,require:/^(?:diagnose|diagnostic|helper|test|checks?)$/u,
      skip:/^(?:arduino|esp32|esp8266|speed|time|sha256)$/u}},
 {url:"board-help.html",
  ru:{title:"Разбор ошибки Arduino или ESP",desc:"Определи, где остановилась загрузка: сборка, COM-порт, модель платы или передача.",
      terms:/^(?:arduino|arduina|\u0430\u0440\u0434\u0443\u0438\u043d[а-я]*|esp(?:32|8266)|esptool)$/u,
      require:/^(?:разбор[а-я]*|разобр[а-я]*|помощник[а-я]*|диагност[а-я]*)$/u},
  en:{title:"Arduino and ESP error helper",desc:"Distinguish build, serial port, board selection and transfer errors.",
      terms:/^(?:arduino|esp(?:32|8266)|esptool)$/u,require:/^(?:diagnose|diagnostic|helper|analy[sz]e|troubleshoot)$/u}},
 {url:"file-tools.html#file-checksum",
  ru:{title:"Сверка SHA-256",desc:"Сравни контрольную сумму файла с той, которую опубликовал издатель.",
      terms:/^(?:sha256|sha|хеш[а-я]*|контрольн[а-я]*)$/u,
      condition:/^(?:sha256|256|файл[а-я]*|сумм[а-я]*|загрузк[а-я]*|архив[а-я]*)$/u,
      skip:/^(?:парол[а-я]*|майнинг[а-я]*|сертификат[а-я]*|строк[а-я]*|взлом[а-я]*)$/u},
  en:{title:"SHA-256 check",desc:"Compare a file against the checksum published by the software provider.",
      terms:/^(?:sha256|sha|hash|checksum)$/u,
      condition:/^(?:sha256|256|files?|checksum|archive|download)$/u,
      skip:/^(?:passwords?|mining|certificates?|strings?|hack\w*)$/u}},
 {url:"file-tools.html#file-transfer",
  ru:{title:"Сколько времени займёт копирование",desc:"Сравни время копирования на двух скоростях.",
      terms:/^(?:передач[а-я]*|копир[а-я]*|загруз[а-я]*|скачив[а-я]*)$/u,
      require:/^(?:врем[а-я]*|долго|сколько|расчет[а-я]*|калькулятор[а-я]*)$/u,
      condition:/^(?:файл[а-я]*|гигабайт[а-я]*|гб|гиб|gb|архив[а-я]*|флешк[а-я]*)$/u,
      skip:/^(?:отключ[а-я]*|ошибк[а-я]*|почему|обновлен[а-я]*|драйвер[а-я]*)$/u},
  en:{title:"File transfer time",desc:"Estimate how long the same file takes to copy at two speeds.",
      terms:/^(?:transfer\w*|cop(?:y|ying)|download\w*)$/u,
      require:/^(?:time|long|estimate|calculator|calculate)$/u,
      condition:/^(?:files?|g(?:i)?b|archive|drive)$/u,skip:/^(?:why|stops?|failed|errors?|updates?|driver)$/u}},
 {url:"file-tools.html#file-capacity",
  ru:{title:"Хватит ли места для файлов?",desc:"Сравни размер файлов и свободное место с учётом запаса или лимита FAT32.",
      terms:/^(?:мест[а-я]*|fat32|флешк[а-я]*|помест[а-я]*|влез[а-я]*|накопител[а-я]*)$/u,
      require:/^(?:хватит|хват[а-я]*|помест[а-я]*|влез[а-я]*|fat32|расчет[а-я]*|калькулятор[а-я]*|сколько)$/u,
      skip:/^(?:освобод[а-я]*|очист[а-я]*|оператив[а-я]*|озу)$/u,
      condition:/^(?:мест[а-я]*|fat32|файл[а-я]*|гб|gb|архив[а-я]*|флешк[а-я]*|гиб|gib)$/u},
  en:{title:"Will the files fit?",desc:"Compare file sizes with free space, a reserve or the FAT32 file limit.",
      terms:/^(?:space|storage|fat32|fit|drive)$/u,
      require:/^(?:enough|fit|fat32|calculator|calculate|capacity)$/u,
      condition:/^(?:files?|space|storage|g(?:i)?b|fat32|archive|drive)$/u,skip:/^(?:ram|clear|cleanup|cleaner)$/u}},
 {url:"battery-tools.html#battery-capacity",
  ru:{title:"Рассчитать остаточную ёмкость батареи",desc:"Сравни два числа из отчёта Windows, не загружая сам файл.",
      terms:/^(?:батаре[а-я]*|аккумулятор[а-я]*|batteryreport)$/u,require:/^(?:калькулятор[а-я]*|расчет[а-я]*|рассчита[а-я]*|посчита[а-я]*)$/u,
      condition:/^(?:windows|винд[а-я]*|ноут[а-я]*|batteryreport)$/u,skip:/^(?:android|телефон[а-я]*|смартфон[а-я]*|айфон[а-я]*)$/u},
  en:{title:"Calculate laptop battery capacity",desc:"Compare two values from the Windows report without uploading the report.",
      terms:/^(?:battery|batteryreport)$/u,require:/^(?:calculate|calculator|ratio|compare)$/u,
      condition:/^(?:windows|laptop|batteryreport)$/u,skip:/^(?:android|phones?|iphone|macbook)$/u}},
 {url:"battery-tools.html",
  ru:{title:"Сравнение расхода батареи",desc:"Сравни два ручных замера или засеки время одного замера.",
      terms:/^(?:батаре|аккумулятор|заряд)[а-я]*$/u,
      require:/^(?:замер|сравн|расход)[а-я]*$/u},
  en:{title:"Battery drain comparison",desc:"Compare two manual measurements or time a session.",
      terms:/^(?:battery|charge)$/u,
      require:/^(?:drain|compare|measurement)$/u}},
 {url:"prep.html",
  ru:{title:"Чек-листы подготовки",desc:"Проверь данные перед обновлением, переносом на телефон или ремонтом.",
      terms:/^(?:обновлен|перенос|ремонт|сервис)[а-я]*$/u,
      require:/^(?:перед|подготов[а-я]*|чек|чеклист[а-я]*)$/u},
  en:{title:"Preparation checklists",desc:"Check your data before an update, phone migration or repair.",
      terms:/^(?:update|migration|repair|transfer)\w*$/u,
      require:/^(?:prepare|preparing|before|checklist)$/u}},
 {url:"diagnostics.html#frame-test",
  ru:{title:"Проверка плавности в браузере",desc:"Сравни частоту и интервалы кадров браузера, без замера частоты самого экрана.",
      terms:/^(?:fps|фпс|герцовк[а-я]*|плавност[а-я]*|кадр[а-я]*)$/u,
      skip:/^(?:видео|съемк[а-я]*|запис[а-я]*|игр[а-я]*|монт[а-я]*|редактир[а-я]*)$/u},
  en:{title:"Browser motion check",desc:"Compare browser frame timing; this does not measure display refresh rate.",
      terms:/^(?:fps|stutter(?:ing)?|smoothness)$/u,skip:/^(?:games?|gaming|videos?|record\w*|edit\w*)$/u}},
 {url:"diagnostics.html?device=Windows&issue=external-display",
  ru:{title:"Диагностика внешнего монитора",desc:"Проверь вход, кабель и настройки второго экрана.",
      terms:/^монитор[а-я]*$/u,require:/^(?:внешн|втор|черн|показыв|изображ|подключ)[а-я]*$/u},
  en:{title:"External monitor troubleshooting",desc:"Check the input, cable and second-display settings.",
      terms:/^monitors?$/u,require:/^(?:external|second|black|picture|connect\w*)$/u}},
 {url:"diagnostics.html?device=Android&issue=phone-startup",
  ru:{title:"Телефон не включается",desc:"Проверь, есть ли питание, реакция телефона и изображение.",
      terms:/^(?:включа[а-я]*|запуска[а-я]*|экран[а-я]*|логотип[а-я]*|перезагружа[а-я]*)$/u,
      require:/^(?:телефон[а-я]*|смартфон[а-я]*|андроид[а-я]*|android)$/u,
      condition:/^(?:не|нет|черн[а-я]*|темн[а-я]*|завис[а-я]*|бесконечно)$/u,
      skip:/^(?:камера[а-я]*|блюту[зс][а-я]*|фонар[а-я]*|айфон[а-я]*|iphone)$/u},
  en:{title:"Android phone won’t turn on",desc:"Check power, startup and the display without resetting the phone.",
      terms:/^(?:turn|start\w*|boots?|screen|logo|power|reboots?)$/u,require:/^(?:phones?|android|smartphones?)$/u,
      condition:/^(?:no|not|wont|doesnt|cant|black|blank|stuck|loop)$/u,skip:/^(?:camera|flashlight|iphone|ios|bluetooth)$/u}},
 {url:"diagnostics.html?device=Windows&issue=pc-startup",
  ru:{title:"Компьютер не включается или не запускает Windows",desc:"Отличи сбой питания, экрана и запуска, не рискуя файлами.",
      terms:/^(?:включа[а-я]*|запуска[а-я]*|загружа[а-я]*|экран[а-я]*|логотип[а-я]*|питани[а-я]*)$/u,
      require:/^(?:ноутбук[а-я]*|компьютер[а-я]*|комп[а-я]*|пк|windows|винд[а-я]*)$/u,
      condition:/^(?:не|нет|черн[а-я]*|темн[а-я]*|завис[а-я]*)$/u,
      skip:/^(?:камер[а-я]*|обновлен[а-я]*|второй|внешний|файл[а-я]*)$/u},
  en:{title:"Computer won’t turn on or boot",desc:"Distinguish power, display and startup failures without losing files.",
      terms:/^(?:turn|start\w*|boots?|screen|logo|power)$/u,require:/^(?:computers?|laptops?|pcs?|windows)$/u,
      condition:/^(?:no|not|wont|doesnt|cant|black|blank|stuck)$/u,skip:/^(?:camera|updates?|second|external|files?)$/u}},
 {url:"diagnostics.html?device=Android&issue=charging",
  ru:{title:"Телефон не заряжается",desc:"Пройди безопасные проверки кабеля, адаптера и разъёма.",
      terms:/^заряжа[а-я]*$/u,require:/^(?:не|медленно)$/u,
      skip:/^(?:час[а-я]*|ноутбук[а-я]*|айфон[а-я]*|iphone)$/u},
  en:{title:"Phone not charging",desc:"Run safe checks for the charging cable, adapter and port.",
      terms:/^charg(?:e|es|ing)$/u,require:/^(?:not|wont|slowly)$/u,
      skip:/^(?:watch|smartwatch|laptop|iphone)$/u}},
 {url:"diagnostics.html#network-test", native:false,
  ru:{title:"Тест подключения", desc:"Проверь, отвечает ли «Техпомощник» по сети, а не из офлайн-копии.",
      terms:/^интернет[а-я]*$|^(?:вайфай|wifi|wi)$/u,
      skip:/^(?:bluetooth|блюту[зс][а-я]*|скорост[а-я]*|провод[а-я]*|наушник[а-я]*)$/u},
  en:{title:"Connection check",desc:"Check whether the site responds over the network, not from its offline copy.",
      terms:/^(?:internet|wifi|wi|network)$/u,
      skip:/^(?:bluetooth|speed|headphones?)$/u}},
 {url:"diagnostics.html#camera-test",
  ru:{title:"Тест камеры", desc:"Проверь, появляется ли изображение с камеры в браузере.",
      terms:/^(?:камер|вебкамер)[а-я]*$/u,
      skip:/^(?:наблюден|видеонаблюден|скрыт)[а-я]*$/u},
  en:{title:"Camera test",desc:"Check that a live picture appears from your camera.",
      terms:/^(?:cameras?|webcams?)$/u,
      skip:/^(?:security|surveillance|hidden)$/u}},
 {url:"diagnostics.html#mic-test",
  ru:{title:"Тест микрофона", desc:"Скажи несколько слов и посмотри на шкалу сигнала.",
      terms:/^микрофон[а-я]*$/u},
  en:{title:"Microphone test",desc:"Speak and see whether the signal meter responds.",
      terms:/^(?:microphones?|mics?)$/u}},
 {kind:"display",url:"diagnostics.html#screen-test",
  ru:{title:"Тест экрана",desc:"Проверь, остаются ли точки или пятна на однотонных фонах.",
      terms:/^(?:экран|диспле[йяе]|монитор|пиксел|битый|пятн)[а-я]*$/u,
      skip:/^(?:блокировк|запис|заставк|яркост|разрешен|второй|черн|темн|шрифт|масштаб|контраст)[а-я]*$/u},
  en:{title:"Display test",desc:"Look for dots or patches against solid colors.",
      terms:/^(?:screens?|displays?|monitors?|pixels?|spots?)$/u,
      skip:/^(?:lock|record\w*|wallpaper|brightness|resolution|second|black|dark|time|fonts?|scale|scaling|contrast|zoom)$/u}},
 {kind:"input",url:"diagnostics.html#input-test",
  ru:{title:"Тест тачскрина и мыши",desc:"Проверь касания, клики и прокрутку.",
      terms:/^(?:(?:тачскрин|тачпад|сенсор|клик|касани|прокрутк)[а-я]*|мышь|мыши|мышью|мышка|мышку|мышки|мышкой)$/u,
      skip:/^(?:отпечат|приближен|свет|камер|отключ)[а-я]*$/u},
  en:{title:"Touchscreen and mouse test",desc:"Check taps, clicks and scrolling.",
      terms:/^(?:touchscreens?|touchpads?|trackpads?|mouse|mice|clicks?|scroll\w*)$/u,
      skip:/^(?:disable|fingerprint|proximity|camera|speed)$/u}},
 {url:"guide-38.html#keyboard-test",
  ru:{title:"Тест клавиатуры",desc:"Узнай, какие нажатия и клавиши видит браузер.",
      terms:/^(?:клавиатур|клавиш)[а-я]*$/u,
      skip:/^(?:раскладк|язык|яркост|замен|покупк|подсвет)[а-я]*$/u},
  en:{title:"Keyboard test",desc:"See which key presses the browser detects.",
      terms:/^(?:keyboards?|keycaps?|keystrokes?)$/u,
      skip:/^(?:api|layout|language|password|product|recovery|license|encryption|security|backlight)$/u}},
 {url:"guide-06.html#sound-check",
  ru:{title:"Тест динамиков и наушников",desc:"Включи короткий сигнал отдельно слева и справа.",
      terms:/^(?:динамик|наушник|стерео|звук)[а-я]*$/u,
      skip:/^(?:уведомлен|мелоди|рингтон|запис|микрофон|яркост|блюту|bluetooth)[а-я]*$/u},
  en:{title:"Speaker and headphone test",desc:"Play a short sound in the left and right channels.",
      terms:/^(?:speakers?|headphones?|stereo|audio|sound)$/u,
      skip:/^(?:notifications?|ringtones?|record\w*|microphones?|mics?|bluetooth)$/u}}
];
function connectionGuideMatch(text,lang,native){
 const wifi=lang==="en"?/(?:^| )(?:wifi|network|internet)(?: |$)/u:/(?:^| )(?:wifi|вайфай|интернет[а-я]*|сеть|сети)(?: |$)/u;
 const cellular=lang==="en"?/\b(?:mobile data|cellular data|mobile internet|no sim|no cell signal)\b/u:/(?:мобильн[а-я]* (?:интернет|данн[а-я]*)|не видит sim|нет связи с оператором)/u;
 const bluetooth=lang==="en"?/\b(?:bluetooth|wireless headphones)\b/u:/(?:bluetooth|блюту[зс][а-я]*)/u;
 const words=lang==="en"?/\b(?:troubleshoot|diagnose|connected but|no internet|keeps disconnecting|who is at fault|where it fails)\b/u:/(?:где сбой|помощник по связи|нет интернет[а-я]*|без интернет[а-я]*|сбой связи|пропадает связь|не держит связь|как найти причину)/u;
 const excludes=lang==="en"?/\b(?:speed|benchmark|latency|error code|checksum)\b/u:/(?:^| )(?:скорост[а-я]*|пинг|хеш[а-я]*|контрольн[а-я]*)(?: |$)/u;
 if(excludes.test(text))return null;
 const en=lang==="en";
 const android=en?/(?:^| )(?:android|phones?)(?: |$)/u:/(?:^| )(?:андроид[а-я]*|android|телефон[а-я]*)(?: |$)/u;
 const windows=en?/(?:^| )(?:windows|laptops?)(?: |$)/u:/(?:^| )(?:windows|винд[а-я]*|ноутбук[а-я]*)(?: |$)/u;
 const connected=en?/\b(?:connected|no internet)\b/u:/(?:подключ[а-я]*|без интернет[а-я]*|нет интернет[а-я]*)/u;
 const badCall=en?/\b(?:calls?|teams|meet|zoom)\b/u:/(?:^| )(?:звон[а-я]*|созвон[а-я]*|teams|meet|zoom)(?: |$)/u;
 const muffled=en?/\b(?:muffled|bad|tinny|worse|quality)\b/u:/(?:^| )(?:глух[а-я]*|плох[а-я]*|хуже|качество)(?: |$)/u;
 const watch=en?/\b(?:wear os|smartwatch|watch)\b/u:/(?:^| )(?:wear os|часы|часов|часах|смарт часы)(?: |$)/u;
 const lost=en?/\b(?:disconnect\w*|drops?)\b/u:/(?:отвал[а-я]*|теря[а-я]* связь|отключа[а-я]*|пропадает связь)/u;
 let specific="";
 if(bluetooth.test(text)&&badCall.test(text)&&muffled.test(text))specific="bt-call";
 else if(watch.test(text)&&lost.test(text))specific="bt-watch-drops";
 else if(wifi.test(text)&&connected.test(text)&&(android.test(text)||windows.test(text)))specific=windows.test(text)?"wifi-windows":"wifi-android";
 else if(cellular.test(text)&&(en?/\b(?:bars?|signal|shows lte|shows 4g)\b/u:/(?:есть сигнал|ловит сеть|полос[а-я]* связи)/u).test(text))specific="mobile-data-off";
 const route=specific||(cellular.test(text)?"mobile":bluetooth.test(text)&&words.test(text)?"bluetooth":
   wifi.test(text)&&(words.test(text)||native)?"wifi":"");
 if(!route)return null;
 return lang==="en"?
   {url:"connection-help.html#"+route,title:specific?"First check for this symptom":"Connection troubleshooter",desc:"Get a safe plan without a live network test."}:
   {url:"connection-help.html#"+route,title:specific?"Первый шаг для этого симптома":"Помощник по связи",desc:"Подбери безопасные проверки без сетевого теста."};
}
function rankToolSearch(query,language,native){
 const normalized=normalize(query);
 const words=normalized.split(" ").filter(Boolean);
 if(!words.length)return [];
 const lang=language==="en"?"en":"ru";
 const context=contextualGuideWeights(normalize(query),language);
 const timeoutIssue=["guide-74.html","guide-75.html","guide-76.html"].some(id=>context.has(id));
 const inputTerms=toolDefs.find(tool=>tool.kind==="input")[lang].terms;
 const standard=toolDefs.filter(tool=>{
  if(native&&tool.native===false)return false;
  const {terms,skip,require,condition}=tool[lang];
  if(require&&!words.some(word=>require.test(word)))return false;
  if(condition&&!words.some(word=>condition.test(word)))return false;
  if(tool.kind==="display"&&(timeoutIssue||words.some(word=>inputTerms.test(word))))return false;
  return words.some(word=>terms.test(word))&&!words.some(word=>skip?.test(word));
 }).map(tool=>({url:tool.url,title:tool[lang].title,desc:tool[lang].desc}));
 const connection=connectionGuideMatch(normalized,lang,native);
 if(connection)standard.unshift(connection);
 const windows=words.some(word=>/^(?:windows|винд[а-я]*)$/u.test(word));
 const update=words.some(word=>/^(?:обновлен[а-я]*|update|updates|upgrade)$/u.test(word));
 const error=words.some(word=>/^(?:код[а-я]*|ошибк[а-я]*|code|error|failed)$/u.test(word));
 const otherPlatform=words.some(word=>/^(?:android|андроид[а-я]*|ios|iphone|айфон[а-я]*|linux|macos|play|steam|xbox|ps5)$/u.test(word));
 const unrelated=words.some(word=>/^(?:sha|sha256|sha512|hash|checksum|хеш[а-я]*|сумма|address|адрес|color|цвет)$/u.test(word));
 const known=new Set(["80070070","80070005","80070002","80070422","8024402c","c1900101"]);
 const text=String(query||"").slice(0,180).normalize("NFKC").replace(/0х(?=[0-9a-f])/giu,"0x").trim();
 const tokens=[...text.matchAll(/(?:^|[^\p{L}\p{N}])(?:0x)?([0-9a-f]{8})(?![\p{L}\p{N}])/giu)].map(m=>m[1].toLowerCase());
 const exact=/^(?:0x)?[0-9a-f]{8}$/i.test(text);
 const upgradePair=/^(?:0x)?[0-9a-f]{8}\s*[-–—]\s*0x[0-9a-f]{4,8}$/i.test(text);
 const canUseCodes=!unrelated&&!otherPlatform&&(exact||upgradePair||windows||update||error);
 if(canUseCodes){
  const recognized=[...new Set(tokens.filter(code=>known.has(code)))].slice(0,2);
  if(recognized.length)return [...recognized.map(code=>{
   const label="0x"+code.toUpperCase();
   return lang==="en"?
    {url:"windows-errors.html#code-"+code,title:"Windows Update: "+label,desc:"Open this code and see what to check first."}:
    {url:"windows-errors.html#code-"+code,title:"Обновление Windows: "+label,desc:"Открой этот код и узнай, что проверить сначала."};
  }),...standard];
 }
 if(unrelated||otherPlatform||!windows||!update||(!error&&tokens.length===0))return standard;
 const url="windows-errors.html";
 const lookup=lang==="en"?
   {url,title:"Windows Update error codes",desc:"Find common codes and what to check first."}:
   {url,title:"Коды ошибок обновления Windows",desc:"Узнай, что означает код и что проверить прежде всего."};
 return [lookup,...standard];
}
window.createToolSearch=function(language){
 const panel=document.getElementById("toolSearchResults");
 const list=document.getElementById("toolSearchList");
 if(!panel||!list)return ()=>[];
 const native=!!document.querySelector('meta[name="techpomoshnik-native-app"]');
 return query=>{
  const tools=rankToolSearch(query,language,native);
  panel.hidden=!tools.length;
  list.replaceChildren();
  for(const tool of tools){
   const li=document.createElement("li"),link=document.createElement("a");
   const name=document.createElement("strong"),description=document.createElement("span");
   link.href=tool.url;
   name.textContent=tool.title;
   description.textContent=tool.desc;
   link.append(name,description);
   li.append(link);list.append(li);
  }
  return tools;
 };
};
window.createGuidePager=function(grid,buildCard,language){
 const panel=document.querySelector("[data-guide-pager]");
 if(!panel)return items=>grid.replaceChildren(...items.map(buildCard));
 const button=panel.querySelector("button"),status=panel.querySelector("[role=status]");
 const en=language==="en",batch=12;
 let entries=[],shown=0,identity;
 function append(until){
  const first=shown;
  const fragment=document.createDocumentFragment();
  for(const entry of entries.slice(shown,until))fragment.append(buildCard(entry));
  grid.append(fragment);
  shown=until;
  const remaining=entries.length-shown;
  panel.hidden=entries.length<=batch;
  button.hidden=remaining===0;
  if(!panel.hidden){
   status.textContent=en?`Showing ${shown} of ${entries.length} guides`:`Показано ${shown} из ${entries.length}`;
   button.textContent=en?`Show ${Math.min(batch,remaining)} more`:`Показать ещё ${Math.min(batch,remaining)}`;
  }
  return grid.children[first]?.querySelector("a");
 }
 button.addEventListener("click",()=>{
  const first=append(Math.min(shown+batch,entries.length));
  // Keep the expanded list when returning through browser history.
  window.history.replaceState({...window.history.state,guideBatch:shown},"");
  first?.focus();
 });
 return (items,key)=>{
  const remembered=window.history.state?.guideBatch;
  let limit=shown;
  if(identity!==key){
   limit=identity===undefined&&Number.isInteger(remembered)&&remembered>=batch?remembered:batch;
   if(identity!==undefined&&remembered!==undefined){
    const state={...window.history.state};
    delete state.guideBatch;
    window.history.replaceState(state,"");
   }
   identity=key;
  }
  entries=items;
  shown=0;
  grid.replaceChildren();
  append(Math.min(Math.max(batch,limit),entries.length));
 };
};
window.createGuideQueryControls=function(input){
 const bar=document.getElementById("guideQueryControls");
 if(!bar)return ()=>{};
 const query=bar.querySelector("bdi");
 bar.querySelector("[data-edit-query]").addEventListener("click",()=>{
  input.focus();
  input.select();
 });
 bar.querySelector("[data-clear-query]").addEventListener("click",()=>{
  input.value="";
  input.focus();
  input.dispatchEvent(new Event("input",{bubbles:true}));
 });
 return (value,hasResults)=>{
  query.textContent=value;
  bar.hidden=!value||!hasResults;
 };
};
window.scrollGuideResults=function(){
 const target=document.getElementById("topics");
 if(!target)return;
 target.focus({preventScroll:true});
 const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
 target.scrollIntoView({behavior:reduce?"instant":"smooth",block:"start"});
};
window.guideSearchRecovery=function(items,query,category,language,native=false){
 const all=language==="en"?"All":"Все";
 if(category!==all&&window.rankGuideSearch(items,query,all,language).length)return {kind:"all",query};
 const alternative=alternateLayout(query);
 if(!alternative||alternative===query)return null;
 if(window.rankGuideSearch(items,alternative,category,language).length)return {kind:"layout",query:alternative};
 if(category!==all&&window.rankGuideSearch(items,alternative,all,language).length)return {kind:"layout-all",query:alternative};
 if(rankToolSearch(alternative,language,native).length)return {kind:"layout",query:alternative};
 return null;
};
// Examples are deliberately short, local, and tied to the selected topic.
const guideSearchExamples={
 ru:{Android:["телефон не заряжается","не приходит уведомление","мало места"],
     Windows:["нет звука","ноутбук не видит Wi-Fi","мало места на компьютере"],
     "Умные часы":["часы не пишут GPS","часы теряют связь","часы показывают неправильное время"],
     "Безопасность":["утечка пароля","подозрительное приложение","резервная копия"],
     all:["не работает Wi-Fi","нет звука","телефон быстро разряжается"]},
 en:{Android:["phone will not charge","no notifications","low storage"],
     Windows:["no sound on Windows","laptop has no Wi-Fi","low disk space"],
     "Smartwatches":["watch no GPS route","watch keeps disconnecting","watch wrong time"],
     "Safety":["password leak","suspicious app","backup"],
     all:["Wi-Fi will not connect","no sound on Windows","battery drains fast"]}
};
window.createGuideSearchAssist=function({input,items,language,apply}){
 const panel=document.getElementById("guideSearchAssist");
 const status=document.getElementById("guideAssistStatus");
 const list=document.getElementById("guideAssistList");
 const action=document.getElementById("guideAssistAction");
 if(!panel||!status||!list||!action)return ()=>{};
 const en=language==="en";
 const native=!!document.querySelector('meta[name="techpomoshnik-native-app"]');
 let selected=null;
 const announce=message=>{if(status.textContent!==message)status.textContent=message;};
 input.removeAttribute("list"); // Named links replace the overlapping native popup.
 action.addEventListener("click",()=>{
  if(!selected)return;
  const {kind,query}=selected;
  input.focus({preventScroll:true});
  apply(query,kind!=="layout");
 });
 // Real links and buttons retain their normal Tab/Enter behavior. Arrow keys
 // offer a shortcut without changing the textbox into an ARIA combobox.
 const choices=()=>Array.from(list.querySelectorAll("a,button")).concat(action.hidden?[]:[action]);
 const modified=event=>event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey;
 input.addEventListener("keydown",event=>{
  if(modified(event)||panel.hidden)return;
  if(event.key==="Escape"){panel.hidden=true;event.preventDefault();return;}
  if(event.key!=="ArrowDown"&&event.key!=="ArrowUp")return;
  const options=choices();
  if(!options.length)return;
  event.preventDefault();
  options[event.key==="ArrowDown"?0:options.length-1].focus();
 });
 panel.addEventListener("keydown",event=>{
  if(modified(event))return;
  if(event.key==="Escape"){
   event.preventDefault();
   panel.hidden=true;
   input.focus();
   return;
  }
  if(event.key!=="ArrowDown"&&event.key!=="ArrowUp")return;
  const options=choices(),index=options.indexOf(event.target);
  if(index<0)return;
  const next=options[index+(event.key==="ArrowDown"?1:-1)];
  event.preventDefault();
  (next||input).focus();
 });
 function addRow(control){
  const row=document.createElement("li");
  row.append(control);list.append(row);
 }
 return (query,category,matches,tools=[])=>{
  selected=null;
  list.replaceChildren();
  list.hidden=true;
  action.hidden=true;
  if(query.length<2){panel.hidden=true;announce("");return;}
  panel.hidden=false;
  if(tools.length||matches.length){
   announce(en?"Quick results":"Быстрые результаты");
   const lead=matches[0], context=lead&&contextualGuideWeights(normalize(query),language).has(lead.url);
   const asksForTest=/(?:^| )(?:тест[а-я]*|провер[а-я]*|tests?|check)(?: |$)/u.test(normalize(query));
   const quick=context&&!asksForTest
    ? [lead,...tools.slice(0,2),...matches.slice(1)]
    : [...tools.slice(0,2),...matches];
   for(const guide of quick.slice(0,3)){
    const link=document.createElement("a");
    link.href=guide.url;
    link.textContent=guide.title;
    if(tools.includes(guide))link.classList.add("guide-assist-tool");
    addRow(link);
   }
   list.hidden=false;
   return;
  }
  selected=window.guideSearchRecovery(items,query,category,language,native);
  if(!selected){
   const examples=guideSearchExamples[en?"en":"ru"];
   const all=en?"All":"Все";
   const known=Object.prototype.hasOwnProperty.call(examples,category);
   const candidate=(known?examples[category]:examples.all).filter(example=>
    window.rankGuideSearch(items,example,known?category:all,language).length>0
   );
   announce(en?"No matching guides. Try a short symptom or a search below."
    :"Не нашли подходящую инструкцию. Попробуй коротко описать симптом или выбери пример.");
   for(const example of candidate){
    const button=document.createElement("button");
    button.type="button";
    button.textContent=example;
    button.addEventListener("click",()=>{
     input.focus({preventScroll:true});
     apply(example,!known&&category!==all);
    });
    addRow(button);
   }
   list.hidden=!candidate.length;
   return;
  }
  const all=selected.kind==="all",reset=selected.kind==="layout-all";
  announce(all?(en?"There are matches in other topics.":"В других темах есть совпадения.")
    :(en?"That might be the wrong keyboard layout.":"Похоже, включена другая раскладка."));
  action.textContent=all?(en?"Search all topics":"Искать во всех темах")
    :(en?`Search for “${selected.query}”${reset?" in all topics":""}`:`Искать «${selected.query}»${reset?" во всех темах":""}`);
  action.hidden=false;
 };
};
})();
