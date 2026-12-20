import { dateKey, shiftDays } from './activity.js';

export const LEVELS = ['Не закреплено', 'Знакомство', 'Закрепление', 'Уверенное владение', 'Освоено'];
export const INTERVALS = [1, 3, 7, 14, 30];

export function repetition(attempts = [], now = new Date()) {
    let level = null;
    let due = null;
    let successfulReviews = 0;
    const ordered = attempts.filter(a => Number.isFinite(Date.parse(a.completedAt)))
        .slice().sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt));
    for (const attempt of ordered) {
        const day = dateKey(attempt.completedAt);
        const eligible = due === null || day >= due;
        const failed = attempt.solutionUsed || attempt.rating <= 2;
        const independent = !attempt.hintsUsed && !attempt.solutionUsed;
        if (due && eligible && independent && attempt.rating >= 4) successfulReviews++;
        level ??= 0;
        if (attempt.solutionUsed || attempt.rating === 1) level = 0;
        else if (attempt.rating === 2) level = Math.max(0, level - 1);
        else if (attempt.rating >= 4 && independent && eligible) level = Math.min(4, level + 1);
        if (eligible || failed) due = dateKey(shiftDays(`${day}T12:00:00`, INTERVALS[level]));
    }
    const today = dateKey(now);
    // UTC используется только для расстояния между календарными датами, независимо от DST.
    const overdueDays = due ? Math.max(0, Math.round((Date.parse(today) - Date.parse(due)) / 86400000)) : 0;
    return { level, due, overdueDays, successfulReviews,
        status: !due ? 'unseen' : due < today ? 'overdue' : due === today ? 'today' : 'future' };
}

export function reviewQueue(tasks, progress, now = new Date()) {
    return tasks.map(task => ({ ...task, review: repetition(progress[task.id]?.attempts, now) }))
        .filter(task => task.review.due)
        .sort((a, b) => a.review.due.localeCompare(b.review.due) || a.review.level - b.review.level || a.id.localeCompare(b.id));
}

export function reviewForecast(queue, now = new Date()) {
    return Array.from({ length: 7 }, (_, index) => {
        const date = dateKey(shiftDays(now, index));
        return { date, count: queue.filter(t => index === 0 ? t.review.due <= date : t.review.due === date).length };
    });
}
