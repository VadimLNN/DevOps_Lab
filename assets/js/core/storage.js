
const STORAGE_KEY = "devops-lab:progress";
const SCHEMA_VERSION = 1;

function createDefaultState() {
    return {
        version: SCHEMA_VERSION,
        tasks: {}
    };
}

export function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
        return createDefaultState();
    }

    const state = JSON.parse(raw);

    if (state.version !== SCHEMA_VERSION) {
        throw new Error("Unsupported storage version");
    }

    if (!state.tasks || typeof state.tasks !== "object"
        || Array.isArray(state.tasks)) {
        throw new Error("Invalid progress data");
    }

    return state;
}

export function saveState(state) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state)
    );
}

export function updateState(updater) {
    const state = loadState();

    updater(state);
    saveState(state);

    return state;
}

