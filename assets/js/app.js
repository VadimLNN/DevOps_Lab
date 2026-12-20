
import { initTheme } from "./core/theme.js";

const manifestUrl = new URL(
    "../../content/manifest.json",
    import.meta.url
);

async function loadManifest() {
    const response = await fetch(manifestUrl);

    if (!response.ok) {
        throw new Error(
            `Manifest loading failed: ${response.status}`
        );
    }

    return response.json();
}

function createTopicCard(topic) {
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
    fill.style.width = "0%";

    progress.append(fill);

    const description = document.createElement("span");
    description.className = "muted";
    description.textContent = `Цель: ${topic.target} заданий`;

    card.append(header, progress, description);

    return card;
}

function renderTopics(topics) {
    const grid = document.querySelector("#topics-grid");
    const count = document.querySelector("#topics-count");

    const cards = topics.map(createTopicCard);

    grid.replaceChildren(...cards);

    count.textContent = `${topics.length} направлений`;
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

        renderTopics(manifest.topics);
    } catch (error) {
        console.error(error);

        document.querySelector("#topics-grid").textContent =
            "Не удалось загрузить каталог практикумов.";
    }
}

init();
