import { el } from "./dom.js";
export function createList(items) {
    const list = el("ul");

    for (const item of items) {
        list.append(el("li", "", item));
    }

    return list;
}

export function createSection(title, content) {
    const section = el("section", "task-section");

    section.append(el("h3", "", title), content);

    return section;
}

export function createDetails(title, content) {
    const details = el("details", "task-details");
    const body = el("div", "details-body");

    body.append(content);

    details.append(el("summary", "", title), body);

    return details;
}

export function createCodeBlock(block) {
    const wrapper = el("div", "code-block");
    const header = el("div", "code-header");

    const language = el("span", "muted", block.language || "text");

    const button = el("button", "button", "Копировать");

    button.type = "button";

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(block.content);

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

export function createSolution(blocks) {
    const fragment = document.createDocumentFragment();

    for (const block of blocks) {
        if (block.type === "code") {
            fragment.append(createCodeBlock(block));
        } else {
            fragment.append(el("p", "", block.content));
        }
    }

    return fragment;
}

export function createTaskStatement(task) {
    const body = el("div", "stack");
    body.append(el("p", "", task.description));
    for (const [key, label] of [
        ["requirements", "Предварительные требования"],
        ["initial", "Начальные условия"],
        ["symptoms", "Симптомы"],
    ]) {
        if (task[key]?.length)
            body.append(
                createSection(label, createRichContent(task[key], key)),
            );
    }
    for (const [key, label] of [
        ["logs", "Фрагменты логов"],
        ["brokenConfig", "Исходная конфигурация"],
    ]) {
        if (task[key]?.length)
            body.append(createSection(label, createSolution(task[key])));
    }
    if (task.criteria?.length)
        body.append(
            createSection("Критерии выполнения", createList(task.criteria)),
        );
    return body;
}

export function createTaskSolution(task) {
    const body = el("div", "stack");
    body.append(createSolution(task.solution || []));
    if (task.answers?.length)
        body.append(
            createSection(
                "Допустимые варианты",
                createSolution(
                    task.answers.map((content) => ({
                        type: "code",
                        language: "shell",
                        content,
                    })),
                ),
            ),
        );
    if (task.rootCause)
        body.append(createSection("Первопричина", el("p", "", task.rootCause)));
    if (task.fixedConfig?.length)
        body.append(
            createSection(
                "Исправленная конфигурация",
                createSolution(task.fixedConfig),
            ),
        );
    for (const [key, label] of [
        ["verification", "Команды проверки"],
        ["expected", "Ожидаемый результат"],
        ["cleanup", "Очистка"],
        ["keyPoints", "Ключевые тезисы"],
    ]) {
        if (task[key]?.length)
            body.append(
                createSection(label, createRichContent(task[key], key)),
            );
    }
    return body;
}

function createDockerInitial(items) {
    const wrapper = el("div", "stack");
    const table = el("table", "task-params");
    const tbody = el("tbody");

    const labels = [
        "Образ",
        "Среда выполнения",
        "Имя контейнера",
        "Режим запуска",
        "Рабочий каталог",
    ];

    const remaining = [];

    for (const item of items) {
        const label =
            typeof item === "string"
                ? labels.find((key) => item.startsWith(`${key}: `))
                : undefined;

        if (!label) {
            remaining.push(item);
            continue;
        }

        const value = item.slice(label.length + 2);
        const row = el("tr");

        row.append(el("td", "", label), el("td", "", value));

        tbody.append(row);
    }

    table.append(tbody);
    wrapper.append(table);

    for (const item of remaining) {
        if (typeof item === "string" && item.startsWith("Подготовка:\n")) {
            wrapper.append(
                el("h3", "", "Подготовка"),
                createCodeBlock({
                    type: "code",
                    language: "shell",
                    content: item.slice("Подготовка:\n".length),
                }),
            );
        } else {
            wrapper.append(createRichContent([item]));
        }
    }

    return wrapper;
}

export function createRichContent(items, field = "") {
    if (
        field === "initial" &&
        items.some(
            (item) => typeof item === "string" && item.startsWith("Образ: "),
        )
    ) {
        return createDockerInitial(items);
    }

    const wrapper = el("div", "stack");

    for (const item of items) {
        // Поддержка структурированных блоков
        if (typeof item === "object" && item !== null) {
            if (item.type === "code") {
                wrapper.append(createCodeBlock(item));
            } else {
                wrapper.append(el("p", "", item.content));
            }

            continue;
        }

        if (typeof item !== "string") {
            continue;
        }

        // Подготовка и проверка: многострочные команды
        if (
            ["initial", "verification"].includes(field) &&
            item.includes("\n")
        ) {
            wrapper.append(
                createCodeBlock({
                    type: "code",
                    language: "bash",
                    content: item,
                }),
            );

            continue;
        }

        // Предварительные требования:
        // пояснение, затем отдельный блок команд
        if (field === "requirements") {
            const separator = item.indexOf(":\n");

            if (separator !== -1) {
                const description = item.slice(0, separator + 1);
                const content = item.slice(separator + 2);

                wrapper.append(el("p", "", description));

                wrapper.append(
                    createCodeBlock({
                        type: "code",
                        language: "bash",
                        content,
                    }),
                );

                continue;
            }
        }

        // Однострочные команды подготовки Git
        if (field === "initial" && /^git50\s+\d+$/.test(item.trim())) {
            wrapper.append(
                createCodeBlock({
                    type: "code",
                    language: "bash",
                    content: item,
                }),
            );

            continue;
        }

        // Обычный поясняющий текст
        const paragraph = el("p", "", item);
        paragraph.style.whiteSpace = "pre-wrap";

        wrapper.append(paragraph);
    }

    return wrapper;
}
