import { reviewQueue } from './core/repetition.js';
import { loadState } from './core/storage.js';
import { el, safe, notify } from './core/dom.js';
import { loadPersonal } from './core/personal.js';
import { initTheme } from "./core/theme.js";

import { loadManifest, loadTasks } from "./core/content.js";

import { getStatistics } from "./core/progress.js";

import { renderDashboard, renderDailyWidget } from "./pages/dashboard.js";

function createTopicCard(topic, tasks) {
    const stats = getStatistics(tasks);

    const card = document.createElement("a");

    card.className = "card topic-card";
    card.href = `pages/practice.html?topic=${encodeURIComponent(topic.id)}`;

    const header = document.createElement("div");
    header.className = "topic-header";

    const icon = document.createElement("span");
    icon.className = "topic-icon";
    icon.textContent = topic.icon;

    const title = document.createElement("h3");
    title.textContent = topic.title;

    header.append(icon, title);

    const progress = document.createElement("div");
    progress.className = "progress-bar";

    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${stats.percentage}%`;

    progress.append(fill);

    const description = document.createElement("span");
    description.className = "muted";

    description.textContent = stats.total
        ? `${stats.completed} / ${stats.total} · ${stats.percentage}%`
        : "Практикум пока не опубликован";

    const target = document.createElement("span");
    target.className = "muted";
    target.textContent = `Цель: ${topic.target} заданий`;

    card.append(header, progress, description, target);

    return card;
}

function renderTopics(collections) {
    const grid = document.querySelector("#topics-grid");
    const count = document.querySelector("#topics-count");

    const cards = collections.map(({ topic, tasks }) =>
        createTopicCard(topic, tasks),
    );

    grid.replaceChildren(...cards);

    count.textContent = `${collections.length} направлений`;
}

async function init() {
    initTheme();

    try {
        const manifest = await loadManifest();

        const collections = await Promise.all(
            manifest.topics.map(async (topic) => ({
                topic,
                tasks: await loadTasks(topic.id),
            })),
        );

        function refresh() {
            let widget = document.getElementById('review-widget');
            if (!widget) { widget = el('a', 'card'); widget.id = 'review-widget'; widget.href = 'pages/review.html'; document.querySelector('.daily-widget').after(widget); }
            const queue = reviewQueue(collections.flatMap(c => c.tasks), loadState().tasks);
            widget.textContent = `Повторение: ${queue.filter(t => t.review.status === 'overdue').length} просрочено · ${queue.filter(t => t.review.status === 'today').length} сегодня`;
            widget.hidden = !loadPersonal().settings.showReview;
            renderTopics(collections);
            renderDashboard(collections);
            renderDailyWidget(collections);
        }

        refresh();
        setInterval(safe(refresh), 60000);
        window.addEventListener("focus", safe(refresh));

        window.addEventListener("storage", (event) => {
            if (event.key === "devops-lab:progress" || event.key === "devops-lab:daily" || event.key === "devops-lab:personal" || event.key === null) {
                safe(refresh)();
            }
        });

        window.addEventListener("pageshow", (event) => {
            if (event.persisted) {
                safe(refresh)();
            }
        });
    } catch (error) {
        notify(error.message);

        document.querySelector("#topics-grid").textContent =
            "Не удалось загрузить каталог практикумов.";
    }


}

if (location.hostname.endsWith('.github.io') && new URLSearchParams(location.search).get('mode') !== 'personal') {
    location.replace(new URL('pages/portfolio.html', location.href));
} else init();
