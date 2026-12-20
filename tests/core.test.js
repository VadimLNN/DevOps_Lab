import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultState, loadState } from '../assets/js/core/storage.js';
import { setCriterion, completeTask, restartTask, getTaskProgress } from '../assets/js/core/progress.js';
import { repetition, reviewQueue, reviewForecast } from '../assets/js/core/repetition.js';
import { generateDaily } from '../assets/js/core/daily.js';
import { dateKey, shiftDays, getCurrentStreak, getLongestStreak, getAttempts } from '../assets/js/core/activity.js';
const memory = new Map();
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key,value) => memory.set(key,value), removeItem: key => memory.delete(key) };
const attempt = (day,rating=4,extra={}) => ({ completedAt:`${day}T12:00:00`, rating,hintsUsed:false,solutionUsed:false,...extra });
test('empty, criteria, complete once, restart preserves history, corruption never overwritten', () => {
    memory.clear(); assert.deepEqual(loadState(),createDefaultState());
    const task = { id:'git-001', criteria:['OK'] };
    assert.throws(() => completeTask(task,4));
    setCriterion(task.id,0,true); completeTask(task,4); completeTask(task,5);
    assert.equal(getTaskProgress(task.id).attempts.length,1);
    restartTask(task.id); assert.equal(getTaskProgress(task.id).criteria.length,0);
    setCriterion(task.id,0,true); completeTask(task,5);
    assert.equal(getAttempts(loadState().tasks).length,2);
    memory.set('devops-lab:progress','broken'); assert.throws(loadState);
    assert.throws(() => setCriterion(task.id,0,true)); assert.equal(memory.get('devops-lab:progress'),'broken'); memory.clear();
});
test('repetition: first, early, due, hint, failure, solution, mastered', () => {
    assert.equal(repetition().level,null);
    const a = [attempt('2026-01-01')];
    assert.equal(repetition(a).due,'2026-01-04');
    a.push(attempt('2026-01-02')); assert.equal(repetition(a).level,1); assert.equal(repetition(a).due,'2026-01-04');
    a.push(attempt('2026-01-04')); assert.equal(repetition(a).level,2);
    a.push(attempt('2026-01-11',5,{hintsUsed:true})); assert.equal(repetition(a).level,2);
    a.push(attempt('2026-01-12',2)); assert.equal(repetition(a).level,1); assert.equal(repetition(a).due,'2026-01-15');
    a.push(attempt('2026-01-13',5,{solutionUsed:true})); assert.equal(repetition(a).level,0); assert.equal(repetition(a).due,'2026-01-14');
    const b = ['2026-01-01','2026-01-04','2026-01-11','2026-01-25','2026-02-24'].map(d => attempt(d));
    assert.equal(repetition(b).level,4); assert.equal(repetition(b).due,'2026-03-26');
    const queue = reviewQueue([{id:'a'}],{a:{attempts:[attempt('2026-01-01')]}},new Date('2026-01-06T12:00:00'));
    assert.equal(queue[0].review.overdueDays,2); assert.equal(reviewForecast(queue,new Date('2026-01-06T12:00:00'))[0].count,1);
});
test('daily: stable, unique, shortage, future excluded', () => {
    const tasks = ['a','b','c'].map(id => ({id,topicId:'git',difficulty:'beginner'}));
    const progress = { a:{attempts:[attempt('2026-01-01')]},b:{attempts:[attempt('2025-12-01')]} };
    const now = new Date('2026-01-02T12:00:00');
    const first = generateDaily(tasks,progress,now,10);
    assert.deepEqual(first,generateDaily(tasks,progress,now,10));
    assert.equal(first.items.length,2); assert.equal(new Set(first.items.map(x => x.taskId)).size,2);
    assert(!first.items.some(x => x.taskId === 'a')); assert.equal(generateDaily([],{},now).items.length,0);
});
test('local calendar: leap, year and month transitions, streaks', () => {
    assert.equal(dateKey(shiftDays('2024-02-28T12:00:00',1)),'2024-02-29');
    assert.equal(dateKey(shiftDays('2024-02-29T12:00:00',1)),'2024-03-01');
    assert.equal(dateKey(shiftDays('2025-12-31T12:00:00',1)),'2026-01-01');
    const days = new Map([['2025-12-31',1],['2026-01-01',2],['2026-01-02',1]]);
    assert.equal(getLongestStreak(days),3); assert.equal(getCurrentStreak(days,new Date('2026-01-03T12:00:00')),3);
    assert.equal(getCurrentStreak(days,new Date('2026-01-04T12:00:00')),0);
});

test('competence: a single easy task is not Master; unseen is not weak', async () => {
    const {competence,weakTopics}=await import('../assets/js/core/roadmap.js');
    const tasks=[{id:'a',difficulty:'beginner',tags:['git']}];
    assert.equal(competence(tasks,{}).level,'Not Started');
    assert.equal(competence(tasks,{a:{attempts:[attempt('2026-01-01')]}}).level,'Beginner');
    assert.deepEqual(weakTopics(tasks,{}),[]);
});

test('XP deterministic, one award per task/day; training compare never executes', async () => {
    const {rewards,evaluateAchievements}=await import('../assets/js/core/gamification.js');
    const {compareCommand,createExam}=await import('../assets/js/core/training.js');
    const tasks=[{id:'a',topicId:'git',difficulty:'beginner'}];
    const progress={a:{attempts:[attempt('2026-01-01'),attempt('2026-01-01')]}};
    assert.equal(rewards(tasks,progress).xp,15);assert.deepEqual(rewards(tasks,progress),rewards(tasks,progress));
    assert.equal(evaluateAchievements([{id:'first',condition:{metric:'completed',target:1}}],{completed:0})[0].eligible,false);
    assert(compareCommand(' git status\n',['git status']));assert(!compareCommand('git status; echo bad',['git status']));
    assert.throws(()=>createExam(tasks,2,10));const exam=createExam(tasks,1,10,0);assert.equal(exam.endsAt,600000);assert.deepEqual(exam.ids,['a']);
});

test('backup roundtrip, legacy import, rollback, private data excluded from public whitelist', async()=>{
    const {exportBackup,restoreBackup,validateBackup}=await import('../assets/js/core/backup.js');
    const {defaults}=await import('../assets/js/core/personal.js');
    const {publicSnapshot,validateSchema}=await import('../assets/js/core/portfolio.js');
    const {readFile}=await import('node:fs/promises');
    memory.clear();const backup=exportBackup();backup.data['devops-lab:personal'].notes['git-001']='PRIVATE';
    restoreBackup(backup);assert.equal(exportBackup().data['devops-lab:personal'].notes['git-001'],'PRIVATE');
    assert.equal(validateBackup(createDefaultState()).kind,'devops-lab-backup');
    assert.throws(()=>validateBackup({...backup,data:{...backup.data,foreign:{}}}));
    const original=localStorage.setItem;let calls=0;
    localStorage.setItem=(key,value)=>{if(++calls===2)throw new Error('quota');original(key,value);};
    assert.throws(()=>restoreBackup(backup),/восстановлены/);localStorage.setItem=original;
    const snapshot=publicSnapshot([],{}, {days:{}},backup.data['devops-lab:personal'],{achievements:[]});
    assert(!JSON.stringify(snapshot).includes('PRIVATE'));
    const schema=JSON.parse(await readFile(new URL('../content/public-schema.json',import.meta.url)));
    validateSchema(snapshot,schema);assert.throws(()=>validateSchema({...snapshot,notes:{}},schema));memory.clear();
});
