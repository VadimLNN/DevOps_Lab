import { initTheme } from "../core/theme.js";

import {
    loadManifest,
    loadTopic,
    loadTasks
} from "../core/content.js";

import {
    getTaskProgress,
    setCriterion,
    markHintUsed,
    markSolutionUsed,
    completeTask,
    restartTask
} from "../core/progress.js";

const DIFFICULTIES = {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    expert: "Expert",
    master: "Master"
};

const TYPES = {
    practice: "Практика",
    troubleshooting: "Troubleshooting",
    project: "Проект",
    interview: "Собеседование",
    command: "CLI Trainer"
};

const topicId = new URLSearchParams(
    location.search
).get("topic");

const elements = {
    title: document.querySelector("#topic-title"),
    description: document.querySelector("#topic-description"),
    navigation: document.querySelector("#topic-navigation"),
    search: document.querySelector("#task-search"),
    difficulty: document.querySelector("#difficulty-filter"),
    type: document.querySelector("#type-filter"),
    count: document.querySelector("#tasks-count"),
    list: document.querySelector("#tasks-list")
};

let tasks = [];
const taskCards = new Map();

function el(tag, className = "", text = "") {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text) {
        node.textContent = text;
    }

    return node;
}

function createList(items) {
    const list = el("ul");

    for (const item of items) {
        list.append(el("li", "", item));
    }

    return list;
}

function createSection(title, content) {
    const section = el("section", "task-section");

    section.append(
        el("h3", "", title),
        content
    );

    return section;
}

function createDetails(title, content) {
    const details = el("details", "task-details");
    const body = el("div", "details-body");

    body.append(content);

    details.append(
        el("summary", "", title),
        body
    );

    return details;
}

function createCodeBlock(block) {
    const wrapper = el("div", "code-block");
    const header = el("div", "code-header");

    const language = el(
        "span",
        "muted",
        block.language || "text"
    );

    const button = el(
        "button",
        "button",
        "Копировать"
    );

    button.type = "button";

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(
                block.content
            );

            button.textContent = "Скопировано";

            setTimeout(() => {
                button.textContent = "Копировать";
            }, 1500);
        } catch (error) {
            console.error(error);
            button.textContent = "Ошибка копирования";
        }
    });

    const pre = el("pre");
    const code = el("code", "", block.content);

    pre.append(code);
    header.append(language, button);
    wrapper.append(header, pre);

    return wrapper;
}

function createSolution(blocks) {
    const fragment = document.createDocumentFragment();

    for (const block of blocks) {
        if (block.type === "code") {
            fragment.append(createCodeBlock(block));
        } else {
            fragment.append(
                el("p", "", block.content)
            );
        }
    }

    return fragment;
}

function createCriteria(task) {
    const list = el("div", "criteria-list");
    const progress = getTaskProgress(task.id);

    task.criteria.forEach((item, index) => {
        const label = el("label", "criterion");
        const checkbox = el("input");

        checkbox.type = "checkbox";
        checkbox.checked = progress.criteria[index] === true;
        checkbox.disabled = progress.status === "completed";

        checkbox.addEventListener("change", () => {
            setCriterion(
                task.id,
                index,
                checkbox.checked
            );

            refreshTaskCard(task);
        });

        label.append(
            checkbox,
            el("span", "", item)
        );

        list.append(label);
    });

    return list;
}

function createResources(resources) {
    const list = el("ul");

    for (const resource of resources) {
        let url;

        try {
            url = new URL(resource.url);
        } catch {
            continue;
        }

        if (!["http:", "https:"].includes(url.protocol)) {
            continue;
        }

        const item = el("li");
        const link = el("a", "", resource.title);

        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        item.append(link);
        list.append(item);
    }

    return list;
}

function createTaskCard(task) {
    const card = el("article", "card task-card");

    card.id = task.id;

    const progress = getTaskProgress(task.id);

    card.dataset.status = progress.status;

    const header = el("header", "task-header");
    const heading = el("div");

    heading.append(
        el("span", "task-id", task.id.toUpperCase()),
        el("h2", "", task.title)
    );

    const meta = el("div", "task-meta");

    const difficulty = el(
        "span",
        "task-badge",
        DIFFICULTIES[task.difficulty] || task.difficulty
    );

    difficulty.dataset.difficulty = task.difficulty;

    meta.append(
        difficulty,
        el("span", "task-badge", TYPES[task.type]),
        el("span", "muted", `~${task.estimatedMinutes} мин`)
    );

    const statusLabels = {
    not_started: "Не начато",
    in_progress: "В процессе",
    completed: "Выполнено"
};

const status = el(
    "span",
    "task-status",
    statusLabels[progress.status]
);

status.dataset.status = progress.status;

meta.append(status);  

  header.append(heading, meta);

    const tags = el("div", "task-tags");

    for (const tag of task.tags || []) {
        tags.append(el("span", "tag", tag));
    }

    card.append(
        header,
        tags,
        createSection(
            "Условие",
            el("p", "", task.description)
        )
    );

    if (task.requirements?.length) {
        card.append(
            createSection(
                "Предварительные требования",
                createList(task.requirements)
            )
        );
    }

    if (task.criteria?.length) {
        card.append(
            createSection(
                "Критерии выполнения",
                createCriteria(task)
            )
        );
    }

    if (task.hints?.length) {
        const details = createDetails(
          "Подсказки",
          createList(task.hints)
        );

        details.addEventListener("toggle", () => {
          if (details.open) {
            markHintUsed(task.id);
            refreshTaskCard(task);
          }
        });

        card.append(details);
    }

    if (task.solution?.length) {
    const details = createDetails(
        "Решение и объяснение",
        createSolution(task.solution)
    );

    details.addEventListener("toggle", () => {
        if (details.open) {
            markSolutionUsed(task.id);
            refreshTaskCard(task);
        }
    });

    card.append(details);
    }

    if (task.resources?.length) {
        card.append(
            createDetails(
                "Документация",
                createResources(task.resources)
            )
        );
    }

    const footer = el("footer", "task-footer");

    const permalink = el(
        "a",
        "muted",
        "Ссылка на задание"
    );

    permalink.href = `#${encodeURIComponent(task.id)}`;

    footer.append(permalink);
    card.append(footer);

card.append(createTaskActions(task));

    return card;
}

function renderTasks() {
    const query = elements.search.value
        .trim()
        .toLowerCase();

    const difficulty = elements.difficulty.value;
    const type = elements.type.value;

    const filtered = tasks.filter(task => {
        const searchable = [
            task.id,
            task.title,
            task.description,
            ...(task.tags || [])
        ].join(" ").toLowerCase();

        return (
            searchable.includes(query) &&
            (difficulty === "all" ||
                task.difficulty === difficulty) &&
            (type === "all" ||
                task.type === type)
        );
    });

    elements.count.textContent =
        `${filtered.length} из ${tasks.length}`;

    if (!filtered.length) {
        elements.list.replaceChildren(
            el(
                "div",
                "card empty-state",
                tasks.length
                    ? "Задания не найдены."
                    : "Практикум пока не опубликован."
            )
        );

        return;
    }

    elements.list.replaceChildren(
        ...filtered.map(task => {
            if (!taskCards.has(task.id)) {
                taskCards.set(
                    task.id,
                    createTaskCard(task)
                );
            }

            return taskCards.get(task.id);
        })
    );
}


function refreshTaskCard(task) {
    const card = taskCards.get(task.id);

    if (!card) return;

    const progress = getTaskProgress(task.id);

    card.dataset.status = progress.status;

    const status = card.querySelector(".task-status");

    if (status) {
        const labels = {
            not_started: "Не начато",
            in_progress: "В процессе",
            completed: "Выполнено"
        };

        status.textContent = labels[progress.status];
        status.dataset.status = progress.status;
    }

    const button = card.querySelector(".complete-button");

    if (button) {
        const ready = (task.criteria || [])
            .every((_, index) =>
                progress.criteria[index] === true
            );

        button.disabled = !ready;
    }
}


function createTaskActions(task) {
    const wrapper = el("div", "task-actions");
    const progress = getTaskProgress(task.id);

    if (progress.status === "completed") {
        const lastAttempt = progress.attempts.at(-1);

        const result = el(
            "span",
            "completion-result",
            `Выполнено · Оценка ${lastAttempt.rating}/5`
        );

        const restart = el(
            "button",
            "button",
            "Пройти повторно"
        );

        restart.type = "button";

        restart.addEventListener("click", () => {
            if (!confirm("Начать новую попытку?")) {
                return;
            }

            restartTask(task.id);
            replaceTaskCard(task);
        });

        wrapper.append(result, restart);

        return wrapper;
    }

    const rating = el("select", "field");
    rating.setAttribute("aria-label", "Самооценка");

    const options = [
        [1, "1 — Не освоил"],
        [2, "2 — Сложно"],
        [3, "3 — Нормально"],
        [4, "4 — Хорошо"],
        [5, "5 — Уверенно"]
    ];

    for (const [value, label] of options) {
        const option = el("option", "", label);

        option.value = value;
        rating.append(option);
    }

    rating.value = "3";

    const button = el(
        "button",
        "button complete-button",
        "Завершить задание"
    );

    button.type = "button";

    button.disabled = !(task.criteria || [])
        .every((_, index) =>
            progress.criteria[index] === true
        );

    button.addEventListener("click", () => {
        completeTask(task, Number(rating.value));
        replaceTaskCard(task);
    });

    wrapper.append(rating, button);

    return wrapper;
}

function replaceTaskCard(task) {
    const oldCard = taskCards.get(task.id);
    const newCard = createTaskCard(task);

    taskCards.set(task.id, newCard);

    oldCard?.replaceWith(newCard);
}


async function renderNavigation() {
    const manifest = await loadManifest();

    for (const topic of manifest.topics) {
        const link = el(
            "a",
            "nav-link",
            topic.title
        );

        link.href =
            `?topic=${encodeURIComponent(topic.id)}`;

        if (topic.id === topicId) {
            link.classList.add("active");
        }

        elements.navigation.append(link);
    }
}

async function init() {
    initTheme();

    try {
        const topic = await loadTopic(topicId);

        await renderNavigation();

        if (!topic) {
            elements.title.textContent =
                "Практикум не найден";

            elements.list.textContent =
                "Выбери технологию в каталоге.";

            return;
        }

        tasks = await loadTasks(topic.id);

        document.title = `${topic.title} | DevOps Lab`;

        elements.title.textContent = topic.title;

        elements.description.textContent =
            `Опубликовано: ${tasks.length}. Цель: ${topic.target}`;

        elements.search.addEventListener(
            "input",
            renderTasks
        );

        elements.difficulty.addEventListener(
            "change",
            renderTasks
        );

        elements.type.addEventListener(
            "change",
            renderTasks
        );

        renderTasks();

        if (location.hash) {
            const id = decodeURIComponent(
                location.hash.slice(1)
            );

            document.getElementById(id)?.scrollIntoView();
        }
    } catch (error) {
        console.error(error);

        elements.list.textContent =
            "Не удалось загрузить практикум.";
    }
}

init();
