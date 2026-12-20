
const STORAGE_KEY = "devops-lab:theme";

export function initTheme() {
    const button = document.querySelector("#theme-toggle");

    const savedTheme = localStorage.getItem(STORAGE_KEY);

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

    button?.addEventListener("click", () => {
        theme = theme === "dark" ? "light" : "dark";

        localStorage.setItem(STORAGE_KEY, theme);

        applyTheme();
    });
}
