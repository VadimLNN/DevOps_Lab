import { loadJSON } from './content.js';
import { loadTaskCatalog, getDailyHistory } from './daily.js';
import { loadState } from './storage.js';
import { loadPersonal, updatePersonal } from './personal.js';
import { rewards, evaluateAchievements } from './gamification.js';
import { notify, safe } from './dom.js';

export async function collectAchievements() {
    const [tasks,config]=await Promise.all([loadTaskCatalog(),loadJSON('achievements.json')]);
    const personal=loadPersonal();
    const result=rewards(tasks,loadState().tasks,{days:Object.fromEntries(getDailyHistory().map(d=>[d.date,d]))},personal);
    const awards=evaluateAchievements(config.achievements,result.metrics,personal.achievements).filter(a=>a.eligible&&!a.earnedAt);
    if(awards.length) {
        updatePersonal(p=>{for(const award of awards)p.achievements[award.id]??=new Date().toISOString();});
        notify(`Получено: ${awards.map(a=>a.title).join(', ')}`);
    }
    return result;
}
export function initAchievementEvents() {
    let timeout;
    const refresh=()=>{clearTimeout(timeout);timeout=setTimeout(safe(collectAchievements),200);};
    for(const event of ['progresschange','trainingchange','focus'])window.addEventListener(event,refresh);
    refresh();
}
