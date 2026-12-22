import { el, button, notify } from "./dom.js";
const root = new URL("../../../", import.meta.url);
const groups = {
    WORKSPACE: [
        ["Dashboard", "index.html?mode=personal"],
        ["Практикумы", "index.html?mode=personal#practices"],
        ["Задания дня", "pages/daily.html"],
        ["Повторение", "pages/review.html"],
        ["Roadmap", "pages/roadmap.html"],
        ["Статистика", "pages/statistics.html"],
        ["Поиск", "pages/search.html"],
    ],
    TRAINING: [
        ["Troubleshooting", "pages/troubleshooting.html"],
        ["Экзамен", "pages/exam.html"],
        ["Собеседования", "pages/interview.html"],
        ["CLI Trainer", "pages/commands.html"],
        ["Sandbox Labs", "pages/labs.html"],
    ],
    PERSONAL: [
        ["Избранное", "pages/bookmarks.html"],
        ["Заметки", "pages/notes.html"],
        ["Достижения", "pages/achievements.html"],
    ],
    PROJECT: [
        ["Портфолио", "pages/portfolio.html"],
        ["GitHub", "https://github.com/VadimLNN/DevOps_Lab"],
        ["Настройки", "pages/settings.html"],
    ],
};
export function initNavigation() {
    for (const link of document.querySelectorAll("a.brand, .topbar > a")) {
        if (link.getAttribute("href")?.includes("index.html"))
            link.href = new URL("index.html?mode=personal", root).href;
    }
    const nav = document.querySelector(".navigation");
    if (!nav || nav.dataset.ready) return;
    const skip = el("a", "skip-link", "Перейти к содержимому");
    skip.href = "#main-content";
    const main = document.querySelector("main");
    if (main) {
        main.id = "main-content";
        main.tabIndex = -1;
        document.body.prepend(skip);
    }
    nav.dataset.ready = "true";
    nav.id = "main-navigation";
    nav.replaceChildren();
    for (const [group, links] of Object.entries(groups)) {
        nav.append(el("span", "nav-label", group));
        for (const [title, path] of links) {
            const link = el("a", "nav-link", title);
            link.href = new URL(path, root).href;
            if (link.pathname === location.pathname && !link.hash)
                link.setAttribute("aria-current", "page");
            nav.append(link);
        }
    }
    const sidebar = document.querySelector(".sidebar");
    const mobile = window.matchMedia("(max-width: 700px)");
    const storageKey = "devops-lab:sidebar-open";

    sidebar.id = "main-sidebar";

    let desktopOpen = true;

    try {
        desktopOpen = localStorage.getItem(storageKey) !== "false";
    } catch {}

    let open = mobile.matches ? false : desktopOpen;

    const toggle = button("☰", () => {
        open = !open;

        if (!mobile.matches) {
            desktopOpen = open;

            try {
                localStorage.setItem(storageKey, String(open));
            } catch {}
        }

        applySidebar();
    });

    toggle.classList.add("nav-toggle");
    toggle.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24"
         fill="none" stroke="currentColor"
         stroke-width="2" stroke-linecap="round"
         aria-hidden="true">
        <path d="M3 6h18M3 12h18M3 18h18"/>
    </svg>
`;
    toggle.type = "button";
    toggle.setAttribute("aria-controls", sidebar.id);

    function applySidebar() {
        document.body.classList.toggle("sidebar-collapsed", !open);

        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute(
            "aria-label",
            open ? "Закрыть навигацию" : "Открыть навигацию",
        );

        toggle.title = open ? "Закрыть навигацию" : "Открыть навигацию";
    }

    document.body.prepend(toggle);

    mobile.addEventListener("change", () => {
        open = mobile.matches ? false : desktopOpen;
        applySidebar();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && open) {
            open = false;
            applySidebar();
            toggle.focus();
        }
    });

    applySidebar();

    window.addEventListener("error", (event) => {
        notify(event.error?.message || "Ошибка интерфейса");
    });
    window.addEventListener("unhandledrejection", (event) => {
        notify(event.reason?.message || "Ошибка загрузки");
        event.preventDefault();
    });
}
