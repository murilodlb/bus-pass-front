'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { createThemeStore, Theme } from "@/lib/theme";

interface ThemeContextValue {
    theme: Theme;
    toggleTheme: () => void;
    setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const themeStore = createThemeStore(() =>
    typeof window !== "undefined" ? window.localStorage : null
);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const theme = useSyncExternalStore(
        themeStore.subscribe,
        themeStore.getSnapshot,
        themeStore.getServerSnapshot
    );

    useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        document.documentElement.style.colorScheme = theme;
    }, [theme]);

    const setTheme = useCallback((value: Theme) => {
        themeStore.setTheme(value);
    }, []);

    const toggleTheme = useCallback(() => {
        themeStore.toggleTheme();
    }, []);

    const value = useMemo(
        () => ({ theme, toggleTheme, setTheme }),
        [theme, toggleTheme, setTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }
    return context;
}
