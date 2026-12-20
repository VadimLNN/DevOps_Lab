import { isObject, validId, validDate, validTimestamp, fields } from './validation.js';
import { validateState, createDefaultState } from './storage.js';
import { validatePersonal, defaults } from './personal.js';
export const BACKUP_KEYS=['devops-lab:progress','devops-lab:daily','devops-lab:personal','devops-lab:theme'];
export function validateDaily(data) {
    if(!fields(data,['version','days'])||data.version!==1||!isObject(data.days))throw new Error('Неверные ежедневные подборки');
    for(const [key,day] of Object.entries(data.days)) {
        if(!validDate(key)||!fields(day,['date','createdAt','target','items'])||day.date!==key||!validTimestamp(day.createdAt)
            ||!Number.isInteger(day.target)||day.target<1||day.target>100||!Array.isArray(day.items)||day.items.length>day.target
            ||!day.items.every(i=>fields(i,['taskId','topicId','category'])&&validId(i.taskId)&&validId(i.topicId)&&['new','review','challenge'].includes(i.category))
            ||new Set(day.items.map(i=>i.taskId)).size!==day.items.length)throw new Error(`Повреждена подборка ${key}`);
    }
    return data;
}
export function validateBackup(input) {
    // Совместимость с исходным экспортом одного progress version=1.
    if(input?.version===1&&input.tasks&&!input.kind) input={kind:'devops-lab-backup',version:1,exportedAt:new Date().toISOString(),data:{'devops-lab:progress':input,'devops-lab:daily':{version:1,days:{}},'devops-lab:personal':defaults(),'devops-lab:theme':'dark'}};
    if(!isObject(input)||input.kind!=='devops-lab-backup'||input.version!==1||!validTimestamp(input.exportedAt)||!isObject(input.data)
        ||Object.keys(input).some(k=>!['kind','version','exportedAt','data'].includes(k))
        ||Object.keys(input.data).length!==BACKUP_KEYS.length||BACKUP_KEYS.some(key=>!Object.hasOwn(input.data,key)))throw new Error('Неверный формат резервной копии');
    validateState(input.data[BACKUP_KEYS[0]]);validateDaily(input.data[BACKUP_KEYS[1]]);validatePersonal(input.data[BACKUP_KEYS[2]]);
    if(!['light','dark'].includes(input.data[BACKUP_KEYS[3]]))throw new Error('Неверная тема');return input;
}
export function exportBackup() {
    const empty=[createDefaultState(),{version:1,days:{}},defaults(),'dark'];
    const data=Object.fromEntries(BACKUP_KEYS.map((key,i)=>{const raw=localStorage.getItem(key);return [key,raw===null?empty[i]:i===3?raw:JSON.parse(raw)];}));
    return validateBackup({kind:'devops-lab-backup',version:1,exportedAt:new Date().toISOString(),data});
}
export function restoreBackup(input) {
    const backup=validateBackup(input), previous=new Map(BACKUP_KEYS.map(key=>[key,localStorage.getItem(key)]));
    const written=[];
    try {
        for(const key of BACKUP_KEYS) { localStorage.setItem(key,key.endsWith(':theme')?backup.data[key]:JSON.stringify(backup.data[key]));written.push(key); }
    } catch(error) {
        const failed=[];
        for(const key of written.reverse()) { try { const raw=previous.get(key);if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw); }catch {failed.push(key);} }
        throw new Error(failed.length ? 'Запись и откат не удались. Восстановите скачанную копию после освобождения места.' : 'Запись не удалась; исходные данные восстановлены.',{cause:error});
    }
    globalThis.dispatchEvent?.(new Event('progresschange'));
    return backup;
}

export function exportRecovery() {
    return { kind: 'raw-recovery-private', exportedAt: new Date().toISOString(), data: Object.fromEntries(BACKUP_KEYS.map(key => [key, localStorage.getItem(key)])) };
}
