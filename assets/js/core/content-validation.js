import { fields, validId, strings, unique, isObject } from './validation.js';
export const DIFFICULTIES=['beginner','intermediate','advanced','expert','master'];
export const TASK_TYPES=['practice','troubleshooting','project','interview','command'];
const blocks=value=>Array.isArray(value)&&value.length>0&&value.every(block=>isObject(block)&&['text','code'].includes(block.type)&&typeof block.content==='string'&&block.content.trim()&&(block.type!=='code'||typeof block.language==='string'));
export function validateManifest(data) {
    if(!isObject(data)||data.version!==1||!Array.isArray(data.topics)||!unique(data.topics.map(t=>t?.id)))throw new Error('manifest.json: неверная схема');
    for(const topic of data.topics)if(!validId(topic.id)||typeof topic.title!=='string'||typeof topic.icon!=='string'||!Number.isInteger(topic.target)||topic.target<0||(topic.published!==undefined&&typeof topic.published!=='boolean'))throw new Error(`manifest.json: неверная технология ${topic.id}`);
    return data;
}
export function validateTasks(data,topicId) {
    if(!fields(data,['version','topic','tasks'])||data.version!==1||data.topic!==topicId||!Array.isArray(data.tasks)||!unique(data.tasks.map(t=>t?.id)))throw new Error(`${topicId}/tasks.json: неверная схема`);
    for(const task of data.tasks) {
        if(!isObject(task)||!validId(task.id)||!task.id.startsWith(`${topicId}-`)||typeof task.title!=='string'||typeof task.description!=='string'
            ||!DIFFICULTIES.includes(task.difficulty)||!TASK_TYPES.includes(task.type)||!Number.isInteger(task.estimatedMinutes)||task.estimatedMinutes<1
            ||!['criteria','hints','requirements','tags'].every(k=>strings(task[k])&&task[k].length>0)||task.criteria.length>200||!blocks(task.solution)
            ||!Array.isArray(task.resources)||!task.resources.every(r=>isObject(r)&&typeof r.title==='string'&&typeof r.url==='string'))throw new Error(`${topicId}/tasks.json: неверное задание ${task.id}`);
        for(const key of ['initial','symptoms','verification','expected','cleanup','answers','keyPoints','followups'])if(task[key]!==undefined&&!strings(task[key]))throw new Error(`${task.id}: ${key} должен быть массивом строк`);
        for(const key of ['logs','brokenConfig','fixedConfig'])if(task[key]!==undefined&&!blocks(task[key]))throw new Error(`${task.id}: неверные блоки ${key}`);
        if(task.type==='command'&&(!task.answers?.length||!['exact','self',undefined].includes(task.comparison)))throw new Error(`${task.id}: варианты команд или режим сравнения`);
        if(task.category!==undefined&&!['Junior','Junior+','Middle'].includes(task.category))throw new Error(`${task.id}: категория интервью`);
        if(task.questionType!==undefined&&!['theory','practical','situational'].includes(task.questionType))throw new Error(`${task.id}: вид вопроса`);
        if(task.rootCause!==undefined&&typeof task.rootCause!=='string')throw new Error(`${task.id}: первопричина должна быть строкой`);
    }
    return data.tasks;
}
