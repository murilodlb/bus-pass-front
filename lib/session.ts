export const DEFAULT_DEMO_USER_ID = 1;
export const USER_ID_STORAGE_KEY = "bus-pass-user-id";

export function getCurrentUserId(storage?: Pick<Storage, "getItem"> | null): number {
    const resolvedStorage =
        storage === undefined
            ? typeof window !== "undefined"
                ? window.localStorage
                : null
            : storage;

    if (!resolvedStorage) {
        return DEFAULT_DEMO_USER_ID;
    }

    try {
        const raw = resolvedStorage.getItem(USER_ID_STORAGE_KEY);
        if (!raw) {
            return DEFAULT_DEMO_USER_ID;
        }
        const parsed = Number(raw);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_DEMO_USER_ID;
    } catch {
        return DEFAULT_DEMO_USER_ID;
    }
}

export function setCurrentUserId(
    userId: number,
    storage?: Pick<Storage, "setItem"> | null
): void {
    if (!Number.isInteger(userId) || userId <= 0) {
        return;
    }

    const resolvedStorage =
        storage === undefined
            ? typeof window !== "undefined"
                ? window.localStorage
                : null
            : storage;

    if (!resolvedStorage) {
        return;
    }

    try {
        resolvedStorage.setItem(USER_ID_STORAGE_KEY, String(userId));
    } catch {
        // Ignore storage write failures (e.g. private browsing quota errors).
    }
}

export function clearCurrentUserId(
    storage?: Pick<Storage, "removeItem"> | null
): void {
    const resolvedStorage =
        storage === undefined
            ? typeof window !== "undefined"
                ? window.localStorage
                : null
            : storage;

    if (!resolvedStorage) {
        return;
    }

    try {
        resolvedStorage.removeItem(USER_ID_STORAGE_KEY);
    } catch {
        // Ignore storage removal failures.
    }
}
