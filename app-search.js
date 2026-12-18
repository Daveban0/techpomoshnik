(() => {
  "use strict";
  const aliases = {
    "files by google": ["освободить место", "найти дубликаты", "очистить память", "file manager", "free up space", "storage cleanup"],
    vlc: ["открыть видео", "воспроизвести mkv", "слушать flac", "медиаплеер", "play video", "play mkv", "media player"],
    localsend: ["передать фото без интернета", "передать файлы по wifi", "отправить файл на компьютер", "local file transfer", "send photos without internet", "transfer files on wifi"],
    "kde connect": ["уведомления телефона на компьютере", "управлять компьютером с телефона", "передать файлы между телефоном и пк", "phone notifications on computer", "control computer from phone", "send files to pc"],
    bitwarden: ["хранить пароли", "менеджер паролей", "генератор паролей", "password manager", "store passwords", "password vault"],
    "google keep": ["список покупок", "быстрые заметки", "напоминание", "shopping list", "quick notes", "reminders"],
    "microsoft powertoys": ["раскладка окон", "расположить окна", "fancyzones", "organize windows", "window layouts", "rename files"],
    "7 zip": ["распаковать zip архив", "открыть rar", "распаковать 7z", "сжать файлы в архив", "extract zip archive", "open rar", "unzip", "compress files"],
    sharex: ["сделать скрин выбранной области", "снять часть экрана", "записать экран windows", "capture part of a screen", "record a window", "screenshot selected area"],
    "mozilla firefox": ["веб браузер", "открывать сайты", "браузер с приватностью", "web browser", "private browsing"],
    "google maps": ["найти дорогу", "навигатор", "карта города", "find directions", "map navigation"],
    "google home": ["управлять лампочкой", "умная колонка", "подключить умный дом", "control smart lights", "smart home"],
    todoist: ["список дел", "планировать задачи", "напоминания о задачах", "to do list", "task planner", "task reminders"],
    simplewear: ["управлять телефоном с часов", "управление android с wear os", "control phone from watch"],
    "google fit": ["счётчик активности на часах", "тренировки на wear os", "считать шаги", "wear os fitness", "activity tracker", "count my steps"],
    "google keep for wear os": ["заметки на часах", "список покупок на часах", "watch notes", "shopping list on watch"],
    signal: ["мессенджер с шифрованием", "личные сообщения", "encrypted messaging", "private messenger"],
    "google authenticator": ["двухфакторные коды входа", "коды для двухфакторной проверки", "2fa коды", "одноразовый код входа", "two factor login codes", "2fa codes", "one time login code"],
    "proton drive": ["облачная копия файлов", "фотографии в облаке", "cloud backup for files", "cloud storage"],
    rufus: ["сделать загрузочную флешку", "записать iso на флешку", "bootable usb", "write iso to usb"]
  };
  const ignored = new Set("как чем зачем нужно хочу можно мне на для по в к из с и а где найти сделать хочу help how to my for the in on at or can i want an a app tool for by with please".split(" "));
  const normalize = value => String(value || "").toLowerCase().replace(/ё/g,"е")
    .replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
  const appId = name => normalize(name).replace("для wear os","for wear os");
  function score(app, query) {
    const name=normalize(app.name);
    const names=aliases[appId(app.name)]||[];
    const normalizedAliases=names.map(normalize);
    const body=normalize([app.cat, app.desc, app.platform].join(" "));
    if(name===query)return 300;
    if(name.includes(query))return 225;
    if(normalizedAliases.includes(query))return 210;
    if(body.includes(query)||normalizedAliases.some(text=>text.includes(query)))return 165;
    const tokens=[...new Set(query.split(" ").filter(t=>t.length>=2&&!ignored.has(t)))];
    if(!tokens.length)return 0;
    const shared=[name,body,...normalizedAliases].join(" ");
    let hits=0, weight=0;
    for(const t of tokens){
      const inName=name.includes(t), inAlias=normalizedAliases.some(text=>text.includes(t));
      const inText=shared.includes(t);
      if(inText){hits++;weight+=inName?9:inAlias?6:3;}
    }
    if(hits < Math.ceil(tokens.length*.66))return 0;
    return hits*10+weight;
  }
  window.TechPomoshnikAppsSearch = {
    rank(items, value, order, language) {
      const query=normalize(value);
      const alphabet=(a,b)=>a.name.localeCompare(b.name,language,{sensitivity:"base"});
      const hits=items.map(app=>({app,rank:query?score(app,query):1})).filter(result=>result.rank>0);
      hits.sort((a,b)=>order==="az"?alphabet(a.app,b.app):order==="za"?alphabet(b.app,a.app):
        b.rank-a.rank||alphabet(a.app,b.app));
      return hits.map(x=>x.app);
    }
  };
})();
