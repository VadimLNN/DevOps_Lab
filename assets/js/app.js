
import { initTheme } from "./core/theme.js";

import {
    loadManifest,
    loadTasks
} from "./core/content.js";

import {
    getStatistics
} from "./core/progress.js";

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

    card.append(
        header,
        progress,
        description,
        target
    );

    return card;
}

function renderTopics(collections) {
    const grid = document.querySelector("#topics-grid");
    const count = document.querySelector("#topics-count");

    const cards = collections.map(({ topic, tasks }) =>
        createTopicCard(topic, tasks)
    );

    grid.replaceChildren(...cards);

    count.textContent =
        `${collections.length} направлений`;
}

function renderStatistics(tasks) {
    const stats = getStatistics(tasks);

    document.querySelector("#stat-completed")
        .textContent = stats.completed;

    document.querySelector("#stat-progress")
        .textContent = `${stats.percentage}%`;
}

function renderActivity() {
    const grid = document.querySelector("#activity-grid");
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < 53 * 7; i++) {
        const cell = document.createElement("div");

        cell.className = "activity-cell";
        cell.dataset.level = "0";

        fragment.append(cell);
    }

    grid.replaceChildren(fragment);
}

async function init() {
    initTheme();
    renderActivity();

    try {
        const manifest = await loadManifest();

        const collections = await Promise.all(
            manifest.topics.map(async topic => ({
                topic,
                tasks: await loadTasks(topic.id)
            }))
        );

        const allTasks = collections.flatMap(
            collection => collection.tasks
        );

        renderTopics(collections);
        renderStatistics(allTasks);
    } catch (error) {
        console.error(error);

        document.querySelector("#topics-grid").textContent =
            "Не удалось загрузить каталог практикумов.";
    }
}

init();
