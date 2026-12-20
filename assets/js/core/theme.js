import { initNavigation } from './navigation.js';
import { notify } from './dom.js';

const STORAGE_KEY = "devops-lab:theme";

export function initTheme() {
    const button = document.querySelector("#theme-toggle");

    initNavigation();
    if (!location.pathname.endsWith('/portfolio.html')) {
        import('./achievement-events.js').then(module => module.initAchievementEvents()).catch(error => notify(error.message));
    }
    let savedTheme;
    try { savedTheme = localStorage.getItem(STORAGE_KEY); } catch { notify("Хранилище недоступно; прогресс нельзя сохранить."); }

    let theme = savedTheme === "light" ? "light" : "dark";

    function applyTheme() {
        document.documentElement.dataset.theme = theme;

        if (button) {
            button.textContent = theme === "dark"
                ? "Светлая тема"
                : "Тёмная тема";
        }
    }

    applyTheme();
    window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY) { theme = event.newValue === 'light' ? 'light' : 'dark'; applyTheme(); }
    });

    button?.addEventListener("click", () => {
        theme = theme === "dark" ? "light" : "dark";

        try { localStorage.setItem(STORAGE_KEY, theme); } catch { notify("Тема изменена, но не сохранена."); }

        applyTheme();
    });
}
