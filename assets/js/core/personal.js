import { isObject, validId, fields, validTimestamp, unique, freezeData } from './validation.js';
export const PERSONAL_KEY = 'devops-lab:personal';
export const defaults = () => ({ version: 1, bookmarks: [], notes: {}, training: [], exams: [], activeExam: null,
    achievements: {}, settings: { dailyTarget: 10, shares: [50, 30, 20], topics: [], difficulties: [], showReview: true, reviewFuture: true } });
export function validatePersonal(data) {
    if (!fields(data, ['version','bookmarks','notes','training','exams','activeExam','achievements','settings']) || data.version !== 1 || !Array.isArray(data.bookmarks) || !data.bookmarks.every(validId) || !unique(data.bookmarks)
        || !isObject(data.notes) || !Object.entries(data.notes).every(([id, text]) => validId(id) && typeof text === 'string' && text.length <= 100000)
        || !Array.isArray(data.training) || !Array.isArray(data.exams) || !isObject(data.settings) || !isObject(data.achievements)) throw new Error('Неверные персональные данные');
    const s = data.settings;
    if (!fields(s, ['dailyTarget','shares','topics','difficulties','showReview','reviewFuture']) || !Number.isInteger(s.dailyTarget) || s.dailyTarget < 1 || s.dailyTarget > 100
        || !Array.isArray(s.shares) || s.shares.length !== 3 || !s.shares.every(n => Number.isInteger(n) && n >= 0 && n <= 100)
        || s.shares.reduce((a,b) => a+b, 0) !== 100 || !Array.isArray(s.topics) || !s.topics.every(validId)
        || !Array.isArray(s.difficulties) || !s.difficulties.every(v => ['beginner','intermediate','advanced','expert','master'].includes(v))
        || typeof s.showReview !== 'boolean' || typeof s.reviewFuture !== 'boolean') throw new Error('Неверные настройки');
    for (const event of data.training) {
        if (!fields(event, ['taskId','type','at','rating']) || !validId(event.taskId) || !['command','interview'].includes(event.type)
            || !validTimestamp(event.at) || !Number.isInteger(event.rating) || event.rating < 1 || event.rating > 5) throw new Error('Неверная история тренировок');
    }
    if (data.activeExam !== null && !isObject(data.activeExam)) throw new Error('Неверная активная сессия');
    for (const exam of [...data.exams, ...(data.activeExam ? [data.activeExam] : [])]) {
        if (!fields(exam, ['ids','startedAt','endsAt','answers','flagged','ratings','finishedAt']) || !Array.isArray(exam.ids) || !exam.ids.length || !exam.ids.every(validId)
            || new Set(exam.ids).size !== exam.ids.length || !Number.isFinite(exam.endsAt)
            || !validTimestamp(exam.startedAt) || exam.endsAt <= Date.parse(exam.startedAt) || exam.ids.length > 100 || (exam.finishedAt !== null && (!validTimestamp(exam.finishedAt) || Date.parse(exam.finishedAt) < Date.parse(exam.startedAt))) || !isObject(exam.answers) || !Array.isArray(exam.flagged)
            || !exam.flagged.every(id => exam.ids.includes(id)) || !isObject(exam.ratings)
            || !Object.entries(exam.answers).every(([id,v]) => exam.ids.includes(id) && typeof v === 'string' && v.length <= 100000)
            || !Object.entries(exam.ratings).every(([id,v]) => exam.ids.includes(id) && Number.isInteger(v) && v >= 1 && v <= 5)) throw new Error('Неверная экзаменационная сессия');
    }
    if (data.exams.some(exam => !exam.finishedAt) || !unique(data.exams.map(exam => exam.startedAt))) throw new Error('Неверная история экзаменов');
    if (!Object.entries(data.achievements).every(([id, at]) => validId(id) && validTimestamp(at))) throw new Error('Неверная история достижений');
    return data;
}
let cachedRaw;
let cachedPersonal;
export function loadPersonal() {
    try {
        const raw = localStorage.getItem(PERSONAL_KEY);
        if (raw !== cachedRaw || !cachedPersonal) {
            cachedPersonal = freezeData(raw === null ? defaults() : validatePersonal(JSON.parse(raw)));
            cachedRaw = raw;
        }
        return cachedPersonal;
    } catch (error) {
        throw new Error('Личные данные недоступны или повреждены. Исходные данные не изменены; откройте настройки для восстановления.', {cause:error});
    }
}
export function updatePersonal(update) {
    const data = structuredClone(loadPersonal());
    update(data);
    validatePersonal(data);
    try { localStorage.setItem(PERSONAL_KEY, JSON.stringify(data)); }
    catch (error) { throw new Error('Не удалось сохранить личные данные. Текст оставлен в поле; скопируйте его.', { cause: error }); }
    return data;
}
