import { repetition } from './repetition.js';
import { DIFFICULTIES, getDifficultyStatistics } from './statistics.js';
export const COMPETENCIES = ['Not Started','Beginner','Intermediate','Advanced','Expert','Master'];
export function competence(tasks, progress, now = new Date()) {
    const completed = tasks.filter(t => progress[t.id]?.attempts?.length);
    const latest = completed.map(t => progress[t.id].attempts.at(-1));
    const reviews = completed.map(t => repetition(progress[t.id].attempts,now));
    const independent = latest.filter(a => !a.hintsUsed && !a.solutionUsed).length;
    const mean = values => values.length ? values.reduce((a,b) => a+b,0)/values.length : 0;
    const mastery = mean(reviews.map(r => r.level));
    const overdue = reviews.filter(r => r.status === 'overdue').length;
    const weighted = completed.reduce((sum,t,i) => sum + (DIFFICULTIES.indexOf(t.difficulty)+1) * (latest[i].solutionUsed ? 0.25 : latest[i].hintsUsed ? 0.6 : 1) * (reviews[i].level+1)/5,0);
    const score = Math.round(Math.min(100, weighted * 2) * (completed.length ? 1 - overdue/completed.length * 0.25 : 1));
    const minimums = [0,1,5,12,25,40];
    let level = completed.length ? 1 : 0;
    for (let i=2;i<=5;i++) {
        if (score >= [0,0,15,35,60,85][i] && completed.length >= minimums[i] && mastery >= i-1) level=i;
    }
    if (level === 5 && (!completed.some(t => ['expert','master'].includes(t.difficulty)) || independent/completed.length < 0.8)) level=4;
    return { total:tasks.length, completed:completed.length, percentage:tasks.length ? Math.round(completed.length/tasks.length*100) : 0,
        independentPercentage:completed.length ? Math.round(independent/completed.length*100) : 0,
        averageRating:mean(latest.map(a => a.rating)), mastery, overdue, score, level:COMPETENCIES[level],
        difficulties:getDifficultyStatistics(tasks,progress) };
}
export function weakTopics(tasks, progress, now = new Date()) {
    return tasks.flatMap(task => {
        const attempts = progress[task.id]?.attempts || [];
        if (!attempts.length) return [];
        const last = attempts.at(-1), review = repetition(attempts,now), reasons=[];
        if (last.rating <= 2) reasons.push('низкая самооценка');
        if (last.hintsUsed) reasons.push('использована подсказка');
        if (last.solutionUsed) reasons.push('использовано решение');
        if (review.status === 'overdue') reasons.push(`просрочено ${review.overdueDays} дн.`);
        if (review.level <= 1) reasons.push('низкое закрепление');
        if (attempts.filter(a => a.rating <= 2).length >= 2) reasons.push('повторяющиеся трудности');
        return reasons.length ? [{task,reasons,tags:task.tags || []}] : [];
    }).sort((a,b) => b.reasons.length-a.reasons.length);
}
export function recommendations(nodes, tasks, progress) {
    const stats = Object.fromEntries(nodes.map(n => [n.id,competence(tasks.filter(t => t.topicId===n.id),progress)]));
    return nodes.filter(n => stats[n.id].total && !stats[n.id].completed && n.requires.every(id => stats[id]?.completed >= 1));
}
