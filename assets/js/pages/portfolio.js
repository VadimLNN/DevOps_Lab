import { initTheme } from '../core/theme.js';
import { loadJSON } from '../core/content.js';
import { validateSchema } from '../core/portfolio.js';
import { calendarView } from '../core/calendar-view.js';
import { el, safe } from '../core/dom.js';
initTheme();
const root=document.getElementById('page-content');
const intro=el('section','card stack');
intro.append(el('h2','','VadimLNN · DevOps Lab'),el('p','','Практическое изучение DevOps и Linux. Самостоятельные инженерные работы и открытый учебный проект. Показатели основаны на самоотчёте владельца.'));
const github=el('a','','GitHub · исходный код');github.href='https://github.com/VadimLNN/DevOps_Lab';
const personal=el('a','button','Начать своё обучение в этом браузере');personal.href='../index.html?mode=personal';intro.append(github,personal);root.replaceChildren(intro);
safe(async()=>{
    const response=await fetch(new URL('../../../progress/public.json',import.meta.url));
    if(response.status===404){root.append(el('p','card','Публичный снимок ещё не опубликован. Локальные данные посетителя здесь не отображаются.'));return;}
    if(!response.ok)throw new Error(`Не удалось загрузить снимок: ${response.status}`);
    const [schema,config]=await Promise.all([loadJSON('public-schema.json'),loadJSON('achievements.json')]);
    const data=validateSchema(await response.json(),schema);
    root.append(el('p','card',`Обновлено: ${data.publishedAt} · Выполнено ${data.stats.completed}/${data.stats.total} (${data.stats.percentage}%) · Активных дней: ${data.stats.activeDays} · Серия: ${data.stats.currentStreak} · Рекорд: ${data.stats.longestStreak} · ${data.stats.xp} XP`));
    root.append(calendarView(new Map(data.activity.map(d=>[d.date,d.count])),new Date(`${data.asOfDate}T12:00:00`)),el('h2','','Освоенные технологии'));
    const mastered=data.technologies.filter(t=>['Advanced','Expert','Master'].includes(t.level));
    root.append(el('p','',mastered.length?mastered.map(t=>t.id).join(', '):'Пока нет технологий уровня Advanced и выше.'));
    root.append(el('h2','','Прогресс по технологиям'));
    for(const t of data.technologies)root.append(el('p','card',`${t.id}: ${t.completed}/${t.total} · ${t.percentage}% контента · ${t.level} · закрепление ${t.mastery.toFixed(1)}/4`));
    root.append(el('h2','','Достижения'));
    for(const a of data.achievements)root.append(el('p','',`${config.achievements.find(c=>c.id===a.id)?.title||a.id} · ${a.earnedAt}`));
    if(!data.achievements.length)root.append(el('p','','Пока нет опубликованных достижений.'));
    for(const [label,entries] of [['Решения и инфраструктурные проекты',data.solutions],['Выполненные лабораторные',data.labs]]) {
        root.append(el('h2','',label));for(const entry of entries){const link=el('a','',entry.taskId);link.href=`https://github.com/VadimLNN/DevOps_Lab/blob/master/${entry.path}`;root.append(link);}if(!entries.length)root.append(el('p','','Работы ещё не опубликованы.'));
    }
})();
