import { initTheme } from '../core/theme.js';
import { loadPersonal, updatePersonal, defaults } from '../core/personal.js';
import { createDefaultState } from '../core/storage.js';
import { loadJSON, loadManifest } from '../core/content.js';
import { loadTaskCatalog } from '../core/daily.js';
import { BACKUP_KEYS, exportBackup, validateBackup, restoreBackup, exportRecovery } from '../core/backup.js';
import { publicSnapshot, validateSchema } from '../core/portfolio.js';
import { el, button, field, select, safe, download } from '../core/dom.js';
initTheme();
const root=document.getElementById('page-content');root.replaceChildren();
const emergency=button('Восстановить пустое хранилище после повреждения',()=>{
    if(prompt('Исходные данные будут скачаны. Для полного сброса DevOps Lab введите СБРОС')!=='СБРОС')return;
    download('devops-lab-before-repair-private.json',exportRecovery());
    restoreBackup({kind:'devops-lab-backup',version:1,exportedAt:new Date().toISOString(),data:{'devops-lab:progress':createDefaultState(),'devops-lab:daily':{version:1,days:{}},'devops-lab:personal':defaults(),'devops-lab:theme':'dark'}});location.reload();
});
root.append(emergency);
const transfer=el('section','card stack');transfer.append(el('h2','','Экспорт и восстановление'));
const preview=el('pre');preview.setAttribute('aria-label','Предпросмотр экспорта или импорта');
transfer.append(button('Скачать полную резервную копию (приватная)',()=>download('devops-lab-backup.json',exportBackup())),button('Скачать исходные данные для восстановления повреждённого хранилища',()=>download('devops-lab-recovery-private.json',exportRecovery())));
const file=el('input');file.type='file';file.accept='.json,application/json';let pending=null;
const restore=button('Заменить данные из проверенной копии',()=>{
    if(!pending)throw new Error('Сначала выберите корректный файл');
    if(!confirm('Скачать текущую копию и полностью заменить данные DevOps Lab?'))return;
    let before;
    try { before=exportBackup(); } catch { before=exportRecovery(); }
    download('devops-lab-before-restore-private.json',before);restoreBackup(pending);location.reload();
});restore.disabled=true;
file.addEventListener('change',safe(async()=>{
    pending=null;restore.disabled=true;
    if(!file.files[0])return;if(file.files[0].size>20*1024*1024)throw new Error('Файл больше 20 МБ');
    pending=validateBackup(JSON.parse(await file.files[0].text()));
    preview.textContent=`Приватная копия от ${pending.exportedAt}\nЗаданий с прогрессом: ${Object.keys(pending.data['devops-lab:progress'].tasks).length}\nЗаметок: ${Object.keys(pending.data['devops-lab:personal'].notes).length}\nБудут заменены только ${BACKUP_KEYS.join(', ')}`;restore.disabled=false;
}));
transfer.append(field('Импорт полной копии или старого progress v1',file),restore,preview);root.append(transfer);
safe(async()=>{
    const [tasks,config,registry,schema,manifest]=await Promise.all([loadTaskCatalog(),loadJSON('achievements.json'),loadJSON('solutions.json'),loadJSON('public-schema.json'),loadManifest()]);
    let snapshot=null;
    const publicDownload=button('Скачать проверенный публичный снимок',()=>{if(snapshot)download('public.json',snapshot);});publicDownload.disabled=true;
    transfer.append(button('Предпросмотр публичного экспорта',async()=>{
        const {collectAchievements}=await import('../core/achievement-events.js');await collectAchievements();
        const backup=exportBackup();
        snapshot=validateSchema(publicSnapshot(tasks,backup.data['devops-lab:progress'].tasks,backup.data['devops-lab:daily'],backup.data['devops-lab:personal'],config,registry),schema);
        preview.textContent=JSON.stringify(snapshot,null,2);publicDownload.disabled=false;
    }),publicDownload);
    const personal=loadPersonal(),s=personal.settings,settings=el('section','card stack');settings.append(el('h2','','Обучение'));
    const target=el('input','field');target.type='number';target.min=1;target.max=100;target.value=s.dailyTarget;
    const shares=s.shares.map((v,i)=>{const input=el('input','field');input.type='number';input.min=0;input.max=100;input.value=v;settings.append(field(`${['New','Review','Challenge'][i]} (%)`,input));return input;});
    const topics=select(manifest.topics.map(t=>[t.id,t.title]));topics.multiple=true;for(const opt of topics.options)opt.selected=s.topics.includes(opt.value);
    const levels=select(['beginner','intermediate','advanced','expert','master'].map(v=>[v,v]));levels.multiple=true;for(const opt of levels.options)opt.selected=s.difficulties.includes(opt.value);
    const review=el('input');review.type='checkbox';review.checked=s.showReview;
    const future=el('input');future.type='checkbox';future.checked=s.reviewFuture;
    settings.append(field('Ежедневная цель',target),field('Предпочитаемые технологии (ничего = все)',topics),field('Сложности (ничего = все)',levels),field('Показывать повторения на Dashboard',review),field('Показывать будущую очередь по умолчанию',future),el('p','muted','Интервалы закрепления: 1 / 3 / 7 / 14 / 30 дней. Досрочный успех не переносит срок. Изменения настроек действуют на новые ежедневные подборки.'),button('Сохранить настройки',()=>{
        updatePersonal(p=>{p.settings={dailyTarget:Number(target.value),shares:shares.map(n=>Number(n.value)),topics:[...topics.selectedOptions].map(o=>o.value),difficulties:[...levels.selectedOptions].map(o=>o.value),showReview:review.checked,reviewFuture:future.checked};});saved.textContent='Настройки сохранены';
    }));const saved=el('p');saved.setAttribute('role','status');settings.append(saved);root.prepend(settings);
    const reset=el('section','card stack');reset.append(el('h2','','Управление локальными данными'));
    const category=select([['notes','Заметки'],['bookmarks','Избранное'],['training','Тренировки'],['exams','Экзамены'],['daily','Подборки'],['progress','Прогресс'],['all','Все данные DevOps Lab']]);
    reset.append(field('Категория сброса',category),button('Скачать копию и сбросить',()=>{
        if(prompt('Введите СБРОС для подтверждения')!=='СБРОС')return;
        download('devops-lab-before-reset.json',exportBackup());
        const backup=exportBackup(),key=category.value;
        if(key==='all'){const empty=defaults();backup.data={'devops-lab:progress':createDefaultState(),'devops-lab:daily':{version:1,days:{}},'devops-lab:personal':empty,'devops-lab:theme':'dark'};}
        else if(key==='progress') {backup.data['devops-lab:progress']=createDefaultState();backup.data['devops-lab:personal'].achievements={};}
        else if(key==='daily')backup.data['devops-lab:daily']={version:1,days:{}};
        else {backup.data['devops-lab:personal'][key]=key==='notes'?{}:[];if(key==='exams')backup.data['devops-lab:personal'].activeExam=null;}
        restoreBackup(backup);location.reload();
    }));root.append(reset);
})();
