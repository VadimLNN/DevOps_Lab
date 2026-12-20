export function el(tag, className = '', text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}
export function notify(message) {
    let node = document.getElementById('notification');
    if (!node) { node = el('div', 'notification'); node.id = 'notification'; node.setAttribute('role', 'status'); document.body.append(node); }
    node.textContent = message;
    const content = document.getElementById('page-content');
    if (content && /^Загрузка[.…]*$/.test(content.textContent.trim())) content.replaceChildren(el('p', 'card', message));
}
export function safe(action) {
    return (...args) => Promise.resolve().then(() => action(...args)).catch(error => notify(error.message));
}
export function button(text, action) {
    const node = el('button', 'button', text);
    node.type = 'button'; node.addEventListener('click', safe(action)); return node;
}
export function field(label, node) {
    const wrapper = el('label', 'control'); wrapper.append(el('span', '', label), node); return wrapper;
}
export function select(options, value = '') {
    const node = el('select', 'field');
    for (const [id, label] of options) { const opt = el('option', '', label); opt.value = id; node.append(opt); }
    node.value = value; return node;
}
export function taskLink(task) {
    const node = el('a', '', task.title);
    node.href = new URL(`../../../pages/practice.html?topic=${encodeURIComponent(task.topicId)}#${encodeURIComponent(task.id)}`, import.meta.url).href;
    return node;
}
export function download(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = el('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
