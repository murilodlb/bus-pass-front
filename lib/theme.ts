export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "bus-pass-theme";

export type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

export interface ThemeStore {
    getSnapshot: () => Theme;
    getServerSnapshot: () => Theme;
    setTheme: (theme: Theme) => void;
    toggleTheme: () => void;
    subscribe: (listener: () => void) => () => void;
}

export function parseStoredTheme(raw: string | null | undefined): Theme {
    return raw === "dark" ? "dark" : "light";
}

export function nextTheme(current: Theme): Theme {
    return current === "light" ? "dark" : "light";
}

export function readStoredTheme(storage?: Pick<Storage, "getItem"> | null): Theme {
    if (!storage) {
        return "light";
    }

    try {
        return parseStoredTheme(storage.getItem(THEME_STORAGE_KEY));
    } catch {
        return "light";
    }
}

export function createThemeStore(getStorage: () => ThemeStorage | null): ThemeStore {
    const listeners = new Set<() => void>();
    let fallbackTheme: Theme = "light";
    let storageUnavailable = false;

    const getSnapshot = (): Theme => {
        if (storageUnavailable) {
            return fallbackTheme;
        }

        try {
            const storage = getStorage();
            if (!storage) {
                return fallbackTheme;
            }
            return parseStoredTheme(storage.getItem(THEME_STORAGE_KEY));
        } catch {
            storageUnavailable = true;
            return fallbackTheme;
        }
    };

    const getServerSnapshot = (): Theme => "light";

    const setTheme = (theme: Theme): void => {
        fallbackTheme = theme;
        try {
            const storage = getStorage();
            if (!storage) {
                storageUnavailable = true;
            } else {
                storage.setItem(THEME_STORAGE_KEY, theme);
                storageUnavailable = false;
            }
        } catch {
            storageUnavailable = true;
        }
        listeners.forEach((listener) => listener());
    };

    const toggleTheme = (): void => {
        setTheme(nextTheme(getSnapshot()));
    };

    const subscribe = (listener: () => void): (() => void) => {
        listeners.add(listener);

        const handleStorage = (event: StorageEvent) => {
            if (event.key === null || event.key === THEME_STORAGE_KEY) {
                storageUnavailable = false;
                listener();
            }
        };

        if (typeof window !== "undefined") {
            window.addEventListener("storage", handleStorage);
        }

        return () => {
            listeners.delete(listener);
            if (typeof window !== "undefined") {
                window.removeEventListener("storage", handleStorage);
            }
        };
    };

    return { getSnapshot, getServerSnapshot, setTheme, toggleTheme, subscribe };
}
