'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import DigitalPassModal from "@/components/DigitalPassModal";
import LoadingSpinner from "@/components/LoadingSpinner";
import { parseApiError } from "@/lib/api-errors";
import { formatCredentialValidity, normalizeRequirementStatus } from "@/lib/credentials";
import { REQUIRED_DOCUMENT_CODES, getDocumentLabel, normalizeDocumentCode } from "@/lib/documents";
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
import { mergeUserProfile, toStudentPassProfile } from "@/lib/user";
import { getStudentCredentialStatus } from "@/services/credentials";
import { readDocuments } from "@/services/documents";
import { readTrips } from "@/services/trips";
import { getStudentProfile, getUserById } from "@/services/users";
import {
    CredentialDocumentRequirement,
    StudentCredentialStatusResponse,
} from "@/types/credential";
import { BackendDocumentCode, DocumentDisplayStatus, DocumentType } from "@/types/document";
import { PassStatusTone, ShiftFilter, StudentPassProfile } from "@/types/home";
import { TripType } from "@/types/trip";

const DOCS_ERROR_MESSAGE = "Não foi possível carregar seus documentos.";
const CREDENTIAL_ERROR_MESSAGE = "Não foi possível consultar o status da sua carteirinha.";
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

const REQUIREMENT_STATUS_BADGES: Record<
    DocumentDisplayStatus,
    { label: string; className: string }
> = {
    APROVADO: {
        label: "Aprovado",
        className: BADGE_CLASSES.approved,
    },
    PENDENTE: {
        label: "Em Análise",
        className: BADGE_CLASSES.pending,
    },
    REJEITADO: {
        label: "Rejeitado",
        className: BADGE_CLASSES.rejected,
    },
    "NÃO ENVIADO": {
        label: "Pendente de Envio",
        className: BADGE_CLASSES.pending,
    },
};

interface NormalizedChecklistRequirement {
    code: BackendDocumentCode;
    label: string;
    status: DocumentDisplayStatus;
    rejectionReason: string | null;
}

function buildMandatoryChecklist(
    requirements: CredentialDocumentRequirement[]
): NormalizedChecklistRequirement[] {
    const byCode = new Map<BackendDocumentCode, CredentialDocumentRequirement>();
    for (const item of requirements) {
        const code = normalizeDocumentCode(item.type);
        if (code) {
            byCode.set(code, item);
        }
    }

    return REQUIRED_DOCUMENT_CODES.map((code) => {
        const found = byCode.get(code);
        const trimmedReason = found?.rejectionReason?.trim() ?? "";
        return {
            code,
            label: getDocumentLabel(code),
            status: normalizeRequirementStatus(found?.status ?? "NAO_ENVIADO"),
            rejectionReason: trimmedReason || null,
        };
    });
}

function computeChecklistQuickBadge(
    credentialStatus: StudentCredentialStatusResponse
): string {
    if (credentialStatus.credential?.status === "ATIVA") {
        return "3/3 aprovados";
    }
    if (credentialStatus.credential?.status === "REVOGADA") {
        return "Carteirinha revogada";
    }
    if (credentialStatus.credential?.status === "EXPIRADA") {
        return "Carteirinha expirada";
    }
    const items = buildMandatoryChecklist(credentialStatus.documentRequirements);
    const rejectedCount = items.filter((item) => item.status === "REJEITADO").length;
    if (rejectedCount > 0) {
        return rejectedCount === 1 ? "1 rejeitado" : `${rejectedCount} rejeitados`;
    }
    const missingCount = items.filter((item) => item.status === "NÃO ENVIADO").length;
    if (missingCount > 0) {
        return missingCount === 1 ? "1 pendente de envio" : `${missingCount} pendentes`;
    }
    const pendingCount = items.filter((item) => item.status === "PENDENTE").length;
    if (pendingCount > 0) {
        return `${pendingCount} em análise`;
    }
    if (!credentialStatus.profileCompleted) {
        return "Perfil incompleto";
    }
    return "3/3 aprovados";
}

export interface HomeDashboardViewProps {
    profile?: StudentPassProfile;
    userNotFoundId?: number | null;
    userError?: string | null;
    documents: DocumentType[];
    isDocsLoading: boolean;
    docsError: string | null;
    credentialStatus?: StudentCredentialStatusResponse | null;
    isCredentialLoading?: boolean;
    credentialError?: string | null;
    trips: TripType[];
    isTripsLoading: boolean;
    tripsError: string | null;
    selectedShift: ShiftFilter;
    isPassModalOpen: boolean;
    onSelectShift: (shift: ShiftFilter) => void;
    onOpenPassModal: () => void;
    onClosePassModal: () => void;
    onRetryUser?: () => void;
    onRetryDocuments: () => void;
    onRetryCredential?: () => void;
    onRetryTrips: () => void;
}

export function HomeDashboardView({
    profile = HOME_STUDENT_PROFILE,
    userNotFoundId = null,
    userError = null,
    documents,
    isDocsLoading,
    docsError,
    credentialStatus,
    isCredentialLoading = false,
    credentialError = null,
    trips,
    isTripsLoading,
    tripsError,
    selectedShift,
    isPassModalOpen,
    onSelectShift,
    onOpenPassModal,
    onClosePassModal,
    onRetryUser,
    onRetryDocuments,
    onRetryCredential,
    onRetryTrips,
}: HomeDashboardViewProps): React.JSX.Element {
    const eligibility = computePassEligibility(documents);
    const municipalTrips = selectMunicipalTrips(trips);
    const visibleTrips = filterTripsByShift(municipalTrips, selectedShift).slice(0, 4);

    const hasCredentialMode =
        credentialStatus !== undefined || isCredentialLoading || Boolean(credentialError);

    const docsQuickBadge = hasCredentialMode
        ? isCredentialLoading && !credentialStatus
            ? "Carregando..."
            : credentialError && !credentialStatus
              ? "Indisponível"
              : credentialStatus
                ? computeChecklistQuickBadge(credentialStatus)
                : eligibility.quickActionBadge
        : isDocsLoading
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

    const renderCredentialStatusCard = (): React.JSX.Element => {
        if (isCredentialLoading && !credentialStatus) {
            return (
                <div className="py-4">
                    <LoadingSpinner />
                </div>
            );
        }

        if (credentialError && !credentialStatus) {
            return (
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <span className="inline-flex items-center rounded-full border border-status-rejected/30 bg-status-rejected/15 px-3 py-1 text-xs font-semibold text-heading">
                            Erro ao consultar carteirinha
                        </span>
                        <p className="mt-2 text-sm text-body">{credentialError}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onRetryCredential ?? onRetryDocuments}
                        className="inline-flex shrink-0 items-center justify-center rounded-base border border-default bg-neutral-secondary-low px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Tentar novamente
                    </button>
                </div>
            );
        }

        if (!credentialStatus) {
            return (
                <div className="py-4">
                    <LoadingSpinner />
                </div>
            );
        }

        const credential = credentialStatus.credential;

        if (credential?.status === "ATIVA") {
            return (
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="max-w-2xl space-y-3">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${BADGE_CLASSES.approved}`}
                        >
                            <span
                                className="size-2 rounded-full bg-status-approved animate-pulse"
                                aria-hidden="true"
                            />
                            Carteirinha Estudantil Liberada
                        </span>

                        <h2 className="text-2xl font-bold tracking-tight text-heading">
                            Sua carteirinha digital está ativa
                        </h2>
                        <p className="text-sm leading-relaxed text-body">
                            Apresente o QR Code ao motorista no embarque. Validade:{" "}
                            <span className="font-semibold text-heading">
                                {formatCredentialValidity(credential.validUntil)}
                            </span>
                            .
                        </p>
                    </div>

                    <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={onOpenPassModal}
                            className="inline-flex w-full items-center justify-center rounded-base bg-brand px-5 py-3 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium sm:w-auto"
                        >
                            Ver Carteirinha Digital
                        </button>
                        <Link
                            href={`/verify/${encodeURIComponent(credential.qrCodeToken)}`}
                            className="inline-flex w-full items-center justify-center rounded-base border border-default bg-neutral-secondary-low px-4 py-3 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium sm:w-auto"
                        >
                            Testar validação
                        </Link>
                    </div>
                </div>
            );
        }

        if (credential?.status === "REVOGADA" || credential?.status === "EXPIRADA") {
            const isRevoked = credential.status === "REVOGADA";
            const statusTitle = isRevoked ? "Carteirinha Revogada" : "Carteirinha Expirada";
            const reason = credential.revocationReason?.trim() ?? "";

            return (
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-2xl space-y-3">
                        <span
                            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${BADGE_CLASSES.rejected}`}
                        >
                            {statusTitle}
                        </span>

                        <h2 className="text-2xl font-bold tracking-tight text-heading">
                            {statusTitle}
                        </h2>
                        <p className="text-sm leading-relaxed text-body">
                            {isRevoked
                                ? "Sua carteirinha foi suspensa pela Secretaria de Educação e não está válida para embarque."
                                : "A validade da sua carteirinha expirou. Atualize seus documentos para solicitar a renovação."}
                        </p>

                        {reason && (
                            <div
                                role="alert"
                                className="rounded-base border border-status-rejected/30 bg-status-rejected/10 p-3.5 text-sm text-red-700 dark:text-red-300"
                            >
                                <p className="font-semibold">
                                    {isRevoked ? "Motivo da revogação" : "Motivo da expiração"}
                                </p>
                                <p className="mt-1">{reason}</p>
                            </div>
                        )}
                    </div>

                    <div className="shrink-0">
                        <Link
                            href="/documents"
                            className="inline-flex w-full items-center justify-center rounded-base bg-brand px-5 py-3 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium sm:w-auto"
                        >
                            Gerenciar Documentos
                        </Link>
                    </div>
                </div>
            );
        }

        const checklist = buildMandatoryChecklist(credentialStatus.documentRequirements);
        const hasRejected = checklist.some((item) => item.status === "REJEITADO");
        const approvedCount = checklist.filter((item) => item.status === "APROVADO").length;

        return (
            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-2">
                        <span
                            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                                hasRejected ? BADGE_CLASSES.rejected : BADGE_CLASSES.pending
                            }`}
                        >
                            {hasRejected ? "Ação Necessária" : "Requisitos da Carteirinha"}
                        </span>
                        <h2 className="text-2xl font-bold tracking-tight text-heading">
                            Acompanhe os requisitos para liberar seu passe
                        </h2>
                        <p className="text-sm leading-relaxed text-body">
                            Complete seu perfil escolar e tenha os 3 documentos obrigatórios aprovados
                            ({approvedCount} de {checklist.length} aprovados).
                        </p>
                    </div>

                    <Link
                        href="/documents"
                        className="inline-flex shrink-0 items-center justify-center rounded-base bg-brand px-5 py-3 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        {hasRejected ? "Corrigir Documentos" : "Gerenciar Documentos"}
                    </Link>
                </div>

                <ul className="divide-y divide-default rounded-base border border-default bg-neutral-secondary-low">
                    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                            <p className="text-sm font-semibold text-heading">Perfil Escolar</p>
                            <p className="text-xs text-body">
                                Instituição de ensino, curso ou série e turno.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    credentialStatus.profileCompleted
                                        ? BADGE_CLASSES.approved
                                        : BADGE_CLASSES.pending
                                }`}
                            >
                                {credentialStatus.profileCompleted ? "Completo" : "Incompleto"}
                            </span>
                            {!credentialStatus.profileCompleted && (
                                <Link
                                    href="/user"
                                    className="text-xs font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                >
                                    Completar perfil
                                </Link>
                            )}
                        </div>
                    </li>

                    {checklist.map((item) => {
                        const badge = REQUIREMENT_STATUS_BADGES[item.status];
                        const actionHref =
                            item.status === "NÃO ENVIADO"
                                ? `/documents/new?type=${encodeURIComponent(item.code)}`
                                : "/documents";
                        const actionLabel =
                            item.status === "NÃO ENVIADO"
                                ? "Enviar documento"
                                : item.status === "REJEITADO"
                                  ? "Reenviar"
                                  : item.status === "PENDENTE"
                                    ? "Acompanhar"
                                    : null;

                        return (
                            <li key={item.code} className="space-y-2 p-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-sm font-semibold text-heading">
                                        {item.label}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3">
                                        <span
                                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                        >
                                            {badge.label}
                                        </span>
                                        {actionLabel && (
                                            <Link
                                                href={actionHref}
                                                className="text-xs font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                            >
                                                {actionLabel}
                                            </Link>
                                        )}
                                    </div>
                                </div>

                                {item.rejectionReason && (
                                    <p className="rounded-base border border-status-rejected/30 bg-status-rejected/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                                        {item.rejectionReason}
                                    </p>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        );
    };

    return (
        <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
            <header className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-heading">
                    {userError || userNotFoundId !== null ? "Olá" : `Olá, ${profile.name}`}
                </h1>
                <p className="text-base text-body">
                    Acompanhe seu passe escolar e os horários das viagens de hoje.
                </p>
            </header>

            {userError && (
                <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-base border border-status-rejected/40 bg-status-rejected/15 p-4 text-sm text-heading sm:flex-row sm:items-center sm:justify-between"
                >
                    <p>{userError}</p>
                    <button
                        type="button"
                        onClick={onRetryUser}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-neutral-primary px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Tentar novamente
                    </button>
                </div>
            )}

            {userNotFoundId !== null && !userError && (
                <div
                    role="status"
                    className="flex flex-col gap-3 rounded-base border border-status-pending/40 bg-status-pending/15 p-4 text-sm text-heading sm:flex-row sm:items-center sm:justify-between"
                >
                    <p>
                        Usuário #{userNotFoundId} não encontrado no servidor. Cadastre ou selecione
                        um usuário para liberar seu passe escolar.
                    </p>
                    <Link
                        href="/user"
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-neutral-primary px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Ir para Meu Perfil
                    </Link>
                </div>
            )}

            <section
                aria-label="Status do passe escolar"
                className="rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs"
            >
                {hasCredentialMode ? (
                    renderCredentialStatusCard()
                ) : isDocsLoading ? (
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
                credential={credentialStatus?.credential ?? null}
                allowDemoFallback={!credentialStatus}
                verificationBaseUrl={
                    typeof window !== "undefined" ? window.location.origin : undefined
                }
            />
        </div>
    );
}

export default function HomePage(): React.JSX.Element {
    const [profile, setProfile] = useState<StudentPassProfile>(HOME_STUDENT_PROFILE);
    const [userNotFoundId, setUserNotFoundId] = useState<number | null>(null);
    const [userError, setUserError] = useState<string | null>(null);
    const [documents, setDocuments] = useState<DocumentType[]>([]);
    const [isDocsLoading, setIsDocsLoading] = useState<boolean>(true);
    const [docsError, setDocsError] = useState<string | null>(null);

    const [credentialStatus, setCredentialStatus] =
        useState<StudentCredentialStatusResponse | null>(null);
    const [isCredentialLoading, setIsCredentialLoading] = useState<boolean>(true);
    const [credentialError, setCredentialError] = useState<string | null>(null);

    const [trips, setTrips] = useState<TripType[]>([]);
    const [isTripsLoading, setIsTripsLoading] = useState<boolean>(true);
    const [tripsError, setTripsError] = useState<string | null>(null);

    const [selectedShift, setSelectedShift] = useState<ShiftFilter>("ALL");
    const [isPassModalOpen, setIsPassModalOpen] = useState<boolean>(false);

    const mountedRef = useRef<boolean>(true);
    const userRequestIdRef = useRef<number>(0);
    const docsRequestIdRef = useRef<number>(0);
    const credentialRequestIdRef = useRef<number>(0);
    const tripsRequestIdRef = useRef<number>(0);
    const isRefreshingCredentialRef = useRef<boolean>(false);

    const refreshCredentialAndDocuments = useCallback(async (): Promise<void> => {
        if (isRefreshingCredentialRef.current) {
            return;
        }

        isRefreshingCredentialRef.current = true;
        const userRequestId = ++userRequestIdRef.current;
        const docsRequestId = ++docsRequestIdRef.current;
        const credentialRequestId = ++credentialRequestIdRef.current;
        const userId = getCurrentUserId();

        try {
            const [credentialResult, docsResult, userResult, studentProfileResult] =
                await Promise.allSettled([
                    getStudentCredentialStatus(userId),
                    readDocuments(userId),
                    getUserById(userId),
                    getStudentProfile(userId),
                ]);

            if (!mountedRef.current) {
                return;
            }

            if (userRequestId === userRequestIdRef.current) {
                if (userResult.status === "fulfilled") {
                    setUserError(null);
                    if (userResult.value !== null) {
                        const studentValue =
                            studentProfileResult.status === "fulfilled"
                                ? studentProfileResult.value
                                : null;
                        setUserNotFoundId(null);
                        setProfile(
                            toStudentPassProfile(
                                mergeUserProfile(userResult.value, studentValue),
                                { hasStudentProfile: studentValue !== null }
                            )
                        );
                    } else {
                        setUserNotFoundId(userId);
                        setProfile(HOME_STUDENT_PROFILE);
                    }
                } else {
                    setUserNotFoundId(null);
                    setUserError(
                        parseApiError(
                            userResult.reason,
                            "Não foi possível carregar os dados da sua conta."
                        ).message
                    );
                }
            }

            if (credentialRequestId === credentialRequestIdRef.current) {
                if (credentialResult.status === "fulfilled") {
                    setCredentialStatus(credentialResult.value);
                    setCredentialError(null);
                    if (credentialResult.value.credential === null) {
                        setIsPassModalOpen(false);
                    }
                } else {
                    setCredentialError(
                        parseApiError(credentialResult.reason, CREDENTIAL_ERROR_MESSAGE).message
                    );
                }
                setIsCredentialLoading(false);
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
        } finally {
            isRefreshingCredentialRef.current = false;
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        const userRequestId = ++userRequestIdRef.current;
        const docsRequestId = ++docsRequestIdRef.current;
        const credentialRequestId = ++credentialRequestIdRef.current;
        const tripsRequestId = ++tripsRequestIdRef.current;
        const userId = getCurrentUserId();

        const loadDashboard = async (): Promise<void> => {
            const [
                credentialResult,
                docsResult,
                tripsResult,
                userResult,
                studentProfileResult,
            ] = await Promise.allSettled([
                getStudentCredentialStatus(userId),
                readDocuments(userId),
                readTrips(),
                getUserById(userId),
                getStudentProfile(userId),
            ]);

            if (!mountedRef.current) {
                return;
            }

            if (userRequestId === userRequestIdRef.current) {
                if (userResult.status === "fulfilled") {
                    setUserError(null);
                    if (userResult.value !== null) {
                        const studentValue =
                            studentProfileResult.status === "fulfilled"
                                ? studentProfileResult.value
                                : null;
                        setUserNotFoundId(null);
                        setProfile(
                            toStudentPassProfile(
                                mergeUserProfile(userResult.value, studentValue),
                                { hasStudentProfile: studentValue !== null }
                            )
                        );
                    } else {
                        setUserNotFoundId(userId);
                        setProfile(HOME_STUDENT_PROFILE);
                    }
                } else {
                    setUserNotFoundId(null);
                    setUserError(
                        parseApiError(
                            userResult.reason,
                            "Não foi possível carregar os dados da sua conta."
                        ).message
                    );
                }
            }

            if (credentialRequestId === credentialRequestIdRef.current) {
                if (credentialResult.status === "fulfilled") {
                    setCredentialStatus(credentialResult.value);
                    setCredentialError(null);
                    if (credentialResult.value.credential === null) {
                        setIsPassModalOpen(false);
                    }
                } else {
                    setCredentialError(
                        parseApiError(credentialResult.reason, CREDENTIAL_ERROR_MESSAGE).message
                    );
                }
                setIsCredentialLoading(false);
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

        const handleFocusRefresh = (): void => {
            void refreshCredentialAndDocuments();
        };

        const handleVisibilityRefresh = (): void => {
            if (document.visibilityState === "visible") {
                void refreshCredentialAndDocuments();
            }
        };

        window.addEventListener("focus", handleFocusRefresh);
        document.addEventListener("visibilitychange", handleVisibilityRefresh);

        return () => {
            mountedRef.current = false;
            window.removeEventListener("focus", handleFocusRefresh);
            document.removeEventListener("visibilitychange", handleVisibilityRefresh);
        };
    }, [refreshCredentialAndDocuments]);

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

    const handleRetryCredential = useCallback(async (): Promise<void> => {
        const requestId = ++credentialRequestIdRef.current;
        setIsCredentialLoading(true);
        setCredentialError(null);

        try {
            const data = await getStudentCredentialStatus(getCurrentUserId());
            if (!mountedRef.current || requestId !== credentialRequestIdRef.current) {
                return;
            }
            setCredentialStatus(data);
        } catch (error) {
            if (!mountedRef.current || requestId !== credentialRequestIdRef.current) {
                return;
            }
            setCredentialError(parseApiError(error, CREDENTIAL_ERROR_MESSAGE).message);
        } finally {
            if (mountedRef.current && requestId === credentialRequestIdRef.current) {
                setIsCredentialLoading(false);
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

    const handleRetryUser = useCallback(async (): Promise<void> => {
        const requestId = ++userRequestIdRef.current;
        const userId = getCurrentUserId();
        setUserError(null);

        const [userResult, studentProfileResult] = await Promise.allSettled([
            getUserById(userId),
            getStudentProfile(userId),
        ]);

        if (!mountedRef.current || requestId !== userRequestIdRef.current) {
            return;
        }

        if (userResult.status === "fulfilled") {
            if (userResult.value !== null) {
                const studentValue =
                    studentProfileResult.status === "fulfilled"
                        ? studentProfileResult.value
                        : null;
                setUserNotFoundId(null);
                setProfile(
                    toStudentPassProfile(mergeUserProfile(userResult.value, studentValue), {
                        hasStudentProfile: studentValue !== null,
                    })
                );
            } else {
                setUserNotFoundId(userId);
                setProfile(HOME_STUDENT_PROFILE);
            }
        } else {
            setUserNotFoundId(null);
            setUserError(
                parseApiError(
                    userResult.reason,
                    "Não foi possível carregar os dados da sua conta."
                ).message
            );
        }
    }, []);

    return (
        <HomeDashboardView
            profile={profile}
            userNotFoundId={userNotFoundId}
            userError={userError}
            documents={documents}
            isDocsLoading={isDocsLoading}
            docsError={docsError}
            credentialStatus={credentialStatus}
            isCredentialLoading={isCredentialLoading}
            credentialError={credentialError}
            trips={trips}
            isTripsLoading={isTripsLoading}
            tripsError={tripsError}
            selectedShift={selectedShift}
            isPassModalOpen={isPassModalOpen}
            onSelectShift={setSelectedShift}
            onOpenPassModal={() => setIsPassModalOpen(true)}
            onClosePassModal={() => setIsPassModalOpen(false)}
            onRetryUser={() => {
                void handleRetryUser();
            }}
            onRetryDocuments={() => {
                void handleRetryDocuments();
            }}
            onRetryCredential={() => {
                void handleRetryCredential();
            }}
            onRetryTrips={() => {
                void handleRetryTrips();
            }}
        />
    );
}
