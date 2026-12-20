import { roadmapConnections } from '../core/roadmap-view.js';
import { initTheme } from '../core/theme.js';
import { loadJSON, loadManifest } from '../core/content.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadState } from '../core/storage.js';
import { competence, weakTopics, recommendations } from '../core/roadmap.js';
import { el, button, taskLink, safe } from '../core/dom.js';
initTheme();
const root = document.getElementById('page-content');
let selected = new URLSearchParams(location.search).get('topic') || 'linux';
safe(async () => {
    const [roadmap,manifest,tasks] = await Promise.all([loadJSON('roadmap.json'),loadManifest(),loadTaskCatalog()]);
    if(!roadmap.nodes.some(n=>n.id===selected))selected=roadmap.nodes[0].id;
    const titles = Object.fromEntries(manifest.topics.map(t => [t.id,t.title]));
    function render() {
        const progress = loadState().tasks, next = recommendations(roadmap.nodes,tasks,progress);
        const grid = el('div','topics-grid');
        const chosen = roadmap.nodes.find(n => n.id===selected);
        for (const node of roadmap.nodes) {
            const stats = competence(tasks.filter(t => t.topicId===node.id),progress);
            const card = button('',() => { selected=node.id; render(); }); card.className='card stack';
            card.setAttribute('aria-pressed',String(node.id===selected));
            if (node.id===selected) card.style.borderColor='var(--accent)';
            else if (chosen.requires.includes(node.id)) card.style.borderColor='var(--warning)';
            else if (next.some(n => n.id===node.id)) card.style.borderColor='var(--success)';
            card.append(el('span','muted',node.group),el('strong','',titles[node.id]),el('span','',`${stats.level} · ${stats.completed}/${stats.total} · ${stats.percentage}%`),el('span','muted',node.requires.length ? `Зависит от: ${node.requires.map(id => titles[id]).join(', ')}` : 'Начальная точка'));
            grid.append(card);
        }
        const stats = competence(tasks.filter(t => t.topicId===selected),progress), detail=el('section','card stack');
        detail.append(el('h2','',titles[selected]),el('p','',`Самостоятельно: ${stats.independentPercentage}% · Самооценка: ${stats.averageRating.toFixed(1)}/5 · Закрепление: ${stats.mastery.toFixed(1)}/4 · Просрочено: ${stats.overdue}`),el('p','muted',stats.difficulties.map(d => `${d.difficulty}: ${d.completed}/${d.total}`).join(' · ')));
        const link=el('a','button','Открыть практикум'); link.href=`practice.html?topic=${selected}`; detail.append(link);
        detail.prepend(roadmapConnections(roadmap.nodes,selected,titles,id=>{selected=id;render();}));
        const weak=el('section','card stack'); weak.append(el('h2','','Что повторить'));
        for (const entry of weakTopics(tasks,progress).slice(0,20)) { const row=el('div'); row.append(taskLink(entry.task),el('p','muted',`${entry.reasons.join('; ')} · ${entry.tags.join(', ')}`)); const alternatives=tasks.filter(t=>t.topicId===entry.task.topicId && t.id!==entry.task.id && !progress[t.id]?.attempts.length && t.tags.some(tag=>entry.tags.includes(tag))).slice(0,2);
            if(alternatives.length){row.append(el('p','muted','Дополнительная практика с теми же тегами:'));for(const task of alternatives)row.append(taskLink(task),document.createTextNode(' · '));}
            weak.append(row); }
        if (weak.children.length===1) weak.append(el('p','','Нет выявленных слабых тем по истории попыток.'));
        root.replaceChildren(el('p','muted','Оценка основана на самоотчёте и объёме практики, это не сертификация. Зависимости рекомендательные. Синим выделен выбранный узел, жёлтым его зависимости, зелёным рекомендуемые следующие темы. SVG показывает связи выбранного узла, ниже доступен полный список.'),detail,grid,el('p','card',`Следующие темы: ${next.map(n=>titles[n.id]).join(', ') || 'Продолжайте начатую практику'}. Рекомендация: есть контент, выполнена хотя бы одна задача каждой зависимости.`),weak);
    }
    render(); window.addEventListener('storage',safe(render)); setInterval(safe(render),60000);
})();
