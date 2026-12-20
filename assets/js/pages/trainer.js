import { initTheme } from '../core/theme.js';
import { loadTaskCatalog } from '../core/daily.js';
import { loadPersonal, updatePersonal } from '../core/personal.js';
import { compareCommand } from '../core/training.js';
import { createDetails, createList, createTaskSolution } from '../core/task-view.js';
import { personalControls } from '../core/task-personal.js';
import { el, select, field, button, safe } from '../core/dom.js';

initTheme();
const type=location.pathname.endsWith('commands.html')?'command':'interview';
const root=document.getElementById('page-content');
safe(async()=>{
    const tasks=(await loadTaskCatalog()).filter(t=>t.type===type);
    const catalog=new Map(tasks.map(t=>[t.id,t]));
    const topic=select([['','Все'],...new Map(tasks.map(t=>[t.topicId,t.topicTitle]))]);
    const difficulty=select([['','Все'],...['beginner','intermediate','advanced','expert','master'].map(v=>[v,v])]);
    const category=select([['','Все'],...['Junior','Junior+','Middle'].map(v=>[v,v])]);
    const questionType=select([['','Все'],['theory','Теория'],['practical','Практика'],['situational','Ситуации']]);
    const weak=el('input'); weak.type='checkbox';
    const favorites=el('input'); favorites.type='checkbox';
    const controls=el('div','controls');
    controls.append(field('Технология',topic),field('Сложность',difficulty),field('Только сложные для меня',weak),field('Избранное',favorites));
    if(type==='interview')controls.append(field('Категория',category),field('Вид вопроса',questionType));
    const stats=el('p','card'),list=el('div','stack'),historyView=el('details','card');
    const historyList=el('div','stack');historyView.append(el('summary','','История тренировок'),historyList);
    root.replaceChildren(controls,stats,list,historyView);
    let limit=20,historyLimit=30;
    function renderHistory() {
        const history=loadPersonal().training.filter(e=>e.type===type);
        stats.textContent=`Тренировок: ${history.length} · Самооценка 4–5: ${history.filter(e=>e.rating>=4).length} · Средняя: ${history.length?(history.reduce((s,e)=>s+e.rating,0)/history.length).toFixed(1):'—'}`;
        historyList.replaceChildren(...history.slice().reverse().slice(0,historyLimit).map(e=>el('p','',`${e.at} · ${catalog.get(e.taskId)?.title || e.taskId} · ${e.rating}/5`)));
        if(!history.length)historyList.append(el('p','','История пока пуста.'));
        if(history.length>historyLimit)historyList.append(button('Ещё записи',()=>{historyLimit+=30;renderHistory();}));
    }
    function render() {
        const personal=loadPersonal(),history=personal.training.filter(e=>e.type===type);
        renderHistory();
        const filtered=tasks.filter(t=>(!topic.value||t.topicId===topic.value)&&(!difficulty.value||t.difficulty===difficulty.value)
            &&(type!=='interview'||!category.value||t.category===category.value)
            &&(type!=='interview'||!questionType.value||t.questionType===questionType.value)
            &&(!weak.checked||history.findLast(e=>e.taskId===t.id)?.rating<=2)
            &&(!favorites.checked||personal.bookmarks.includes(t.id)));
        list.replaceChildren(el('p','muted',`Найдено: ${filtered.length}`));
        for(const task of filtered.slice(0,limit)) {
            const card=el('article','card stack');
            card.append(el('h2','',task.title),el('p','muted',`${task.topicTitle} · ${task.difficulty} · ${task.category||''}`),el('p','',task.description));
            if(type==='command') {
                const input=el('textarea','field'),result=el('p');result.setAttribute('role','status');
                card.append(field('Команда (никогда не выполняется)',input));
                if(task.comparison==='exact')card.append(button('Сравнить с допустимыми вариантами',()=>{
                    result.textContent=compareCommand(input.value,task.answers||[]) ? 'Совпало с эталоном. Оцените понимание ниже.' : 'Точного совпадения нет. Сравните с объяснением: эквивалентный вариант можно оценить самостоятельно.';
                }));
                else result.textContent='Для этой задачи предусмотрена самостоятельная оценка: сравните свой вариант с эталоном.';
                card.append(result);
            }
            task.hints.forEach((hint,i)=>card.append(createDetails(`Подсказка ${i+1}`,el('p','',hint))));
            card.append(createDetails('Эталон и объяснение',createTaskSolution(task)),createDetails('Критерии ответа',createList(task.criteria)));
            if(task.followups?.length)card.append(createDetails('Дополнительные вопросы',createList(task.followups)));
            const rating=select([1,2,3,4,5].map(v=>[String(v),`${v}/5`]),'3');
            const again=button('Новая попытка',render);again.hidden=true;
            const save=button('Сохранить самооценку',()=>{
                updatePersonal(p=>p.training.push({taskId:task.id,type,rating:Number(rating.value),at:new Date().toISOString()}));
                save.disabled=true;save.textContent='Сохранено';again.hidden=false;renderHistory();
                window.dispatchEvent(new Event('trainingchange'));
            });
            card.append(field('Самооценка',rating),save,again,personalControls(task.id));list.append(card);
        }
        if(!filtered.length)list.append(el('p','card',tasks.length?'Нет подходящих вопросов. Измените фильтры.':'Контент этого режима ещё не опубликован. Добавьте задания соответствующего типа в банк.'));
        if(filtered.length>limit)list.append(button('Показать ещё',()=>{limit+=20;render();}));
    }
    for(const node of [topic,difficulty,category,questionType,weak,favorites])node.addEventListener('change',safe(()=>{limit=20;render();}));
    render();window.addEventListener('storage',safe(renderHistory));
})();
