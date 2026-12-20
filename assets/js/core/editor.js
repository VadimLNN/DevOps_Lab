import { el, button } from './dom.js';

// Несохранённые черновики переживают перерисовку карточек, но не закрытие страницы.
const drafts = new Map();
let listening = false;
export function hasUnsavedEdits() { return [...drafts.values()].some(draft => draft.dirty); }
export function savedEditor(key, read, write, label) {
    if (!listening) {
        window.addEventListener('beforeunload', event => {
            if (hasUnsavedEdits()) { event.preventDefault(); event.returnValue = ''; }
        });
        listening = true;
    }
    const stored = read();
    const draft = drafts.get(key) || { value: stored, baseline: stored, dirty: false };
    if (!draft.dirty) draft.value = draft.baseline = stored;
    drafts.set(key, draft);
    const root = el('div', 'stack');
    const input = el('textarea', 'field'); input.maxLength = 100000; input.value = draft.value;
    input.setAttribute('aria-label', label);
    const status = el('p', 'muted'); status.setAttribute('role', 'status');
    const actions = el('div', 'controls');
    function save(force = false) {
        draft.value = input.value; draft.dirty = true;
        try {
            if (!force && read() !== draft.baseline) throw new Error('Текст изменён в другой вкладке. Выберите, какую версию сохранить.');
            write(draft.value);
            draft.baseline = draft.value; draft.dirty = false;
            status.textContent = 'Сохранено локально'; actions.replaceChildren();
        } catch (error) {
            status.textContent = `${error.message} Ваш текст оставлен в поле.`;
            actions.replaceChildren(button('Повторить сохранение моего текста', () => save(true)), button('Загрузить сохранённую версию', () => {
                if (!confirm('Заменить текст в поле сохранённой версией?')) return;
                input.value = draft.value = draft.baseline = read(); draft.dirty = false;
                status.textContent = 'Загружена сохранённая версия'; actions.replaceChildren();
            }));
        }
    }
    input.addEventListener('input', () => save());
    root.append(input, status, actions);
    status.textContent = draft.dirty ? 'Есть несохранённый черновик. Повторите сохранение.' : 'Текст хранится только в этом браузере';
    if (draft.dirty) actions.append(button('Сохранить черновик', () => save()));
    return root;
}

export function recoveryDrafts(prefix) {
    const root = el('section','stack');
    for (const [key,draft] of drafts) {
        if (!key.startsWith(prefix) || !draft.dirty) continue;
        const box = el('div','card stack');
        const text = el('textarea','field'); text.value=draft.value; text.readOnly=true;
        text.setAttribute('aria-label','Несохранённый черновик для копирования');
        box.append(el('p','','Этот текст не был записан. Скопируйте его перед закрытием страницы.'),text,button('Текст скопирован — убрать черновик',()=>{
            if(confirm('Удалить этот несохранённый черновик из памяти страницы?')){draft.dirty=false;drafts.delete(key);box.remove();}
        }));root.append(box);
    }
    return root;
}
