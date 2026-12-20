import { getAttempts, getDailyActivity, getCurrentStreak, getLongestStreak, dateKey } from './activity.js';
import { repetition } from './repetition.js';
import { competence } from './roadmap.js';
const BASE={beginner:10,intermediate:20,advanced:35,expert:50,master:75};
export function rewards(tasks, progress, daily={days:{}}, personal={training:[]}) {
    const index=new Map(tasks.map(t=>[t.id,t]));
    const attempts=getAttempts(progress).filter(a=>index.has(a.taskId)).reverse();
    const seen=new Set(), history={}, events=[];
    for(const attempt of attempts) {
        const key=`${attempt.taskId}:${dateKey(attempt.completedAt)}`,task=index.get(attempt.taskId);
        const previous=history[attempt.taskId]||[];
        const review=repetition(previous,new Date(attempt.completedAt));
        if(!seen.has(key)) {
            let xp=BASE[task.difficulty];
            if(attempt.solutionUsed)xp=Math.floor(xp/4);
            else if(!attempt.hintsUsed)xp+=5;
            if(review.due && review.due===dateKey(attempt.completedAt) && attempt.rating>=4 && !attempt.solutionUsed && !attempt.hintsUsed)xp+=10;
            events.push({at:attempt.completedAt,xp});seen.add(key);
        }
        history[attempt.taskId]=[...previous,attempt];
    }
    const dailyCompleted=Object.values(daily.days).filter(day=>day.items.length>0&&day.items.every(item=>(progress[item.taskId]?.attempts||[]).some(a=>dateKey(a.completedAt)===day.date)));
    for(const day of dailyCompleted)events.push({at:day.date,xp:20});
    const xp=events.reduce((sum,e)=>sum+e.xp,0), activity=getDailyActivity(attempts);
    const completed=tasks.filter(t=>progress[t.id]?.attempts?.length);
    const independent=completed.filter(t=>progress[t.id].attempts.some(a=>!a.hintsUsed&&!a.solutionUsed));
    const metrics={completed:completed.length,attempts:attempts.length,independent:independent.length,streak:getLongestStreak(activity),activeDays:activity.size,
        currentStreak:getCurrentStreak(activity),daily:dailyCompleted.length, reviews:completed.reduce((sum,t)=>sum+repetition(progress[t.id].attempts).successfulReviews,0),
        command:personal.training.filter(e=>e.type==='command').length,interview:personal.training.filter(e=>e.type==='interview').length,
        mastered:completed.filter(t=>repetition(progress[t.id].attempts).level===4).length,
        technologies:[...new Set(tasks.map(t=>t.topicId))].filter(id=>['Advanced','Expert','Master'].includes(competence(tasks.filter(t=>t.topicId===id),progress).level)).length};
    for(const topic of new Set(tasks.map(t=>t.topicId)))metrics[`topic-${topic}`]=completed.filter(t=>t.topicId===topic).length;
    for(const type of ['troubleshooting','project'])metrics[`type-${type}`]=completed.filter(t=>t.type===type).length;
    for(const difficulty of Object.keys(BASE))metrics[`difficulty-${difficulty}`]=completed.filter(t=>t.difficulty===difficulty).length;
    return { xp,level:Math.floor(xp/200)+1, next:200-xp%200,metrics };
}
export function evaluateAchievements(config,metrics,earned={}) {
    return config.map(a=>({...a,current:metrics[a.condition.metric]||0,earnedAt:earned[a.id]||null,eligible:(metrics[a.condition.metric]||0)>=a.condition.target}));
}
