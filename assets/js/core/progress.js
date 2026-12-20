
import {
    loadState,
    updateState
} from "./storage.js";

function createTaskProgress() {
    return {
        status: "not_started",
        criteria: [],
        hintsUsed: false,
        solutionUsed: false,
        startedAt: null,
        completedAt: null,
        attempts: []
    };
}

export function getTaskProgress(taskId) {
    const state = loadState();

    return state.tasks[taskId] ?? createTaskProgress();
}

function updateTask(taskId, updater) {
    const state = updateState(state => {
        const progress = state.tasks[taskId]
            ?? createTaskProgress();

        updater(progress);

        state.tasks[taskId] = progress;
    });

    return state.tasks[taskId];
}

function startTask(progress) {
    if (progress.status === "not_started") {
        progress.status = "in_progress";
        progress.startedAt = new Date().toISOString();
    }
}

export function setCriterion(taskId, index, checked) {
    return updateTask(taskId, progress => {
        if (progress.status === "completed") {
            return;
        }

        startTask(progress);
        progress.criteria[index] = Boolean(checked);
    });
}

export function markHintUsed(taskId) {
    return updateTask(taskId, progress => {
        if (progress.status === "completed") return;

        startTask(progress);
        progress.hintsUsed = true;
    });
}

export function markSolutionUsed(taskId) {
    return updateTask(taskId, progress => {
        if (progress.status === "completed") return;

        startTask(progress);
        progress.solutionUsed = true;
    });
}

export function completeTask(task, rating) {
    if (!Number.isInteger(rating) ||
        rating < 1 || rating > 5) {
        throw new Error("Invalid rating");
    }

    return updateTask(task.id, progress => {
        if (progress.status === "completed") {
            return;
        }

        const criteriaCompleted = (task.criteria || [])
            .every((_, index) =>
                progress.criteria[index] === true
            );

        if (!criteriaCompleted) {
            throw new Error("Incomplete criteria");
        }

        startTask(progress);

        const completedAt = new Date().toISOString();

        progress.status = "completed";
        progress.completedAt = completedAt;

        progress.attempts.push({
            completedAt,
            rating,
            hintsUsed: progress.hintsUsed,
            solutionUsed: progress.solutionUsed
        });
    });
}

export function restartTask(taskId) {
    return updateTask(taskId, progress => {
        progress.status = "in_progress";
        progress.criteria = [];
        progress.hintsUsed = false;
        progress.solutionUsed = false;
        progress.startedAt = new Date().toISOString();
        progress.completedAt = null;
    });
}

export function getAllProgress() {
    return loadState().tasks;
}

export function getStatistics(tasks) {
    const progress = getAllProgress();

    const completed = tasks.filter(task =>
        progress[task.id]?.attempts.length > 0
    ).length;

    const inProgress = tasks.filter(task =>
        progress[task.id]?.status === "in_progress"
    ).length;

    const total = tasks.length;

    return {
        total,
        completed,
        inProgress,
        percentage: total
            ? Math.round(completed / total * 100)
            : 0
    };
}
