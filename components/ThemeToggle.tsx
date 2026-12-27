'use client';

import { useTheme } from "@/components/ThemeProvider";

interface ThemeToggleProps {
    compact?: boolean;
}

export default function ThemeToggle({ compact = false }: ThemeToggleProps) {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === "dark";
    const ariaLabel = isDark ? "Ativar modo claro" : "Ativar modo escuro";
    const label = isDark ? "Modo Claro" : "Modo Escuro";

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={ariaLabel}
            title={ariaLabel}
            className={`flex items-center w-full min-h-11 rounded-base border border-default-medium bg-nav-card hover:bg-nav-card-hover text-base font-medium text-heading shadow-xs transition-colors cursor-pointer ${
                compact ? "justify-center px-0" : "px-4 py-2.5 gap-3"
            }`}
        >
            {isDark ? (
                <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
                    />
                </svg>
            ) : (
                <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
                    />
                </svg>
            )}
            {!compact && <span className="whitespace-nowrap">{label}</span>}
        </button>
    );
}
