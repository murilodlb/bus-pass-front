'use client';

import { useEffect, useId, useRef } from "react";

export interface ConfirmActionModalProps {
    isOpen: boolean;
    title: string;
    description: string;
    detailText?: string;
    confirmLabel: string;
    processingLabel?: string;
    cancelLabel?: string;
    tone?: "danger" | "brand";
    isProcessing?: boolean;
    fallbackFocusElementId?: string;
    reasonLabel?: string;
    reasonPlaceholder?: string;
    reasonValue?: string;
    reasonMaxLength?: number;
    onReasonChange?: (value: string) => void;
    onConfirm: () => void;
    onCancel: () => void;
}

const FOCUSABLE_SELECTOR =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ConfirmActionModal({
    isOpen,
    title,
    description,
    detailText,
    confirmLabel,
    processingLabel = "Processando...",
    cancelLabel = "Cancelar",
    tone = "danger",
    isProcessing = false,
    fallbackFocusElementId,
    reasonLabel,
    reasonPlaceholder,
    reasonValue = "",
    reasonMaxLength,
    onReasonChange,
    onConfirm,
    onCancel,
}: ConfirmActionModalProps): React.JSX.Element | null {
    const titleId = useId();
    const descriptionId = useId();
    const reasonId = useId();
    const dialogRef = useRef<HTMLDivElement | null>(null);
    const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
    const onCancelRef = useRef(onCancel);
    const isProcessingRef = useRef(isProcessing);

    useEffect(() => {
        onCancelRef.current = onCancel;
        isProcessingRef.current = isProcessing;
    }, [onCancel, isProcessing]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        const previousFocused =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;

        document.body.style.overflow = "hidden";
        cancelButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                if (!isProcessingRef.current) {
                    onCancelRef.current();
                }
                return;
            }

            if (event.key === "Tab") {
                const container = dialogRef.current;
                if (!container) {
                    return;
                }
                const focusables = Array.from(
                    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
                );
                if (focusables.length === 0) {
                    event.preventDefault();
                    return;
                }
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement;

                if (event.shiftKey) {
                    if (active === first || !container.contains(active)) {
                        event.preventDefault();
                        last.focus();
                    }
                } else if (active === last || !container.contains(active)) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
            if (previousFocused?.isConnected) {
                previousFocused.focus();
            } else if (fallbackFocusElementId) {
                document.getElementById(fallbackFocusElementId)?.focus();
            }
        };
    }, [isOpen, fallbackFocusElementId]);

    if (!isOpen) {
        return null;
    }

    const handleBackdropClick = (): void => {
        if (!isProcessing) {
            onCancel();
        }
    };

    const confirmClasses =
        tone === "danger"
            ? "bg-red-700 text-white hover:bg-red-800 border-red-700"
            : "bg-brand text-brand-text hover:bg-brand-strong border-brand-strong";

    return (
        <div
            className="fixed inset-0 z-100 flex items-center justify-center overflow-y-auto bg-hero-scrim/70 p-4 backdrop-blur-sm"
            onClick={handleBackdropClick}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-base border border-default bg-neutral-primary-soft p-6 text-heading shadow-xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-start gap-3">
                    <span
                        className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full ${
                            tone === "danger"
                                ? "bg-status-rejected/15 text-heading"
                                : "bg-brand/20 text-heading"
                        }`}
                    >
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
                                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                            />
                        </svg>
                    </span>

                    <div className="space-y-2">
                        <h2 id={titleId} className="text-xl font-bold tracking-tight text-heading">
                            {title}
                        </h2>
                        <p id={descriptionId} className="text-sm leading-relaxed text-body">
                            {description}
                        </p>
                    </div>
                </div>

                {detailText && (
                    <div className="mt-4 rounded-base border border-default bg-neutral-secondary-low px-4 py-3 text-sm font-semibold text-heading">
                        {detailText}
                    </div>
                )}

                {(reasonLabel !== undefined || onReasonChange !== undefined) && (
                    <div className="mt-4 space-y-1.5">
                        {reasonLabel && (
                            <label
                                htmlFor={reasonId}
                                className="block text-sm font-semibold text-heading"
                            >
                                {reasonLabel}
                            </label>
                        )}
                        <textarea
                            id={reasonId}
                            rows={3}
                            value={reasonValue}
                            maxLength={reasonMaxLength}
                            placeholder={reasonPlaceholder}
                            disabled={isProcessing}
                            onChange={(event) => onReasonChange?.(event.target.value)}
                            className="w-full rounded-base border border-default-medium bg-neutral-secondary-low px-3 py-2 text-sm text-heading placeholder:text-body focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                        />
                        {reasonMaxLength !== undefined && (
                            <p className="text-right text-xs text-body">
                                {reasonValue.length}/{reasonMaxLength}
                            </p>
                        )}
                    </div>
                )}

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        ref={cancelButtonRef}
                        type="button"
                        disabled={isProcessing}
                        onClick={onCancel}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-base border border-default-medium bg-nav-card px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <svg
                            className="size-4 shrink-0"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 18 18 6M6 6l12 12"
                            />
                        </svg>
                        {cancelLabel}
                    </button>

                    <button
                        type="button"
                        disabled={isProcessing}
                        onClick={onConfirm}
                        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-base border px-4 py-2.5 text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${confirmClasses}`}
                    >
                        <svg
                            className="size-4 shrink-0"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m4.5 12.75 6 6 9-13.5"
                            />
                        </svg>
                        {isProcessing ? processingLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
