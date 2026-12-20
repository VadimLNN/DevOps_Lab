export function normalizeCommand(value) { return value.trim().replace(/\r\n/g,'\n'); }
export function compareCommand(value, variants) { return variants.some(answer=>normalizeCommand(answer)===normalizeCommand(value)); }
export function createExam(tasks, count, minutes, now=Date.now(), random=Math.random) {
    if(!Number.isInteger(count) || count<1 || count>100 || !Number.isInteger(minutes) || minutes<1 || minutes>480) throw new Error('Количество: 1–100, время: 1–480 минут');
    if(tasks.length<count) throw new Error(`Недостаточно заданий: доступно ${tasks.length}`);
    const pool=[...tasks];
    for(let i=pool.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
    return { ids:pool.slice(0,count).map(t=>t.id), startedAt:new Date(now).toISOString(), endsAt:now+minutes*60000, answers:{},flagged:[],ratings:{}, finishedAt:null };
}

export function finishExam(exam, now = Date.now()) {
    if (!exam) throw new Error('Нет активного экзамена');
    if (!exam.finishedAt) exam.finishedAt = new Date(Math.min(now, exam.endsAt)).toISOString();
    return exam;
}
export function saveExamAnswer(exam, startedAt, id, answer, now = Date.now()) {
    if (!exam || exam.startedAt !== startedAt || exam.finishedAt || now >= exam.endsAt) throw new Error('Сессия завершена или изменилась в другой вкладке');
    if (!exam.ids.includes(id) || typeof answer !== 'string' || answer.length > 100000) throw new Error('Неверный ответ');
    exam.answers[id] = answer;
}
export function examStatistics(exam) {
    const ratings = Object.values(exam.ratings);
    return { total: exam.ids.length, answered: exam.ids.filter(id => exam.answers[id]?.trim()).length,
        assessed: ratings.length, difficult: exam.ids.filter(id => (exam.ratings[id] || 6) <= 2),
        average: ratings.length ? ratings.reduce((sum,n) => sum+n,0)/ratings.length : null };
}
