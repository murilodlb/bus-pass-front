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
