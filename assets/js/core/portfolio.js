import { getAttempts, getDailyActivity, getCurrentStreak, getLongestStreak, dateKey } from './activity.js';
import { competence } from './roadmap.js';
import { rewards, evaluateAchievements } from './gamification.js';
export function publicSnapshot(tasks, progress, daily, personal, config, registry={solutions:[],labs:[]}, now=new Date()) {
    const known=Object.fromEntries(tasks.filter(t=>progress[t.id]).map(t=>[t.id,progress[t.id]]));
    const attempts=getAttempts(known),activity=getDailyActivity(attempts),reward=rewards(tasks,known,daily,personal);
    const completed=tasks.filter(t=>known[t.id]?.attempts.length).length;
    const technologies=[...new Set(tasks.map(t=>t.topicId))].map(id=> {
        const s=competence(tasks.filter(t=>t.topicId===id),known,now);
        return {id,total:s.total,completed:s.completed,percentage:s.percentage,independentPercentage:s.independentPercentage,averageRating:s.averageRating,mastery:s.mastery,overdue:s.overdue,level:s.level};
    });
    return { version:1,publishedAt:now.toISOString(),asOfDate:dateKey(now),username:'VadimLNN',
        stats:{total:tasks.length,completed,attempts:attempts.length,percentage:tasks.length?Math.round(completed/tasks.length*100):0,activeDays:activity.size,currentStreak:getCurrentStreak(activity,now),longestStreak:getLongestStreak(activity),xp:reward.xp,level:reward.level},
        activity:[...activity].sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,count})),technologies,
        achievements:evaluateAchievements(config.achievements,reward.metrics,personal.achievements).filter(a=>a.eligible&&a.earnedAt).map(a=>({id:a.id,earnedAt:a.earnedAt})),
        solutions:registry.solutions.filter(s=>known[s.taskId]?.attempts.length).map(s=>({taskId:s.taskId,path:s.path})),
        labs:registry.labs.filter(s=>known[s.taskId]?.attempts.length).map(s=>({taskId:s.taskId,path:s.path})) };
}
// Один декларативный whitelist используется экспортом, Python validator и публикацией.
export function validateSchema(value,schema,path='$') {
    const fail=()=>{throw new Error(`Неверное публичное поле ${path}`);};
    if(schema.type==='object') {
        if(!value||typeof value!=='object'||Array.isArray(value))fail();
        if(Object.keys(value).some(k=>!Object.hasOwn(schema.properties,k)) || Object.keys(schema.properties).some(k=>!Object.hasOwn(value,k)))fail();
        for(const [key,sub] of Object.entries(schema.properties))validateSchema(value[key],sub,`${path}.${key}`);
    } else if(schema.type==='array') {
        if(!Array.isArray(value))fail();value.forEach((v,i)=>validateSchema(v,schema.items,`${path}[${i}]`));
    } else if(schema.type==='number'||schema.type==='integer') {
        if(typeof value!=='number'||!Number.isFinite(value)||(schema.type==='integer'&&!Number.isInteger(value))||value<(schema.minimum??0)||value>(schema.maximum??Number.MAX_SAFE_INTEGER))fail();
    } else if(schema.type==='string') {
        if(typeof value!=='string'||value.length>(schema.maxLength??500)||schema.pattern&&!new RegExp(schema.pattern).test(value))fail();
    }
    if(schema.enum&&!schema.enum.includes(value))fail();return value;
}
