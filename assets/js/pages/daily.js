
import { initTheme } from "../core/theme.js";

import {
    getDaily,
    getDailyStatistics,
    getDailyHistory,
    loadTaskCatalog,
    isDailyItemCompleted
} from "../core/daily.js";

import { getAllProgress } from "../core/progress.js";
import { dateKey } from "../core/activity.js";

const CATEGORIES = {
    new: {
        title: "Новые задания",
        description: "Изучение и закрепление новых навыков"
    },
    review: {
        title: "Повторение",
        description: "Закрепление ранее изученного"
    },
    challenge: {
        title: "Challenge",
        description: "Задачи повышенной сложности"
    }
};

const formatter = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
});

let catalog = [];
let daily = null;

function el(tag, className = "", text = "") {
    const node = document.createElement(tag);

    node.className = className;
    node.textContent = text;

    return node;
}

function setText(id, value) {
    const node = document.getElementById(id);

    if (node) {
        node.textContent = value;
    }
}

function renderStatistics(progress) {
    const stats = getDailyStatistics(
        daily,
        progress
    );

    setText("daily-total", stats.total);
    setText("daily-completed", stats.completed);
    setText("daily-remaining", stats.remaining);
    setText("daily-percentage", `${stats.percentage}%`);

    setText(
        "daily-progress-label",
        `${stats.completed} / ${stats.total}`
    );

    document.getElementById("daily-progress-fill")
        .style.width = `${stats.percentage}%`;

    let message;

    if (!stats.total) {
        message = "Пока нет опубликованных заданий.";
    } else if (stats.finished) {
        message = "Все задания дня выполнены.";
    } else {
        message = `Осталось заданий: ${stats.remaining}`;
    }

    if (stats.total < daily.target && stats.total > 0) {
        message +=
            ` · Доступно меньше ${daily.target} заданий.`;
    }

    setText("daily-message", message);
}

function createTaskCard(item, task, progress) {
    const completed = isDailyItemCompleted(
        item,
        daily.date,
        progress
    );

    const card = el("article", "card daily-task");

    if (completed) {
        card.classList.add("completed");
    }

    const icon = el(
        "span",
        "daily-task-icon",
        task.topicIcon || ">_"
    );

    const info = el("div", "daily-task-info");

    const title = el(
        "span",
        "daily-task-title",
        task.title
    );

    const meta = el("div", "daily-task-meta");

    const difficulty = el(
        "span",
        "daily-difficulty",
        task.difficulty
    );

    difficulty.dataset.level = task.difficulty;

    meta.append(
        el("span", "", task.topicTitle),
        difficulty,
        el("span", "", `~${task.estimatedMinutes} мин`)
    );

    info.append(title, meta);

    const link = el(
        "a",
        "button daily-task-action",
        completed ? "Открыть" : "Перейти к заданию"
    );

    link.href =
        `practice.html?topic=${encodeURIComponent(item.topicId)}` +
        `#${encodeURIComponent(item.taskId)}`;

    card.append(icon, info);

    if (completed) {
        card.append(
            el(
                "span",
                "daily-task-status",
                "✓ Выполнено"
            )
        );
    }

    card.append(link);

    return card;
}

function renderTasks(progress) {
    const container = document.getElementById(
        "daily-list"
    );

    const taskIndex = new Map(
        catalog.map(task => [task.id, task])
    );

    const fragment = document.createDocumentFragment();

    for (
        const [category, config]
        of Object.entries(CATEGORIES)
    ) {
        const items = daily.items.filter(item =>
            item.category === category
        );

        if (!items.length) continue;

        const group = el("section", "daily-group");

        group.dataset.category = category;

        const header = el(
            "div",
            "daily-group-heading"
        );

        const marker = el(
            "span",
            "daily-category-marker"
        );

        const completed = items.filter(item =>
            isDailyItemCompleted(
                item,
                daily.date,
                progress
            )
        ).length;

        header.append(
            marker,
            el("h2", "", config.title),
            el(
                "span",
                "muted",
                `${completed} / ${items.length}`
            )
        );

        group.append(
            header,
            el("p", "muted", config.description)
        );

        for (const item of items) {
            const task = taskIndex.get(item.taskId);

            if (!task) {
                group.append(
                    el(
                        "div",
                        "card muted",
                        `Задание недоступно: ${item.taskId}`
                    )
                );

                continue;
            }

            group.append(
                createTaskCard(item, task, progress)
            );
        }

        fragment.append(group);
    }

    if (!daily.items.length) {
        fragment.append(
            el(
                "div",
                "card daily-empty",
                "Нет заданий для ежедневной подборки."
            )
        );
    }

    container.replaceChildren(fragment);
}

function renderHistory(progress) {
    const container = document.getElementById(
        "daily-history-list"
    );

    const history = getDailyHistory()
        .filter(item => item.date !== daily.date)
        .slice(0, 14);

    if (!history.length) {
        container.replaceChildren(
            el(
                "p",
                "daily-empty",
                "История пока пуста."
            )
        );

        return;
    }

    const rows = history.map(day => {
        const stats = getDailyStatistics(
            day,
            progress
        );

        const row = el(
            "div",
            "daily-history-item"
        );

        const date = el(
            "span",
            "daily-history-date",
            day.date
        );

        const bar = el("div", "progress-bar");
        const fill = el("div", "progress-fill");

        fill.style.width = `${stats.percentage}%`;

        bar.append(fill);

        const result = el(
            "span",
            "daily-history-result",
            `${stats.completed}/${stats.total}`
        );

        row.append(date, bar, result);

        return row;
    });

    container.replaceChildren(...rows);
}

async function refresh() {
    const now = new Date();

    if (!daily || daily.date !== dateKey(now)) {
        daily = await getDaily(now, catalog);
    }

    const progress = getAllProgress();

    setText(
        "daily-date",
        formatter.format(
            new Date(`${daily.date}T12:00:00`)
        )
    );

    renderStatistics(progress);
    renderTasks(progress);
    renderHistory(progress);
}

async function safeRefresh() {
    try {
        await refresh();
    } catch (error) {
        console.error(error);

        setText(
            "daily-list",
            "Не удалось загрузить задания дня."
        );
    }
}

async function init() {
    initTheme();

    try {
        catalog = await loadTaskCatalog();

        await refresh();

        window.addEventListener("pageshow", safeRefresh);

        window.addEventListener("storage", event => {
            if (
                event.key === "devops-lab:progress" ||
                event.key === "devops-lab:daily" ||
                event.key === null
            ) {
                safeRefresh();
            }
        });

        document.addEventListener(
            "visibilitychange",
            () => {
                if (!document.hidden) {
                    safeRefresh();
                }
            }
        );

        // Обновление при смене календарного дня.
        setInterval(() => {
            if (daily.date !== dateKey()) {
                safeRefresh();
            }
        }, 60000);

    } catch (error) {
        console.error(error);

        setText(
            "daily-list",
            "Ошибка инициализации ежедневных заданий."
        );
    }
}

init();
