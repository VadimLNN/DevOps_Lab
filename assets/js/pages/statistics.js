import { initTheme } from '../core/theme.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadManifest } from '../core/content.js';
import { loadState } from '../core/storage.js';
import { getDashboardStatistics } from '../core/statistics.js';
import { competence } from '../core/roadmap.js';
import { calendarView } from '../core/calendar-view.js';
import { el, taskLink, safe } from '../core/dom.js';
initTheme();
const root=document.getElementById('page-content');
safe(async()=>{
    const [tasks,manifest]=await Promise.all([loadTaskCatalog(),loadManifest()]);
    const collections=manifest.topics.map(topic=>({topic,tasks:tasks.filter(t=>t.topicId===topic.id)}));
    function render() {
        const progress=loadState().tasks,stats=getDashboardStatistics(collections,progress),metrics=el('div','topics-grid');
        for(const [label,value] of [['Выполнено',`${stats.completed}/${stats.total}`],['Прогресс',`${stats.percentage}%`],['Попыток',stats.attempts],['За 7 дней',stats.week],['За 30 дней',stats.month],['За 365 дней',stats.year],['Активных дней',stats.activeDays],['Текущая серия',stats.currentStreak],['Рекорд серии',stats.longestStreak],['Средняя самооценка',stats.averageRating?.toFixed(1)||'—'],['Самостоятельность',stats.independentPercentage===null?'—':`${stats.independentPercentage}%`]])metrics.append(el('div','card',`${label}: ${value}`));
        const levels=el('section','card stack');levels.append(el('h2','','Сложности'));
        for(const item of stats.difficulties)levels.append(el('p','',`${item.difficulty}: ${item.completed}/${item.total} (${item.percentage}%)`));
        const technologies=el('section','stack');technologies.append(el('h2','','Технологии'));
        for(const {topic,tasks:collection} of collections){const item=competence(collection,progress);technologies.append(el('p','card',`${topic.title}: ${item.completed}/${item.total} · ${item.level} · закрепление ${item.mastery.toFixed(1)}/4`));}
        const recent=el('section','card stack');recent.append(el('h2','','Последние попытки'));
        for(const attempt of stats.recent){const row=el('div');row.append(attempt.task?taskLink(attempt.task):el('span','',attempt.taskId),el('p','muted',`${new Date(attempt.completedAt).toLocaleString('ru-RU')} · ${attempt.rating}/5`));recent.append(row);}
        if(!stats.recent.length)recent.append(el('p','','История пока пуста.'));
        root.replaceChildren(metrics,el('h2','','Календарь активности'),calendarView(stats.activity),levels,technologies,recent);
    }
    render();window.addEventListener('storage',safe(render));window.addEventListener('focus',safe(render));setInterval(safe(render),60000);
})();
