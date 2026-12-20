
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

    const state = JSON.parse(raw);

    if (
        state.version !== SCHEMA_VERSION ||
        !state.days ||
        typeof state.days !== "object" ||
        Array.isArray(state.days)
    ) {
        throw new Error("Invalid daily tasks storage");
    }

    return state;
}

function saveDailyState(state) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state)
    );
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

function reviewPriority(task, progress, now) {
    const attempt = getLastAttempt(
        progress,
        task.id
    );

    if (!attempt) return 0;

    const elapsedDays = Math.max(
        0,
        (now.getTime() -
            Date.parse(attempt.completedAt)) /
            86400000
    );

    const ratingWeight = 6 - attempt.rating;

    const helpWeight =
        (attempt.hintsUsed ? 2 : 0) +
        (attempt.solutionUsed ? 4 : 0);

    return ratingWeight * 3 +
        helpWeight +
        Math.min(elapsedDays, 30);
}

export function generateDaily(
    tasks,
    progress,
    now = new Date(),
    target = DAILY_TARGET
) {
    if (!Number.isInteger(target) || target < 1) {
        throw new Error("Invalid daily target");
    }

    const date = dateKey(now);
    const selected = new Set();
    const items = [];

    const topicCounts = new Map();

    const newLimit = Math.floor(target * 0.5);
    const reviewLimit = Math.floor(target * 0.3);
    const challengeLimit =
        target - newLimit - reviewLimit;

    const ordered = stableOrder(tasks, date);

    const newTasks = ordered.filter(task =>
        !getLastAttempt(progress, task.id) &&
        !CHALLENGE_LEVELS.has(task.difficulty)
    );

    const reviewTasks = ordered
        .filter(task =>
            getLastAttempt(progress, task.id)
        )
        .sort((a, b) =>
            reviewPriority(b, progress, now) -
            reviewPriority(a, progress, now)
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
            available.sort((a, b) =>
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

    // Заполнение свободных мест.
    take(newTasks, target - items.length, "new");
    take(challengeTasks, target - items.length, "challenge");
    take(reviewTasks, target - items.length, "review");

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

    const daily = generateDaily(
        tasks,
        getAllProgress(),
        now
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
