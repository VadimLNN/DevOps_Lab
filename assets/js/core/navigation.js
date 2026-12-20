import { el, button, notify } from './dom.js';
const root = new URL('../../../', import.meta.url);
const groups = {
    WORKSPACE: [['Dashboard','index.html?mode=personal'],['Практикумы','index.html?mode=personal#practices'],['Задания дня','pages/daily.html'],['Повторение','pages/review.html'],['Roadmap','pages/roadmap.html'],['Статистика','pages/statistics.html'],['Поиск','pages/search.html']],
    TRAINING: [['Troubleshooting','pages/troubleshooting.html'],['Экзамен','pages/exam.html'],['Собеседования','pages/interview.html'],['CLI Trainer','pages/commands.html'],['Sandbox Labs','pages/labs.html']],
    PERSONAL: [['Избранное','pages/bookmarks.html'],['Заметки','pages/notes.html'],['Достижения','pages/achievements.html']],
    PROJECT: [['Портфолио','pages/portfolio.html'],['GitHub','https://github.com/VadimLNN/DevOps_Lab'],['Настройки','pages/settings.html']]
};
export function initNavigation() {
    for (const link of document.querySelectorAll('a.brand, .topbar > a')) {
        if (link.getAttribute('href')?.includes('index.html')) link.href = new URL('index.html?mode=personal', root).href;
    }
    const nav = document.querySelector('.navigation');
    if (!nav || nav.dataset.ready) return;
    const skip = el('a', 'skip-link', 'Перейти к содержимому'); skip.href = '#main-content';
    const main = document.querySelector('main'); if (main) { main.id = 'main-content'; main.tabIndex = -1; document.body.prepend(skip); }
    nav.dataset.ready = 'true'; nav.id = 'main-navigation'; nav.replaceChildren();
    for (const [group, links] of Object.entries(groups)) {
        nav.append(el('span', 'nav-label', group));
        for (const [title, path] of links) {
            const link = el('a', 'nav-link', title); link.href = new URL(path, root).href;
            if (link.pathname === location.pathname && !link.hash) link.setAttribute('aria-current','page');
            nav.append(link);
        }
    }
    const toggle = button('Навигация', () => {
        const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open));
    });
    toggle.classList.add('nav-toggle'); toggle.setAttribute('aria-controls', nav.id); toggle.setAttribute('aria-expanded','false'); nav.before(toggle);
    window.addEventListener('error', event => { notify(event.error?.message || 'Ошибка интерфейса'); });
    window.addEventListener('unhandledrejection', event => { notify(event.reason?.message || 'Ошибка загрузки'); event.preventDefault(); });
}
