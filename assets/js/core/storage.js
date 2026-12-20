import { isObject, validId, fields, validTimestamp, freezeData } from './validation.js';
export const STORAGE_KEY = 'devops-lab:progress';
export const createDefaultState = () => ({ version: 1, tasks: {} });
export { isObject, validId } from './validation.js';
export function validateState(state) {
    if (!fields(state, ['version','tasks']) || state.version !== 1 || !isObject(state.tasks)) throw new Error('Неверная версия или структура прогресса');
    for (const [id, task] of Object.entries(state.tasks)) {
        if (!validId(id) || !fields(task, ['status','criteria','hintsUsed','solutionUsed','startedAt','completedAt','attempts']) || !['not_started', 'in_progress', 'completed'].includes(task.status)
            || !Array.isArray(task.criteria) || !task.criteria.every(x => x === null || typeof x === 'boolean')
            || typeof task.hintsUsed !== 'boolean' || typeof task.solutionUsed !== 'boolean'
            || !Array.isArray(task.attempts) || ![task.startedAt,task.completedAt].every(value => value === null || validTimestamp(value))) throw new Error(`Повреждён прогресс: ${id}`);
        for (const a of task.attempts) {
            if (!fields(a, ['completedAt','rating','hintsUsed','solutionUsed']) || !validTimestamp(a.completedAt) || !Number.isInteger(a.rating)
                || a.rating < 1 || a.rating > 5 || typeof a.hintsUsed !== 'boolean' || typeof a.solutionUsed !== 'boolean') {
                throw new Error(`Повреждена попытка: ${id}`);
            }
        }
        if (task.status === 'completed' && !task.attempts.length) throw new Error(`Нет истории завершения: ${id}`);
    }
    return state;
}
let cachedRaw;
let cachedState;
export function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw !== cachedRaw || !cachedState) {
            cachedState = freezeData(raw === null ? createDefaultState() : validateState(JSON.parse(raw)));
            cachedRaw = raw;
        }
        return cachedState;
    } catch (error) {
        throw new Error('Прогресс недоступен или повреждён. Исходные данные сохранены. Откройте настройки для резервной копии.', { cause: error });
    }
}
export function saveState(state) {
    validateState(state);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { throw new Error('Не удалось сохранить прогресс: проверьте доступ и свободное место в localStorage.', { cause: error }); }
    globalThis.dispatchEvent?.(new Event('progresschange'));
}
export function updateState(updater) {
    const state = structuredClone(loadState());
    updater(state);
    saveState(state);
    return state;
}
