import { initTheme } from '../core/theme.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadState } from '../core/storage.js';
import { loadPersonal } from '../core/personal.js';
import { LEVELS, repetition } from '../core/repetition.js';
import { el, field, select, taskLink, button, safe } from '../core/dom.js';
initTheme();
const mode=location.pathname.split('/').at(-1).split('.')[0];
const root=document.getElementById('page-content');
safe(async () => {
    const tasks=await loadTaskCatalog(), filters=el('div','controls'), list=el('div','stack'), count=el('p');
    const query=el('input','field'); query.type='search';
    const topics=select([['','Все'],...new Map(tasks.map(t=>[t.topicId,t.topicTitle]))]);
    const tags=select([['','Все'],...[...new Set(tasks.flatMap(t=>t.tags))].sort().map(v=>[v,v])]);
    const difficulty=select([['','Все'],...['beginner','intermediate','advanced','expert','master'].map(v=>[v,v])]);
    const type=select([['','Все'],...['practice','troubleshooting','interview','command','project'].map(v=>[v,v])]);
    const status=select([['','Все'],['not_started','Не начато'],['in_progress','В процессе'],['completed','Выполнено']]);
    const level=select([['','Все'],['unseen','Нет попыток'],...LEVELS.map((v,i)=>[String(i),v])]);
    const due=select([['','Все'],['due','Нужно повторить'],['future','Будущие']]);
    const favorite=el('input'); favorite.type='checkbox'; favorite.checked=mode==='bookmarks';
    const controls=[['Поиск, включая заметки',query],['Технология',topics],['Тег',tags],['Сложность',difficulty],['Тип',type],['Статус',status],['Освоение',level],['Повторение',due],['Избранное',favorite]];
    let limit=30;
    function render() {
        const progress=loadState().tasks, personal=loadPersonal();
        const filtered=tasks.filter(t=> {
            const review=repetition(progress[t.id]?.attempts);
            return [t.title,t.description,t.id,...t.tags,personal.notes[t.id]||''].join(' ').toLowerCase().includes(query.value.toLowerCase())
                && (!topics.value || t.topicId===topics.value) && (!tags.value || t.tags.includes(tags.value))
                && (!difficulty.value || t.difficulty===difficulty.value) && (!type.value || t.type===type.value)
                && (!status.value || (progress[t.id]?.status || 'not_started')===status.value)
                && (!favorite.checked || personal.bookmarks.includes(t.id))
                && (!level.value || (level.value==='unseen' ? review.level===null : review.level===Number(level.value)))
                && (!due.value || (due.value==='due' ? ['overdue','today'].includes(review.status) : review.status==='future'))
                && (mode!=='notes' || personal.notes[t.id]) && (mode!=='troubleshooting' || t.type==='troubleshooting');
        });
        count.textContent=`Найдено: ${filtered.length}`;
        list.replaceChildren(...filtered.slice(0,limit).map(t=> {
            const card=el('article','card'); card.append(taskLink(t),el('p','muted',`${t.topicTitle} · ${t.difficulty} · ${t.type} · ${t.tags.join(', ')}`));
            if(mode==='notes') card.append(el('p','',personal.notes[t.id])); return card;
        }));
        if(!filtered.length) list.append(el('p','card','Ничего не найдено. Измените фильтры или выполните первое задание.'));
        if(filtered.length>limit) list.append(button('Показать ещё',()=>{limit+=30;render();}));
    }
    for(const [label,node] of controls) { filters.append(field(label,node)); node.addEventListener('input',safe(()=>{limit=30;render();})); }
    filters.append(button('Сбросить фильтры',()=> { for(const [,node] of controls) { node.value=''; if(node.type==='checkbox') node.checked=mode==='bookmarks'; } limit=30; render(); }));
    root.replaceChildren(filters,count,list); render(); window.addEventListener('storage',safe(render));
})();
