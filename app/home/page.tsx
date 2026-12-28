'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import DigitalPassModal from "@/components/DigitalPassModal";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
    HOME_STUDENT_PROFILE,
    MUNICIPAL_NOTICES,
    SHIFT_FILTER_OPTIONS,
    SHIFT_LABELS,
    computePassEligibility,
    filterTripsByShift,
    formatTripDeparture,
    getTripShift,
    selectMunicipalTrips,
} from "@/lib/home";
import { getCurrentUserId } from "@/lib/session";
import { toStudentPassProfile } from "@/lib/user";
import { readDocuments } from "@/services/documents";
import { readTrips } from "@/services/trips";
import { getUserProfile } from "@/services/users";
import { DocumentType } from "@/types/document";
import { PassStatusTone, ShiftFilter, StudentPassProfile } from "@/types/home";
import { TripType } from "@/types/trip";

const DOCS_ERROR_MESSAGE = "Não foi possível carregar seus documentos.";
const TRIPS_ERROR_MESSAGE = "Não foi possível carregar as viagens.";

const BADGE_CLASSES: Record<PassStatusTone, string> = {
    approved: "border border-status-approved/30 bg-status-approved/15 text-heading",
    pending: "border border-status-pending/30 bg-status-pending/15 text-heading",
    rejected: "border border-status-rejected/30 bg-status-rejected/15 text-heading",
};

const PROGRESS_FILL_CLASSES: Record<PassStatusTone, string> = {
    approved: "bg-status-approved",
    pending: "bg-status-pending",
    rejected: "bg-status-rejected",
};

export interface HomeDashboardViewProps {
    profile?: StudentPassProfile;
    documents: DocumentType[];
    isDocsLoading: boolean;
    docsError: string | null;
    trips: TripType[];
    isTripsLoading: boolean;
    tripsError: string | null;
    selectedShift: ShiftFilter;
    isPassModalOpen: boolean;
    onSelectShift: (shift: ShiftFilter) => void;
    onOpenPassModal: () => void;
    onClosePassModal: () => void;
    onRetryDocuments: () => void;
    onRetryTrips: () => void;
}

export function HomeDashboardView({
    profile = HOME_STUDENT_PROFILE,
    documents,
    isDocsLoading,
    docsError,
    trips,
    isTripsLoading,
    tripsError,
    selectedShift,
    isPassModalOpen,
    onSelectShift,
    onOpenPassModal,
    onClosePassModal,
    onRetryDocuments,
    onRetryTrips,
}: HomeDashboardViewProps): React.JSX.Element {
    const eligibility = computePassEligibility(documents);
    const municipalTrips = selectMunicipalTrips(trips);
    const visibleTrips = filterTripsByShift(municipalTrips, selectedShift).slice(0, 4);

    const docsQuickBadge = isDocsLoading
        ? "Carregando..."
        : docsError
          ? "Indisponível"
          : eligibility.quickActionBadge;

    const tripsQuickBadge = isTripsLoading
        ? "Carregando..."
        : tripsError
          ? "Indisponível"
          : municipalTrips.length === 1
            ? "1 rota ativa"
            : `${municipalTrips.length} rotas ativas`;

    return (
        <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
            <header className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-heading">
                    Olá, {profile.name}
                </h1>
                <p className="text-base text-body">
                    Acompanhe seu passe escolar e os horários das viagens de hoje.
                </p>
            </header>

            <section
                aria-label="Status do passe escolar"
                className="rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs"
            >
                {isDocsLoading ? (
                    <div className="py-4">
                        <LoadingSpinner />
                    </div>
                ) : docsError ? (
                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <span className="inline-flex items-center rounded-full border border-status-rejected/30 bg-status-rejected/15 px-3 py-1 text-xs font-semibold text-heading">
                                Erro ao consultar documentos
                            </span>
                            <p className="mt-2 text-sm text-body">{docsError}</p>
                        </div>
                        <button
                            type="button"
                            onClick={onRetryDocuments}
                            className="inline-flex shrink-0 items-center justify-center rounded-base border border-default bg-neutral-secondary-low px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Tentar novamente
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                        <div className="max-w-2xl space-y-3">
                            <span
                                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${BADGE_CLASSES[eligibility.tone]}`}
                            >
                                {eligibility.badgeLabel}
                            </span>

                            <h2 className="text-2xl font-bold tracking-tight text-heading">
                                {eligibility.title}
                            </h2>
                            <p className="text-sm leading-relaxed text-body">
                                {eligibility.description}
                            </p>

                            <div className="space-y-1.5 pt-1">
                                <div className="flex items-center justify-between text-xs font-medium text-body">
                                    <span>
                                        {eligibility.approvedCount} de {eligibility.totalRequired}{" "}
                                        documentos aprovados
                                    </span>
                                    <span>{eligibility.progressPercent}%</span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-valuenow={eligibility.approvedCount}
                                    aria-valuemin={0}
                                    aria-valuemax={eligibility.totalRequired}
                                    aria-label="Progresso de aprovação dos documentos obrigatórios"
                                    className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-secondary-medium"
                                >
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${PROGRESS_FILL_CLASSES[eligibility.tone]}`}
                                        style={{ width: `${eligibility.progressPercent}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="shrink-0">
                            {eligibility.state === "APPROVED" ? (
                                <button
                                    type="button"
                                    onClick={onOpenPassModal}
                                    className="inline-flex w-full items-center justify-center rounded-base bg-brand px-5 py-3 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium sm:w-auto"
                                >
                                    {eligibility.ctaLabel}
                                </button>
                            ) : (
                                <Link
                                    href="/documents"
                                    className="inline-flex w-full items-center justify-center rounded-base bg-brand px-5 py-3 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium sm:w-auto"
                                >
                                    {eligibility.ctaLabel}
                                </Link>
                            )}
                        </div>
                    </div>
                )}
            </section>

            <section aria-label="Ações rápidas" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Link
                    href="/documents"
                    className="group flex flex-col justify-between rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/15 text-heading dark:text-brand">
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
                                    d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                                />
                            </svg>
                        </span>
                        <h2 className="mt-4 text-lg font-semibold text-heading">Meus Documentos</h2>
                        <p className="mt-1 text-sm text-body">
                            Envie e acompanhe a validação do seu passe escolar.
                        </p>
                    </div>
                    <span className="mt-4 inline-flex w-fit items-center rounded-full border border-default bg-neutral-secondary-low px-2.5 py-0.5 text-xs font-semibold text-heading">
                        {docsQuickBadge}
                    </span>
                </Link>

                <Link
                    href="/trips"
                    className="group flex flex-col justify-between rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/15 text-heading dark:text-brand">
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
                                    d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                />
                            </svg>
                        </span>
                        <h2 className="mt-4 text-lg font-semibold text-heading">
                            Horários e Viagens
                        </h2>
                        <p className="mt-1 text-sm text-body">
                            Consulte rotas e saídas do transporte escolar.
                        </p>
                    </div>
                    <span className="mt-4 inline-flex w-fit items-center rounded-full border border-default bg-neutral-secondary-low px-2.5 py-0.5 text-xs font-semibold text-heading">
                        {tripsQuickBadge}
                    </span>
                </Link>

                <Link
                    href="/user"
                    className="group flex flex-col justify-between rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/15 text-heading dark:text-brand">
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
                                    d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
                                />
                            </svg>
                        </span>
                        <h2 className="mt-4 text-lg font-semibold text-heading">Meu Perfil</h2>
                        <p className="mt-1 text-sm text-body">
                            Confira seus dados e preferências da conta.
                        </p>
                    </div>
                    <span className="mt-4 inline-flex w-fit items-center rounded-full border border-default bg-neutral-secondary-low px-2.5 py-0.5 text-xs font-semibold text-heading">
                        Instituição, turno e cadastro
                    </span>
                </Link>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <section aria-label="Próximas viagens" className="space-y-4 lg:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl font-bold tracking-tight text-heading">
                            Próximas Viagens
                        </h2>
                        <Link
                            href="/trips"
                            className="text-sm font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Ver todas as viagens
                        </Link>
                    </div>

                    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por turno">
                        {SHIFT_FILTER_OPTIONS.map((option) => {
                            const isActive = selectedShift === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => onSelectShift(option.value)}
                                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium ${
                                        isActive
                                            ? "border-brand bg-brand text-brand-text"
                                            : "border-default bg-neutral-primary-soft text-heading hover:bg-neutral-secondary-medium"
                                    }`}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>

                    {isTripsLoading ? (
                        <div className="rounded-base border border-default bg-neutral-primary-soft p-6">
                            <LoadingSpinner />
                        </div>
                    ) : tripsError ? (
                        <div className="flex flex-col items-start justify-between gap-4 rounded-base border border-default bg-neutral-primary-soft p-6 sm:flex-row sm:items-center">
                            <div>
                                <span className="inline-flex items-center rounded-full border border-status-rejected/30 bg-status-rejected/15 px-3 py-1 text-xs font-semibold text-heading">
                                    Erro ao carregar viagens
                                </span>
                                <p className="mt-2 text-sm text-body">{tripsError}</p>
                            </div>
                            <button
                                type="button"
                                onClick={onRetryTrips}
                                className="inline-flex shrink-0 items-center justify-center rounded-base border border-default bg-neutral-secondary-low px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                            >
                                Tentar novamente
                            </button>
                        </div>
                    ) : visibleTrips.length === 0 ? (
                        <div className="rounded-base border border-default bg-neutral-primary-soft p-6 text-center">
                            <p className="text-sm font-medium text-heading">
                                Nenhuma viagem encontrada para este turno.
                            </p>
                            <p className="mt-1 text-sm text-body">
                                Tente outro período ou consulte a lista completa de rotas.
                            </p>
                            {selectedShift !== "ALL" && (
                                <button
                                    type="button"
                                    onClick={() => onSelectShift("ALL")}
                                    className="mt-4 inline-flex items-center justify-center rounded-base border border-default bg-neutral-secondary-low px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                >
                                    Mostrar todos os turnos
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {visibleTrips.map((trip, index) => {
                                const shift = getTripShift(trip.departureTime);
                                const cardContent = (
                                    <div className="flex h-full flex-col justify-between gap-3">
                                        <div className="space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-medium text-body">
                                                    {formatTripDeparture(trip.departureTime)}
                                                </span>
                                                {shift && (
                                                    <span className="inline-flex items-center rounded-full border border-brand/30 bg-brand/15 px-2.5 py-0.5 text-xs font-semibold text-heading dark:text-brand">
                                                        {SHIFT_LABELS[shift]}
                                                    </span>
                                                )}
                                            </div>
                                            <h3 className="text-base font-semibold text-heading">
                                                {trip.origin} → {trip.destination}
                                            </h3>
                                            {trip.details && (
                                                <p className="text-sm text-body">{trip.details}</p>
                                            )}
                                        </div>

                                        {trip.id !== undefined && (
                                            <span className="text-xs font-semibold text-heading underline decoration-brand underline-offset-4">
                                                Ver detalhes
                                            </span>
                                        )}
                                    </div>
                                );

                                if (trip.id !== undefined) {
                                    return (
                                        <Link
                                            key={trip.id}
                                            href={`/trips/${trip.id}`}
                                            className="rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                        >
                                            {cardContent}
                                        </Link>
                                    );
                                }

                                return (
                                    <article
                                        key={`trip-${trip.origin}-${trip.destination}-${trip.departureTime}-${index}`}
                                        className="rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs"
                                    >
                                        {cardContent}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                <aside aria-label="Avisos da Secretaria" className="space-y-4">
                    <h2 className="text-xl font-bold tracking-tight text-heading">
                        Avisos da Secretaria
                    </h2>
                    <div className="space-y-3">
                        {MUNICIPAL_NOTICES.map((notice) => (
                            <article
                                key={notice.id}
                                className="rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center rounded-full border border-brand/30 bg-brand/15 px-2.5 py-0.5 text-xs font-semibold text-heading dark:text-brand">
                                        {notice.category}
                                    </span>
                                    <span className="text-xs text-body">{notice.dateLabel}</span>
                                </div>
                                <h3 className="mt-3 text-sm font-semibold text-heading">
                                    {notice.title}
                                </h3>
                                <p className="mt-1.5 text-sm leading-relaxed text-body">
                                    {notice.body}
                                </p>
                            </article>
                        ))}
                    </div>
                </aside>
            </div>

            <DigitalPassModal
                isOpen={isPassModalOpen}
                onClose={onClosePassModal}
                profile={profile}
            />
        </div>
    );
}

export default function HomePage(): React.JSX.Element {
    const [profile, setProfile] = useState<StudentPassProfile>(HOME_STUDENT_PROFILE);
    const [documents, setDocuments] = useState<DocumentType[]>([]);
    const [isDocsLoading, setIsDocsLoading] = useState<boolean>(true);
    const [docsError, setDocsError] = useState<string | null>(null);

    const [trips, setTrips] = useState<TripType[]>([]);
    const [isTripsLoading, setIsTripsLoading] = useState<boolean>(true);
    const [tripsError, setTripsError] = useState<string | null>(null);

    const [selectedShift, setSelectedShift] = useState<ShiftFilter>("ALL");
    const [isPassModalOpen, setIsPassModalOpen] = useState<boolean>(false);

    const mountedRef = useRef<boolean>(true);
    const docsRequestIdRef = useRef<number>(0);
    const tripsRequestIdRef = useRef<number>(0);

    useEffect(() => {
        mountedRef.current = true;
        const docsRequestId = ++docsRequestIdRef.current;
        const tripsRequestId = ++tripsRequestIdRef.current;
        const userId = getCurrentUserId();

        const loadDashboard = async (): Promise<void> => {
            const [docsResult, tripsResult, profileResult] = await Promise.allSettled([
                readDocuments(userId),
                readTrips(),
                getUserProfile(userId),
            ]);

            if (!mountedRef.current) {
                return;
            }

            if (profileResult.status === "fulfilled") {
                setProfile(toStudentPassProfile(profileResult.value));
            }

            if (docsRequestId === docsRequestIdRef.current) {
                if (docsResult.status === "fulfilled") {
                    setDocuments(docsResult.value);
                    setDocsError(null);
                } else {
                    setDocsError(DOCS_ERROR_MESSAGE);
                }
                setIsDocsLoading(false);
            }

            if (tripsRequestId === tripsRequestIdRef.current) {
                if (tripsResult.status === "fulfilled") {
                    setTrips(tripsResult.value);
                    setTripsError(null);
                } else {
                    setTripsError(TRIPS_ERROR_MESSAGE);
                }
                setIsTripsLoading(false);
            }
        };

        void loadDashboard();

        return () => {
            mountedRef.current = false;
        };
    }, []);

    const handleRetryDocuments = useCallback(async (): Promise<void> => {
        const requestId = ++docsRequestIdRef.current;
        setIsDocsLoading(true);
        setDocsError(null);

        try {
            const data = await readDocuments(getCurrentUserId());
            if (!mountedRef.current || requestId !== docsRequestIdRef.current) {
                return;
            }
            setDocuments(data);
        } catch {
            if (!mountedRef.current || requestId !== docsRequestIdRef.current) {
                return;
            }
            setDocsError(DOCS_ERROR_MESSAGE);
        } finally {
            if (mountedRef.current && requestId === docsRequestIdRef.current) {
                setIsDocsLoading(false);
            }
        }
    }, []);

    const handleRetryTrips = useCallback(async (): Promise<void> => {
        const requestId = ++tripsRequestIdRef.current;
        setIsTripsLoading(true);
        setTripsError(null);

        try {
            const data = await readTrips();
            if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
                return;
            }
            setTrips(data);
        } catch {
            if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
                return;
            }
            setTripsError(TRIPS_ERROR_MESSAGE);
        } finally {
            if (mountedRef.current && requestId === tripsRequestIdRef.current) {
                setIsTripsLoading(false);
            }
        }
    }, []);

    return (
        <HomeDashboardView
            profile={profile}
            documents={documents}
            isDocsLoading={isDocsLoading}
            docsError={docsError}
            trips={trips}
            isTripsLoading={isTripsLoading}
            tripsError={tripsError}
            selectedShift={selectedShift}
            isPassModalOpen={isPassModalOpen}
            onSelectShift={setSelectedShift}
            onOpenPassModal={() => setIsPassModalOpen(true)}
            onClosePassModal={() => setIsPassModalOpen(false)}
            onRetryDocuments={() => {
                void handleRetryDocuments();
            }}
            onRetryTrips={() => {
                void handleRetryTrips();
            }}
        />
    );
}
