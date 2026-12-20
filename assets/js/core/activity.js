
import { getAllProgress } from "./progress.js";

export function dateKey(value = new Date()) {
    const date = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
    if (!Number.isFinite(date.getTime())) throw new Error('Неверная календарная дата');

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1)
        .padStart(2, "0");
    const day = String(date.getDate())
        .padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export function shiftDays(value, days) {
    const date = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
    if (!Number.isFinite(date.getTime())) throw new Error('Неверная календарная дата');

    date.setDate(date.getDate() + days);

    return date;
}

export function getAttempts(progress = getAllProgress()) {
    return Object.entries(progress)
        .flatMap(([taskId, task]) =>
            (task.attempts || []).map(attempt => ({
                ...attempt,
                taskId
            }))
        )
        .filter(attempt =>
            Number.isFinite(Date.parse(attempt.completedAt))
        )
        .sort((a, b) =>
            Date.parse(b.completedAt) -
            Date.parse(a.completedAt)
        );
}

export function getDailyActivity(attempts = getAttempts()) {
    const activity = new Map();

    for (const attempt of attempts) {
        const key = dateKey(attempt.completedAt);

        activity.set(
            key,
            (activity.get(key) || 0) + 1
        );
    }

    return activity;
}

export function getActivityLevel(count) {
    if (count === 0) return 0;
    if (count <= 2) return 1;
    if (count <= 4) return 2;
    if (count <= 7) return 3;

    return 4;
}

export function getCalendar(
    activity = getDailyActivity(),
    days = 365,
    now = new Date()
) {
    const end = new Date(now);
    end.setHours(0, 0, 0, 0);

    const start = shiftDays(end, -(days - 1));

    const offset = (start.getDay() + 6) % 7;
    const gridStart = shiftDays(start, -offset);

    const cells = [];

    for (
        let date = gridStart;
        date <= end;
        date = shiftDays(date, 1)
    ) {
        const key = dateKey(date);
        const outside = date < start;

        const count = outside
            ? 0
            : activity.get(key) || 0;

        cells.push({
            date: key,
            count,
            level: getActivityLevel(count),
            outside
        });
    }

    return cells;
}

export function getCurrentStreak(
    activity = getDailyActivity(),
    now = new Date()
) {
    let date = new Date(now);
    let streak = 0;

    // Сегодня ещё можно успеть выполнить задание.
    if (!activity.get(dateKey(date))) {
        date = shiftDays(date, -1);
    }

    while (activity.get(dateKey(date))) {
        streak++;
        date = shiftDays(date, -1);
    }

    return streak;
}

export function getLongestStreak(
    activity = getDailyActivity()
) {
    const dates = [...activity.keys()]
        .filter(key => activity.get(key) > 0)
        .sort();

    let longest = 0;
    let current = 0;
    let previous = null;

    for (const key of dates) {
        const date = new Date(`${key}T12:00:00`);

        const expected = previous
            ? dateKey(shiftDays(previous, 1))
            : null;

        current = key === expected
            ? current + 1
            : 1;

        longest = Math.max(longest, current);
        previous = date;
    }

    return longest;
}

export function getPeriodAttempts(
    days,
    attempts = getAttempts(),
    now = new Date()
) {
    const start = dateKey(
        shiftDays(now, -(days - 1))
    );

    const end = dateKey(now);

    return attempts.filter(attempt => {
        const key = dateKey(attempt.completedAt);

        return key >= start && key <= end;
    });
}
