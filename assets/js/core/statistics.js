
import { getAllProgress } from "./progress.js";

import {
    getAttempts,
    getDailyActivity,
    getCurrentStreak,
    getLongestStreak,
    getPeriodAttempts
} from "./activity.js";

export const DIFFICULTIES = [
    "beginner",
    "intermediate",
    "advanced",
    "expert",
    "master"
];

function percentage(value, total) {
    return total
        ? Math.round(value / total * 100)
        : 0;
}

export function getDifficultyStatistics(tasks, progress) {
    return DIFFICULTIES.map(difficulty => {
        const collection = tasks.filter(task =>
            task.difficulty === difficulty
        );

        const completed = collection.filter(task =>
            (progress[task.id]?.attempts?.length || 0) > 0
        ).length;

        return {
            difficulty,
            total: collection.length,
            completed,
            percentage: percentage(
                completed,
                collection.length
            )
        };
    });
}

export function getDashboardStatistics(
    collections,
    progress = getAllProgress()
) {
    const tasks = collections.flatMap(
        ({ topic, tasks }) =>
            tasks.map(task => ({
                ...task,
                topicId: topic.id,
                topicTitle: topic.title
            }))
    );

    const taskIndex = new Map(
        tasks.map(task => [task.id, task])
    );

    const attempts = getAttempts(progress);
    const activity = getDailyActivity(attempts);

    const completed = tasks.filter(task =>
        (progress[task.id]?.attempts?.length || 0) > 0
    ).length;

    const inProgress = tasks.filter(task =>
        progress[task.id]?.status === "in_progress"
    ).length;

    const independent = attempts.filter(attempt =>
        !attempt.hintsUsed && !attempt.solutionUsed
    ).length;

    const ratings = attempts
        .map(attempt => attempt.rating)
        .filter(rating =>
            Number.isInteger(rating) &&
            rating >= 1 &&
            rating <= 5
        );

    const averageRating = ratings.length
        ? ratings.reduce((sum, value) =>
            sum + value, 0
        ) / ratings.length
        : null;

    return {
        total: tasks.length,
        completed,
        inProgress,

        percentage: percentage(
            completed,
            tasks.length
        ),

        attempts: attempts.length,
        activeDays: activity.size,

        currentStreak: getCurrentStreak(activity),
        longestStreak: getLongestStreak(activity),

        week: getPeriodAttempts(7, attempts).length,
        month: getPeriodAttempts(30, attempts).length,
        year: getPeriodAttempts(365, attempts).length,

        independentPercentage: attempts.length
            ? percentage(independent, attempts.length)
            : null,

        averageRating,

        difficulties: getDifficultyStatistics(
            tasks,
            progress
        ),

        recent: attempts.slice(0, 10).map(attempt => ({
            ...attempt,
            task: taskIndex.get(attempt.taskId) || null
        })),

        activity
    };
}
