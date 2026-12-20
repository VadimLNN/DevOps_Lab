import { loadPersonal, updatePersonal } from './personal.js';
import { el, button } from './dom.js';
import { savedEditor } from './editor.js';
export function personalControls(id) {
    const root = el('section', 'stack');
    const favorite = button('', () => {
        const data = updatePersonal(p => {
            p.bookmarks = p.bookmarks.includes(id) ? p.bookmarks.filter(x => x !== id) : [...p.bookmarks, id];
        });
        updateFavorite(data.bookmarks.includes(id));
    });
    function updateFavorite(on) {
        favorite.textContent = on ? 'Убрать из избранного' : 'В избранное';
        favorite.setAttribute('aria-pressed', String(on));
    }
    updateFavorite(loadPersonal().bookmarks.includes(id));
    root.append(favorite, el('h3', '', 'Личная заметка'), savedEditor(`note:${id}`,
        () => loadPersonal().notes[id] || '',
        value => updatePersonal(p => { if (value) p.notes[id] = value; else delete p.notes[id]; }),
        'Личная заметка'));
    return root;
}
