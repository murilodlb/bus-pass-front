'use client';

import { useState } from "react";

export interface PasswordInputProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    placeholder?: string;
    autoComplete?: string;
    disabled?: boolean;
}

export default function PasswordInput({
    id,
    label,
    value,
    onChange,
    error,
    placeholder,
    autoComplete,
    disabled = false,
}: PasswordInputProps): React.JSX.Element {
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const errorId = `${id}-error`;

    return (
        <div>
            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-heading">
                {label}
            </label>
            <div className="relative">
                <input
                    id={id}
                    type={showPassword ? "text" : "password"}
                    value={value}
                    disabled={disabled}
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    onChange={(event) => onChange(event.target.value)}
                    className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low py-2.5 pl-3 pr-12 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                        error
                            ? "border-red-500 focus:border-red-500"
                            : "border-default-medium focus:border-brand"
                    }`}
                />
                <button
                    type="button"
                    disabled={disabled}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-base text-body transition-colors hover:text-heading focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {showPassword ? (
                        <svg
                            className="size-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={1.8}
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="size-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={1.8}
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
                            />
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                            />
                        </svg>
                    )}
                </button>
            </div>
            {error && (
                <p
                    id={errorId}
                    className="mt-1 text-sm font-medium text-status-rejected dark:text-red-300"
                >
                    {error}
                </p>
            )}
        </div>
    );
}
