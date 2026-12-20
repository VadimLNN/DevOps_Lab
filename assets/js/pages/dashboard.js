import { getCalendar } from "../core/activity.js";

import { getDashboardStatistics } from "../core/statistics.js";

import { getDaily, getDailyStatistics } from "../core/daily.js";

const MONTHS = [
    "Янв",
    "Фев",
    "Мар",
    "Апр",
    "Май",
    "Июн",
    "Июл",
    "Авг",
    "Сен",
    "Окт",
    "Ноя",
    "Дек",
];

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
});

function el(tag, className = "", text = "") {
    const node = document.createElement(tag);

    node.className = className;
    node.textContent = text;

    return node;
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

function renderMetrics(stats) {
    const values = {
        "stat-completed": stats.completed,
        "stat-active-days": stats.activeDays,
        "stat-streak": stats.currentStreak,
        "stat-progress": `${stats.percentage}%`,
        "stat-week": stats.week,
        "stat-month": stats.month,
        "stat-year": stats.year,
        "stat-attempts": stats.attempts,
        "stat-in-progress": stats.inProgress,
        "stat-longest-streak": stats.longestStreak,

        "stat-average-rating":
            stats.averageRating === null
                ? "—"
                : `${stats.averageRating.toFixed(1)} / 5`,

        "stat-independence":
            stats.independentPercentage === null
                ? "—"
                : `${stats.independentPercentage}%`,

        "activity-summary": `Попыток за год: ${stats.year}`,
    };

    for (const [id, value] of Object.entries(values)) {
        setText(id, value);
    }
}

function renderCalendar(activity) {
    const grid = document.getElementById("activity-grid");
    const months = document.getElementById("activity-months");

    const cells = getCalendar(activity);

    const fragment = document.createDocumentFragment();
    const monthFragment = document.createDocumentFragment();

    let previousMonth = null;
    let previousColumn = -Infinity;

    cells.forEach((cell, index) => {
        const node = el("div", "activity-cell");

        node.dataset.level = cell.level;
        node.dataset.date = cell.date;

        if (cell.outside) {
            node.classList.add("outside");
        } else {
            const date = new Date(`${cell.date}T12:00:00`);

            const label =
                `${dateFormatter.format(date)} — ` + `попыток: ${cell.count}`;

            node.title = label;
            node.setAttribute("aria-label", label);
            node.setAttribute("role", "img");

            const month = date.getMonth();
            const column = Math.floor(index / 7);

            if (month !== previousMonth && column - previousColumn >= 3) {
                const monthLabel = el("span", "activity-month", MONTHS[month]);

                monthLabel.style.left = `${column * 14}px`;

                monthFragment.append(monthLabel);

                previousMonth = month;
                previousColumn = column;
            }
        }

        fragment.append(node);
    });

    grid.replaceChildren(fragment);
    months.replaceChildren(monthFragment);
}

function renderDifficulties(difficulties) {
    const container = document.getElementById("difficulty-statistics");

    const rows = difficulties.map((item) => {
        const row = el("div", "difficulty-row");

        row.dataset.difficulty = item.difficulty;

        const header = el("div", "difficulty-header");

        const title =
            item.difficulty[0].toUpperCase() + item.difficulty.slice(1);

        header.append(
            el("span", "", title),
            el("span", "muted", `${item.completed} / ${item.total}`),
        );

        const bar = el("div", "progress-bar");
        const fill = el("div", "progress-fill");

        fill.style.width = `${item.percentage}%`;

        bar.append(fill);

        row.append(header, bar);

        return row;
    });

    container.replaceChildren(...rows);
}

function renderRecent(attempts) {
    const container = document.getElementById("recent-activity");

    if (!attempts.length) {
        container.replaceChildren(
            el("p", "dashboard-empty", "Пока нет выполненных заданий."),
        );

        return;
    }

    const items = attempts.map((attempt) => {
        const row = el("div", "recent-item");
        const info = el("div", "recent-info");

        const icon = el("span", "recent-icon", "✓");

        let title;

        if (attempt.task) {
            title = el("a", "recent-title", attempt.task.title);

            title.href =
                "pages/practice.html?topic=" +
                encodeURIComponent(attempt.task.topicId) +
                "#" +
                encodeURIComponent(attempt.taskId);
        } else {
            title = el("span", "recent-title", attempt.taskId);
        }

        const meta = el(
            "span",
            "recent-meta",
            [
                attempt.task?.topicTitle || "Архив",
                timeFormatter.format(new Date(attempt.completedAt)),
            ].join(" · "),
        );

        const rating = el("span", "recent-rating", `${attempt.rating}/5`);

        info.append(title, meta);
        row.append(icon, info, rating);

        return row;
    });

    container.replaceChildren(...items);
}

export function renderDashboard(collections) {
    const stats = getDashboardStatistics(collections);

    renderMetrics(stats);
    renderCalendar(stats.activity);
    renderDifficulties(stats.difficulties);
    renderRecent(stats.recent);
}

export async function renderDailyWidget(collections) {
    try {
        const catalog = collections.flatMap(({ topic, tasks }) =>
            tasks.map((task) => ({
                ...task,
                topicId: topic.id,
                topicTitle: topic.title,
                topicIcon: topic.icon,
            })),
        );

        const daily = await getDaily(new Date(), catalog);

        const stats = getDailyStatistics(daily);

        setText("daily-widget-count", `${stats.completed} / ${stats.total}`);

        setText("daily-widget-percentage", `${stats.percentage}%`);

        document.getElementById("daily-widget-fill").style.width =
            `${stats.percentage}%`;

        setText(
            "daily-widget-message",
            !stats.total
                ? "Нет опубликованных заданий."
                : stats.finished
                  ? "Ежедневная цель выполнена."
                  : `Осталось заданий: ${stats.remaining}`,
        );
    } catch (error) {
        console.error(error);

        setText("daily-widget-message", "Не удалось загрузить подборку.");
    }
}
