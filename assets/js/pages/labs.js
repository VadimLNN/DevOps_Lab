import { initTheme } from '../core/theme.js';
import { loadJSON } from '../core/content.js';
import { el, safe } from '../core/dom.js';
initTheme();
safe(async()=>{
    const data=await loadJSON('labs.json'),root=document.getElementById('page-content');root.replaceChildren(el('p','muted','Окружения запускаются вручную. Инструкции содержат требования, проверки и очистку только собственных ресурсов.'));
    if(!data.labs.length)root.append(el('p','card','Лабораторные пока не добавлены. Каталог заполняется владельцем через content/labs.json.'));
    for(const lab of data.labs){const card=el('article','card stack'),readme=el('a','button','Инструкция и файлы на GitHub'),local=el('a','','Локальный README');readme.href=`https://github.com/VadimLNN/DevOps_Lab/tree/master/${lab.path}`;local.href=`../${lab.path}/README.md`;card.append(el('h2','',lab.title),el('p','',lab.description),readme,local);root.append(card);}
})();
