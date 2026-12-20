import { validateDaily } from './backup.js';
import { loadPersonal } from './personal.js';
import { repetition } from './repetition.js';

import { loadManifest, loadTasks } from "./content.js";
import { getAllProgress } from "./progress.js";
import { dateKey } from "./activity.js";

const STORAGE_KEY = "devops-lab:daily";
const SCHEMA_VERSION = 1;

export const DAILY_TARGET = 10;

const CHALLENGE_LEVELS = new Set([
    "advanced",
    "expert",
    "master"
]);

function loadDailyState() {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
        return {
            version: SCHEMA_VERSION,
            days: {}
        };
    }

    return validateDaily(JSON.parse(raw));
}

function saveDailyState(state) {
    validateDaily(state);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { throw new Error('Не удалось сохранить подборку: хранилище недоступно или заполнено.', {cause:error}); }
}

export async function loadTaskCatalog() {
    const manifest = await loadManifest();

    const collections = await Promise.all(
        manifest.topics.map(async topic => ({
            topic,
            tasks: await loadTasks(topic.id)
        }))
    );

    return collections.flatMap(({ topic, tasks }) =>
        tasks.map(task => ({
            ...task,
            topicId: topic.id,
            topicTitle: topic.title,
            topicIcon: topic.icon
        }))
    );
}

function hashString(value) {
    let hash = 2166136261;

    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}

function stableOrder(tasks, seed) {
    return [...tasks].sort((a, b) => {
        const first = hashString(`${seed}:${a.id}`);
        const second = hashString(`${seed}:${b.id}`);

        return first - second ||
            a.id.localeCompare(b.id);
    });
}

function getLastAttempt(progress, taskId) {
    return progress[taskId]?.attempts?.at(-1)
        ?? null;
}


export function generateDaily(
    tasks,
    progress,
    now = new Date(),
    target = DAILY_TARGET,
    shares = [50, 30, 20]
) {
    if (!Number.isInteger(target) || target < 1 || target > 100 || !Array.isArray(shares) || shares.length !== 3 || !shares.every(n => Number.isInteger(n) && n >= 0 && n <= 100) || shares.reduce((a,b) => a+b,0) !== 100) {
        throw new Error("Invalid daily target");
    }

    const date = dateKey(now);
    const selected = new Set();
    const items = [];

    const topicCounts = new Map();

    const newLimit = Math.floor(target * shares[0] / 100);
    const reviewLimit = Math.floor(target * shares[1] / 100);
    const challengeLimit =
        target - newLimit - reviewLimit;

    const ordered = stableOrder(tasks, date);

    const newTasks = ordered.filter(task =>
        !getLastAttempt(progress, task.id) &&
        !CHALLENGE_LEVELS.has(task.difficulty)
    );

    const reviews = new Map(ordered.map(task => [task.id, repetition(progress[task.id]?.attempts, now)]));
    const reviewTasks = ordered
        .filter(task =>
            ['overdue', 'today'].includes(reviews.get(task.id).status)
        )
        .sort((a, b) =>
            reviews.get(a.id).due.localeCompare(reviews.get(b.id).due) ||
            reviews.get(a.id).level - reviews.get(b.id).level
        );

    const challengeTasks = ordered.filter(task =>
        CHALLENGE_LEVELS.has(task.difficulty) &&
        !getLastAttempt(progress, task.id)
    );

    function take(pool, limit, category) {
        for (
            let i = 0;
            i < limit && items.length < target;
            i++
        ) {
            const available = pool.filter(task =>
                !selected.has(task.id)
            );

            if (!available.length) break;

            // Приоритет менее представленных технологий.
            if (category !== "review") available.sort((a, b) =>
                (topicCounts.get(a.topicId) || 0) -
                (topicCounts.get(b.topicId) || 0)
            );

            const task = available[0];

            selected.add(task.id);

            topicCounts.set(
                task.topicId,
                (topicCounts.get(task.topicId) || 0) + 1
            );

            items.push({
                taskId: task.id,
                topicId: task.topicId,
                category
            });
        }
    }

    take(newTasks, newLimit, "new");
    take(reviewTasks, reviewLimit, "review");
    take(challengeTasks, challengeLimit, "challenge");

    // Сначала просроченные повторения, затем новые задания.
    take(reviewTasks, target - items.length, "review");
    take(newTasks, target - items.length, "new");
    take(challengeTasks, target - items.length, "challenge");

    return {
        date,
        createdAt: now.toISOString(),
        target,
        items
    };
}

export async function getDaily(
    now = new Date(),
    catalog = null
) {
    const date = dateKey(now);
    const state = loadDailyState();

    if (state.days[date]) {
        return state.days[date];
    }

    const tasks = catalog ?? await loadTaskCatalog();

    // Повторная проверка после асинхронной загрузки.
    const latestState = loadDailyState();

    if (latestState.days[date]) {
        return latestState.days[date];
    }

    const settings = loadPersonal().settings;
    const eligible = tasks.filter(task => (!settings.topics.length || settings.topics.includes(task.topicId)) && (!settings.difficulties.length || settings.difficulties.includes(task.difficulty)));
    const daily = generateDaily(
        eligible,
        getAllProgress(),
        now,
        settings.dailyTarget,
        settings.shares
    );

    latestState.days[date] = daily;

    saveDailyState(latestState);

    return daily;
}

export function isDailyItemCompleted(
    item,
    date,
    progress = getAllProgress()
) {
    const attempts =
        progress[item.taskId]?.attempts || [];

    return attempts.some(attempt =>
        dateKey(attempt.completedAt) === date
    );
}

export function getDailyStatistics(
    daily,
    progress = getAllProgress()
) {
    const completed = daily.items.filter(item =>
        isDailyItemCompleted(
            item,
            daily.date,
            progress
        )
    ).length;

    const total = daily.items.length;

    return {
        total,
        completed,
        remaining: total - completed,

        percentage: total
            ? Math.round(completed / total * 100)
            : 0,

        finished: total > 0 && completed === total
    };
}

export function getDailyHistory() {
    const state = loadDailyState();

    return Object.values(state.days)
        .sort((a, b) => b.date.localeCompare(a.date));
}
