import { el, notify, safe } from "../core/dom.js";
import { LEVELS, repetition } from "../core/repetition.js";
import { personalControls } from "../core/task-personal.js";
import {
    createDetails,
    createRichContent,
    createSection,
    createSolution,
    createTaskSolution,
} from "../core/task-view.js";
import { initTheme } from "../core/theme.js";

import { loadManifest, loadTasks, loadTopic } from "../core/content.js";

import {
    completeTask,
    getTaskProgress,
    markHintUsed,
    markSolutionUsed,
    restartTask,
    setCriterion,
} from "../core/progress.js";

const DIFFICULTIES = {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    expert: "Expert",
    master: "Master",
};

const TYPES = {
    practice: "Практика",
    troubleshooting: "Troubleshooting",
    project: "Проект",
    interview: "Собеседование",
    command: "CLI Trainer",
};

const topicId = new URLSearchParams(location.search).get("topic");

const elements = {
    title: document.querySelector("#topic-title"),
    description: document.querySelector("#topic-description"),
    navigation: document.querySelector("#topic-navigation"),
    search: document.querySelector("#task-search"),
    difficulty: document.querySelector("#difficulty-filter"),
    type: document.querySelector("#type-filter"),
    count: document.querySelector("#tasks-count"),
    list: document.querySelector("#tasks-list"),
};

let tasks = [];
const taskCards = new Map();
let visibleLimit = 25;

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
            try {
                setCriterion(task.id, index, checkbox.checked);
                refreshTaskCard(task);
            } catch (error) {
                checkbox.checked = !checkbox.checked;
                notify(error.message);
            }
        });

        label.append(checkbox, el("span", "", item));

        list.append(label);
    });

    return list;
}

function createResources(resources) {
    const list = el("ul");

    for (const resource of resources) {
        let url;

        try {
            url = new URL(
                resource.url,
                new URL(
                    `../../../content/${encodeURIComponent(topicId)}/`,
                    import.meta.url,
                ),
            );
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
        el("h2", "", task.title),
    );

    const meta = el("div", "task-meta");

    const difficulty = el(
        "span",
        "task-badge",
        DIFFICULTIES[task.difficulty] || task.difficulty,
    );

    difficulty.dataset.difficulty = task.difficulty;

    meta.append(
        difficulty,
        el("span", "task-badge", TYPES[task.type]),
        el("span", "muted", `~${task.estimatedMinutes} мин`),
    );

    const statusLabels = {
        not_started: "Не начато",
        in_progress: "В процессе",
        completed: "Выполнено",
    };

    const status = el("span", "task-status", statusLabels[progress.status]);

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
        createSection("Условие", el("p", "", task.description)),
    );

    for (const [key, label] of [
        ["initial", "Начальные условия"],
        ["symptoms", "Симптомы"],
        ["verification", "Проверка"],
        ["expected", "Ожидаемый результат"],
        ["cleanup", "Очистка"],
    ]) {
        if (!task[key]?.length) continue;

        const content = createRichContent(task[key], key);
        const collapsed = ["verification", "cleanup"].includes(key);

        card.append(
            collapsed
                ? createDetails(label, content)
                : createSection(label, content),
        );
    }

    for (const [key, label] of [
        ["logs", "Фрагменты логов"],
        ["brokenConfig", "Исходная конфигурация"],
    ]) {
        if (task[key]?.length)
            card.append(createSection(label, createSolution(task[key])));
    }
    if (task.requirements?.length) {
        card.append(
            createDetails(
                "Предварительные требования и окружение",
                createRichContent(task.requirements, "requirements"),
            ),
        );
    }

    if (task.criteria?.length) {
        card.append(createSection("Критерии выполнения", createCriteria(task)));
    }

    if (task.hints?.length) {
        const details = createDetails(
            "Подсказки",
            createRichContent(task.hints, "hints"),
        );

        details.addEventListener("toggle", () => {
            if (details.open) {
                try {
                    markHintUsed(task.id);
                    refreshTaskCard(task);
                } catch (error) {
                    details.open = false;
                    notify(error.message);
                }
            }
        });

        card.append(details);
    }

    if (task.solution?.length) {
        const details = createDetails(
            "Решение и объяснение",
            createTaskSolution(task),
        );

        details.addEventListener("toggle", () => {
            if (details.open) {
                try {
                    markSolutionUsed(task.id);
                    refreshTaskCard(task);
                } catch (error) {
                    details.open = false;
                    notify(error.message);
                }
            }
        });

        card.append(details);
    }

    if (task.resources?.length) {
        card.append(
            createDetails("Документация", createResources(task.resources)),
        );
    }

    const footer = el("footer", "task-footer");

    const permalink = el("a", "muted", "Ссылка на задание");

    permalink.href = `#${encodeURIComponent(task.id)}`;

    footer.append(permalink);
    card.append(footer);

    const review = repetition(progress.attempts);
    card.append(
        el(
            "p",
            "muted repetition-status",
            review.due
                ? `${LEVELS[review.level]} · Повторение: ${review.due}`
                : "Повторение будет назначено после первой попытки",
        ),
    );
    card.append(createTaskActions(task), personalControls(task.id));

    return card;
}

function renderTasks() {
    const query = elements.search.value.trim().toLowerCase();

    const difficulty = elements.difficulty.value;
    const type = elements.type.value;

    const filtered = tasks.filter((task) => {
        const searchable = [
            task.id,
            task.title,
            task.description,
            ...(task.tags || []),
        ]
            .join(" ")
            .toLowerCase();

        return (
            searchable.includes(query) &&
            (difficulty === "all" || task.difficulty === difficulty) &&
            (type === "all" || task.type === type)
        );
    });

    elements.count.textContent = `${filtered.length} из ${tasks.length}`;

    if (!filtered.length) {
        elements.list.replaceChildren(
            el(
                "div",
                "card empty-state",
                tasks.length
                    ? "Задания не найдены."
                    : "Практикум пока не опубликован.",
            ),
        );

        return;
    }

    let selectedId;
    try {
        selectedId = decodeURIComponent(location.hash.slice(1));
    } catch {
        selectedId = "";
    }
    const selectedIndex = filtered.findIndex((task) => task.id === selectedId);
    const shown = filtered.slice(0, Math.max(visibleLimit, selectedIndex + 1));
    elements.list.replaceChildren(
        ...shown.map((task) => {
            if (!taskCards.has(task.id)) {
                taskCards.set(task.id, createTaskCard(task));
            }

            return taskCards.get(task.id);
        }),
    );
    if (shown.length < filtered.length) {
        const more = el("button", "button", "Показать ещё 25");
        more.type = "button";
        more.addEventListener(
            "click",
            safe(() => {
                visibleLimit = shown.length + 25;
                renderTasks();
            }),
        );
        elements.list.append(more);
    }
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
            completed: "Выполнено",
        };

        status.textContent = labels[progress.status];
        status.dataset.status = progress.status;
    }

    const review = repetition(progress.attempts);
    const reviewLabel = card.querySelector(".repetition-status");
    if (reviewLabel)
        reviewLabel.textContent = review.due
            ? `${LEVELS[review.level]} · Повторение: ${review.due} · Просрочка: ${review.overdueDays} дн.`
            : "Повторение после первой попытки";
    const button = card.querySelector(".complete-button");

    if (button) {
        const ready = (task.criteria || []).every(
            (_, index) => progress.criteria[index] === true,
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
            `Выполнено · Оценка ${lastAttempt.rating}/5`,
        );

        const restart = el("button", "button", "Пройти повторно");

        restart.type = "button";

        restart.addEventListener("click", () => {
            if (!confirm("Начать новую попытку?")) {
                return;
            }

            try {
                restartTask(task.id);
                replaceTaskCard(task);
            } catch (error) {
                notify(error.message);
            }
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
        [5, "5 — Уверенно"],
    ];

    for (const [value, label] of options) {
        const option = el("option", "", label);

        option.value = value;
        rating.append(option);
    }

    rating.value = "3";

    const button = el("button", "button complete-button", "Завершить задание");

    button.type = "button";

    button.disabled = !(task.criteria || []).every(
        (_, index) => progress.criteria[index] === true,
    );

    button.addEventListener("click", () => {
        try {
            completeTask(task, Number(rating.value));
            replaceTaskCard(task);
        } catch (error) {
            notify(error.message);
        }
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
        const link = el("a", "nav-link", topic.title);

        link.href = `?topic=${encodeURIComponent(topic.id)}`;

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
            elements.title.textContent = "Практикум не найден";

            elements.list.textContent = "Выбери технологию в каталоге.";

            return;
        }

        tasks = await loadTasks(topic.id);

        document.title = `${topic.title} | DevOps Lab`;

        elements.title.textContent = topic.title;

        elements.description.textContent = `Опубликовано: ${tasks.length}. Цель: ${topic.target}`;

        elements.search.addEventListener("input", renderTasks);

        elements.difficulty.addEventListener("change", renderTasks);

        elements.type.addEventListener("change", renderTasks);

        renderTasks();
        window.addEventListener(
            "storage",
            safe((event) => {
                if (!event.key || event.key === "devops-lab:progress") {
                    taskCards.clear();
                    renderTasks();
                }
            }),
        );
        setInterval(
            safe(() => tasks.forEach(refreshTaskCard)),
            60000,
        );
        window.addEventListener(
            "hashchange",
            safe(() => {
                renderTasks();
                document
                    .getElementById(decodeURIComponent(location.hash.slice(1)))
                    ?.scrollIntoView();
            }),
        );

        if (location.hash) {
            const id = decodeURIComponent(location.hash.slice(1));

            document.getElementById(id)?.scrollIntoView();
        }
    } catch (error) {
        notify(error.message);

        elements.list.textContent = "Не удалось загрузить практикум.";
    }
}

init();
