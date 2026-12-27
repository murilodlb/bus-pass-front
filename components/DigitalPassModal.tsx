'use client';

import { useEffect, useId, useMemo, useRef } from "react";
import BrandLogo from "@/components/BrandLogo";
import { generateQrMatrix } from "@/lib/home";
import { StudentPassProfile } from "@/types/home";

export interface DigitalPassModalProps {
    isOpen: boolean;
    onClose: () => void;
    profile: StudentPassProfile;
}

export default function DigitalPassModal({
    isOpen,
    onClose,
    profile,
}: DigitalPassModalProps): React.JSX.Element | null {
    const titleId = useId();
    const closeButtonRef = useRef<HTMLButtonElement | null>(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        const previousFocusedElement =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;

        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                onCloseRef.current();
                return;
            }
            if (event.key === "Tab") {
                event.preventDefault();
                closeButtonRef.current?.focus();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
            previousFocusedElement?.focus();
        };
    }, [isOpen]);

    const qrModules = useMemo(() => {
        const matrix = generateQrMatrix(profile.verificationCode);
        const coords: Array<{ x: number; y: number }> = [];
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c]) {
                    coords.push({ x: c, y: r });
                }
            }
        }
        return coords;
    }, [profile.verificationCode]);

    if (!isOpen) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-100 flex items-center justify-center overflow-y-auto bg-hero-scrim/70 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-base border border-default bg-neutral-primary-soft p-6 text-heading shadow-xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <BrandLogo size="sm" surface="theme" />
                        <span className="inline-flex items-center rounded-full border border-status-approved/30 bg-status-approved/15 px-2.5 py-0.5 text-xs font-semibold text-heading">
                            Ativa
                        </span>
                    </div>

                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar carteirinha digital"
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-base border border-default bg-neutral-secondary-low text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        <svg
                            className="size-4"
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
                    </button>
                </div>

                <div className="mt-4">
                    <h2 id={titleId} className="text-xl font-bold tracking-tight text-heading">
                        Carteirinha Estudantil Digital
                    </h2>
                    <p className="mt-1 text-sm text-body">{profile.name}</p>
                </div>

                <div className="mt-5 flex flex-col items-center">
                    <div className="inline-flex flex-col items-center rounded-lg border border-default bg-white p-4 shadow-xs">
                        <svg
                            viewBox="0 0 21 21"
                            className="size-44"
                            shapeRendering="crispEdges"
                            role="img"
                            aria-label={`QR Code da carteirinha estudantil, código ${profile.verificationCode}`}
                        >
                            <rect width={21} height={21} fill="#FFFFFF" />
                            {qrModules.map(({ x, y }) => (
                                <rect
                                    key={`${y}-${x}`}
                                    x={x}
                                    y={y}
                                    width={1}
                                    height={1}
                                    fill="#0F172A"
                                />
                            ))}
                        </svg>
                        <span className="mt-3 font-mono text-xs font-semibold tracking-wider text-brand-text">
                            {profile.verificationCode}
                        </span>
                        <span className="mt-1 text-[11px] font-medium text-brand-text/75">
                            QR Code ilustrativo (modo demonstração)
                        </span>
                    </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3 rounded-base border border-default bg-neutral-secondary-low p-4 text-sm">
                    <div>
                        <dt className="text-xs font-medium text-body">Instituição</dt>
                        <dd className="mt-0.5 font-semibold text-heading">{profile.institution}</dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-body">Turno</dt>
                        <dd className="mt-0.5 font-semibold text-heading">{profile.shift}</dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-body">Validade</dt>
                        <dd className="mt-0.5 font-semibold text-heading">{profile.validity}</dd>
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-body">Matrícula</dt>
                        <dd className="mt-0.5 font-mono text-xs font-semibold text-heading">
                            {profile.registrationCode}
                        </dd>
                    </div>
                </dl>

                <p className="mt-4 text-center text-xs leading-relaxed text-body">
                    Apresente este QR Code ao motorista no embarque. Não há reserva de assento no
                    transporte escolar municipal.
                </p>
            </div>
        </div>
    );
}
