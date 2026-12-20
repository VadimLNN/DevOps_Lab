export const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value) && !['constructor','prototype'].includes(value);
export const validTimestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(value) && validDate(value.slice(0,10)) && Number.isFinite(Date.parse(value));
export function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T12:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === value;
}
export function fields(value, allowed, required = allowed) {
    return isObject(value) && Object.keys(value).every(key => allowed.includes(key)) && required.every(key => Object.hasOwn(value,key));
}
export const unique = values => new Set(values).size === values.length;
export const strings = values => Array.isArray(values) && values.every(value => typeof value === 'string');

export function freezeData(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        for (const child of Object.values(value)) freezeData(child);
        Object.freeze(value);
    }
    return value;
}
