import { validateManifest, validateTasks } from './content-validation.js';

const CONTENT_ROOT = new URL(
    "../../../content/",
    import.meta.url
);

const cache = new Map();

export function loadJSON(path) {
    if (!cache.has(path)) cache.set(path, fetchJSON(path).catch(error => { cache.delete(path); throw error; }));
    return cache.get(path);
}

async function fetchJSON(path) {
    const url = new URL(path, CONTENT_ROOT);
    if (url.origin !== CONTENT_ROOT.origin || !url.pathname.startsWith(CONTENT_ROOT.pathname)) throw new Error('Внешний источник контента запрещён');
    const response = await fetch(url);

    if (!response.ok) {
        const error = new Error(
            `HTTP ${response.status}: ${path}`
        );

        error.status = response.status;
        throw error;
    }

    return response.json();
}

export async function loadManifest() {
    return validateManifest(await loadJSON("manifest.json"));
}

export async function loadTopic(topicId) {
    const manifest = await loadManifest();

    return manifest.topics.find(
        topic => topic.id === topicId
    ) ?? null;
}

export async function loadTasks(topicId) {
    const topic = await loadTopic(topicId);

    if (!topic) {
        throw new Error("Unknown topic");
    }

    if (!topic.published) {
      return [];
    }

    const data = await loadJSON(
            `${encodeURIComponent(topicId)}/tasks.json`
        );

    return validateTasks(data,topicId);
}

export async function loadAllTasks() {
    const manifest = await loadManifest();

    const collections = await Promise.all(
        manifest.topics.map(
            topic => loadTasks(topic.id)
        )
    );

    return collections.flat();
}
