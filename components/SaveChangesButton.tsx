'use client';

import { useId } from "react";

export interface SaveChangesButtonProps {
    isDirty: boolean;
    isSubmitting: boolean;
    enforceDirty?: boolean;
    disabled?: boolean;
    label?: string;
    submittingLabel?: string;
    unchangedHint?: string | null;
    className?: string;
}

const DEFAULT_BUTTON_CLASS =
    "inline-flex min-h-11 items-center justify-center rounded-base border border-transparent bg-brand px-5 py-2.5 text-sm font-semibold leading-5 text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60";

const SaveChangesButton = ({
    isDirty,
    isSubmitting,
    enforceDirty = true,
    disabled = false,
    label = "Salvar alterações",
    submittingLabel = "Salvando...",
    unchangedHint = "Nenhuma alteração realizada",
    className = DEFAULT_BUTTON_CLASS,
}: SaveChangesButtonProps): React.JSX.Element => {
    const hintId = useId();
    const isBlockedByCleanState = enforceDirty && !isDirty;
    const isDisabled = disabled || isSubmitting || isBlockedByCleanState;
    const showHint = isBlockedByCleanState && !isSubmitting && Boolean(unchangedHint);

    return (
        <div className="flex flex-wrap items-center gap-3">
            {showHint && (
                <span id={hintId} className="text-xs text-body">
                    {unchangedHint}
                </span>
            )}
            <button
                type="submit"
                disabled={isDisabled}
                aria-describedby={showHint ? hintId : undefined}
                className={className}
            >
                {isSubmitting ? submittingLabel : label}
            </button>
        </div>
    );
};

export default SaveChangesButton;
