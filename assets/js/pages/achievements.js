import { initTheme } from '../core/theme.js';
import { loadJSON } from '../core/content.js';
import { loadTaskCatalog, getDailyHistory } from '../core/daily.js';
import { loadState } from '../core/storage.js';
import { loadPersonal, updatePersonal } from '../core/personal.js';
import { rewards, evaluateAchievements } from '../core/gamification.js';
import { el, select, field, safe, notify } from '../core/dom.js';
initTheme();
const root=document.getElementById('page-content');
safe(async()=>{
    const [tasks,config]=await Promise.all([loadTaskCatalog(),loadJSON('achievements.json')]);
    const filter=select([['','Все'],['earned','Полученные'],['locked','Заблокированные'],['practice','Практика'],['consistency','Регулярность']]);
    const summary=el('p','card'),list=el('div','topics-grid');root.replaceChildren(summary,field('Фильтр',filter),list);
    function render() {
        let personal=loadPersonal();
        const result=rewards(tasks,loadState().tasks,{days:Object.fromEntries(getDailyHistory().map(d=>[d.date,d]))},personal);
        const awards=evaluateAchievements(config.achievements,result.metrics,personal.achievements).filter(a=>a.eligible&&!a.earnedAt);
        if(awards.length) { personal=updatePersonal(p=>{for(const a of awards)p.achievements[a.id]=new Date().toISOString();});notify(`Новые достижения: ${awards.map(a=>a.title).join(', ')}`); }
        summary.textContent=`Уровень ${result.level} · ${result.xp} XP · До следующего: ${result.next} XP · Рекорд серии: ${result.metrics.streak} · Освоенных технологий (Advanced+): ${result.metrics.technologies}`;
        const items=evaluateAchievements(config.achievements,result.metrics,personal.achievements).filter(a=>!filter.value||(filter.value==='earned'?a.earnedAt:filter.value==='locked'?!a.earnedAt:a.category===filter.value));
        list.replaceChildren(...items.map(a=>{const card=el('article','card');card.append(el('h2','',`${a.icon} ${a.title}`),el('p','',a.description),el('p','muted',`${Math.min(a.current,a.condition.target)} / ${a.condition.target} · ${a.earnedAt||'Пока заблокировано'}`));return card;}));
    }
    render();window.addEventListener('progresschange',safe(render));filter.addEventListener('change',safe(render));window.addEventListener('storage',safe(render));
})();
