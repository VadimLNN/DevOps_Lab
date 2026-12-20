import { initTheme } from '../core/theme.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadState } from '../core/storage.js';
import { loadPersonal } from '../core/personal.js';
import { LEVELS, reviewQueue, reviewForecast } from '../core/repetition.js';
import { el, field, select, taskLink, safe } from '../core/dom.js';
initTheme();
const root = document.getElementById('page-content');
const topic = select([['','Все технологии']]);
const level = select([['','Все уровни'], ...LEVELS.map((name,i) => [String(i),name])]);
const status = select([['','Все сроки'], ['due','Сегодня и просрочено'], ['overdue','Просрочено'], ['today','Сегодня'], ['future','Будущие']]);
const summary = el('div', 'stat-row'), forecast = el('div', 'card'), distribution = el('p'), list = el('div','stack');
const filters = el('div','controls'); filters.append(field('Технология',topic),field('Освоение',level),field('Срок',status));
root.replaceChildren(summary, distribution, forecast, filters, list);
let tasks = [];
function render() {
    const queue = reviewQueue(tasks, loadState().tasks);
    summary.replaceChildren(...[['Просрочено',queue.filter(t => t.review.status === 'overdue').length],['Сегодня',queue.filter(t => t.review.status === 'today').length],['Запланировано',queue.length],['Освоено',queue.filter(t => t.review.level === 4).length]].map(([label,count]) => el('div','card',`${label}: ${count}`)));
    distribution.textContent = LEVELS.map((name,i) => `${name}: ${queue.filter(t => t.review.level === i).length}`).join(' · ');
    forecast.textContent = 'Прогноз на 7 дней: ' + reviewForecast(queue).map(day => `${day.date}: ${day.count}`).join(' · ');
    const filtered = queue.filter(t => (!topic.value || t.topicId === topic.value) && (level.value === '' || t.review.level === Number(level.value)) && (!status.value || (status.value === 'due' ? ['overdue','today'].includes(t.review.status) : t.review.status === status.value)));
    list.replaceChildren(...filtered.map(task => {
        const card = el('article', `card review-${task.review.status}`);
        card.append(taskLink(task), el('p','muted',`${LEVELS[task.review.level]} · ${task.review.due} · просрочка ${task.review.overdueDays} дн.`)); return card;
    }));
    if (!filtered.length) list.append(el('p','card','Повторений по выбранным условиям нет.'));
}
const refresh = safe(render);
for (const node of [topic,level,status]) node.addEventListener('change',refresh);
safe(async () => {
    tasks = await loadTaskCatalog();
    for (const [id,name] of new Map(tasks.map(t => [t.topicId,t.topicTitle]))) { const option = el('option','',name); option.value = id; topic.append(option); }
    if (!loadPersonal().settings.reviewFuture) status.value = 'due';
    render(); window.addEventListener('storage',refresh); window.addEventListener('focus',refresh); setInterval(refresh,60000);
})();
