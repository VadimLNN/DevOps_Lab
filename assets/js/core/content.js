
const CONTENT_ROOT = new URL(
    "../../../content/",
    import.meta.url
);

async function loadJSON(path) {
    const url = new URL(path, CONTENT_ROOT);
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
    return loadJSON("manifest.json");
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

    try {
        const data = await loadJSON(
            `${encodeURIComponent(topicId)}/tasks.json`
        );

        if (!Array.isArray(data.tasks)) {
            throw new Error("Invalid task collection");
        }

        return data.tasks;
    } catch (error) {
        if (error.status === 404) {
            return [];
        }

        throw error;
    }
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
