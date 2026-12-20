import { initTheme } from '../core/theme.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadPersonal, updatePersonal } from '../core/personal.js';
import { loadState } from '../core/storage.js';
import { createExam, finishExam, saveExamAnswer, examStatistics } from '../core/training.js';
import { createTaskStatement, createTaskSolution } from '../core/task-view.js';
import { savedEditor, hasUnsavedEdits, recoveryDrafts } from '../core/editor.js';
import { el, button, field, select, safe } from '../core/dom.js';

initTheme();
const root = document.getElementById('page-content');
let index = 0;
let archived = null;
let timer;

safe(async () => {
    const tasks = await loadTaskCatalog();
    const catalog = new Map(tasks.map(task => [task.id, task]));

    function updateSession(startedAt, update) {
        return updatePersonal(p => {
            if (!p.activeExam || p.activeExam.startedAt !== startedAt) throw new Error('Активная сессия изменилась в другой вкладке');
            update(p.activeExam);
        });
    }
    function finish(startedAt) {
        clearInterval(timer);
        updateSession(startedAt, exam => finishExam(exam));
        render();
    }
    function renderSetup(data) {
        const count = el('input', 'field'); Object.assign(count, {type:'number', value:String(Math.min(5,tasks.length) || 1), min:1, max:100});
        const minutes = el('input', 'field'); Object.assign(minutes, {type:'number', value:'30', min:1, max:480});
        const topics = select([...new Map(tasks.map(t => [t.topicId,t.topicTitle]))]); topics.multiple = true;
        const difficulties = select(['beginner','intermediate','advanced','expert','master'].map(v => [v,v])); difficulties.multiple = true;
        for (const option of [...topics.options,...difficulties.options]) option.selected = false;
        const exclude = el('input'); exclude.type = 'checkbox';
        root.append(el('p','muted','Самопроверка в браузере. Без выбранных фильтров используется смешанный набор. Подсказки и ответы открываются после завершения. Результаты экзамена не отмечают практические задания выполненными.'),
            field('Количество заданий',count),field('Минуты',minutes),field('Технологии (Ctrl для нескольких)',topics),field('Сложности (Ctrl для нескольких)',difficulties),field('Исключить выполненные',exclude),
            button('Начать экзамен', () => {
                const selectedTopics = [...topics.selectedOptions].map(o => o.value);
                const selectedLevels = [...difficulties.selectedOptions].map(o => o.value);
                const progress = loadState().tasks;
                const pool = tasks.filter(t => (!selectedTopics.length || selectedTopics.includes(t.topicId)) && (!selectedLevels.length || selectedLevels.includes(t.difficulty)) && (!exclude.checked || !progress[t.id]?.attempts.length));
                updatePersonal(p => {
                    if (p.activeExam) throw new Error('Экзамен уже открыт в другой вкладке. Обновите страницу.');
                    p.activeExam = createExam(pool,Number(count.value),Number(minutes.value));
                });
                index = 0; render();
            }));
        if (!tasks.length) root.append(el('p','card','Экзамен станет доступен после публикации заданий.'));
        renderHistory(data.exams);
    }
    function renderHistory(exams) {
        root.append(el('h2','','История экзаменов'));
        if (!exams.length) root.append(el('p','','История пока пуста.'));
        for (const exam of exams.slice().reverse()) {
            const stats = examStatistics(exam);
            root.append(button(`${exam.startedAt} · ${stats.total} заданий · оценено ${stats.assessed} · средняя ${stats.average?.toFixed(1) || '—'} — открыть разбор`, () => {
                archived = exam.startedAt; index = 0; render();
            }));
        }
    }
    function render() {
        clearInterval(timer); root.replaceChildren();
        const data = loadPersonal();
        const exam = archived ? data.exams.find(e => e.startedAt === archived) : data.activeExam;
        if (!exam) { archived = null; renderSetup(data); return; }
        if (!exam.finishedAt && Date.now() >= exam.endsAt) { finish(exam.startedAt); return; }
        index = Math.min(index,exam.ids.length-1);
        const id = exam.ids[index], task = catalog.get(id), stats = examStatistics(exam);
        const clock = el('p','card'); clock.setAttribute('role','timer');
        const nav = el('nav','controls'); nav.setAttribute('aria-label','Задания экзамена');
        exam.ids.forEach((taskId,i) => {
            const tab = button(`${i+1}${exam.flagged.includes(taskId) ? ' ★' : ''}${exam.answers[taskId]?.trim() ? ' ✓' : ''}`, () => { index=i;render(); });
            if (i===index) tab.setAttribute('aria-current','step'); nav.append(tab);
        });
        if (archived) root.append(button('Назад к текущей сессии / настройкам', () => { archived=null;index=0;render(); }));
        root.append(clock,el('p','muted',`Ответы: ${stats.answered}/${stats.total} · Пропущено: ${stats.total-stats.answered} · Отмечено: ${exam.flagged.length}`),nav,el('h2','',task?.title || `Задание недоступно: ${id}`));
        if (task) root.append(createTaskStatement(task));
        root.append(el('h3','','Локальный ответ / записи'));
        if (exam.finishedAt) root.append(el('pre','',exam.answers[id] || 'Ответ не записан.'));
        else root.append(savedEditor(`exam:${exam.startedAt}:${id}`,
            () => loadPersonal().activeExam?.answers[id] || '',
            value => updatePersonal(p => saveExamAnswer(p.activeExam,exam.startedAt,id,value)),
            'Ответ на экзаменационное задание'));
        if (!exam.finishedAt) {
            root.append(button('Отметить / снять отметку', () => {
                updateSession(exam.startedAt,e => { e.flagged=e.flagged.includes(id) ? e.flagged.filter(x=>x!==id) : [...e.flagged,id]; }); render();
            }),button('Пропустить / далее', () => { index=(index+1)%exam.ids.length;render(); }),button('Завершить экзамен', () => {
                if (hasUnsavedEdits()) throw new Error('Сначала сохраните или скопируйте несохранённый текст.');
                if (confirm('Завершить экзамен и открыть самопроверку?')) finish(exam.startedAt);
            }));
            const tick = () => { const left=exam.endsAt-Date.now(); if(left<=0)finish(exam.startedAt);else clock.textContent=`Осталось ${Math.ceil(left/1000)} с`; };
            tick(); timer=setInterval(safe(tick),1000);
        } else {
            root.append(recoveryDrafts(`exam:${exam.startedAt}:`));
            clock.textContent=`Завершён ${exam.finishedAt} · Оценено ${stats.assessed}/${stats.total} · Средняя самооценка: ${stats.average?.toFixed(1) || '—'}`;
            if (task) root.append(el('h3','','Эталон и разбор'),createTaskSolution(task));
            const rating = select([['','Не оценено'],...[1,2,3,4,5].map(v=>[String(v),`${v}/5`])],String(exam.ratings[id]||''));
            rating.disabled=!!archived;
            rating.addEventListener('change',safe(() => { updateSession(exam.startedAt,e=>{if(rating.value)e.ratings[id]=Number(rating.value);else delete e.ratings[id];});render(); }));
            root.append(field('Самооценка после разбора',rating),el('h3','','Разбор трудных заданий'));
            if (!stats.difficult.length) root.append(el('p','','Нет оценок 1–2. Неоценённые задания не считаются успешными.'));
            for (const difficult of stats.difficult) root.append(button(catalog.get(difficult)?.title || difficult, () => { index=exam.ids.indexOf(difficult);render(); }));
            if (!archived) root.append(button('Сохранить экзамен в историю', () => {
                updatePersonal(p=>{
                    if (p.activeExam?.startedAt!==exam.startedAt) throw new Error('Сессия изменилась');
                    if (!p.exams.some(e=>e.startedAt===exam.startedAt)) p.exams.push(p.activeExam);
                    p.activeExam=null;
                });render();
            }));
        }
    }
    render();
    window.addEventListener('storage',safe(event=>{if(!event.key||event.key==='devops-lab:personal')render();}));
    window.addEventListener('focus',safe(()=>{if(loadPersonal().activeExam && !archived)render();}));
})();
