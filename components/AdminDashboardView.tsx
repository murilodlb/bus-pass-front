'use client';

import Link from "next/link";
import ConfirmActionModal from "@/components/ConfirmActionModal";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
    ADMIN_DOCUMENT_FILTER_OPTIONS,
    ADMIN_DOCUMENT_STATUS_LABELS,
    computeAdminKpis,
    computeDemandSummary,
    countDocumentsByStatus,
    filterAdminDocuments,
    isSafeFileUrl,
} from "@/lib/admin";
import { MAX_REJECTION_REASON_LENGTH, resolveDocumentFileUrl } from "@/lib/documents";
import {
    AdminDocumentReviewItem,
    AdminDocumentStatus,
    AdminDocumentStatusFilter,
    AdminFeedbackBanner,
    InstitutionShiftDemand,
} from "@/types/admin";

const BADGE_CLASSES: Record<AdminDocumentStatus, string> = {
    PENDENTE: "border border-status-pending/40 bg-status-pending/15 text-heading",
    APROVADO: "border border-status-approved/40 bg-status-approved/15 text-heading",
    REJEITADO: "border border-status-rejected/40 bg-status-rejected/15 text-heading",
};

const FEEDBACK_CLASSES: Record<AdminFeedbackBanner["tone"], string> = {
    success: "border border-status-approved/40 bg-status-approved/15 text-heading",
    warning: "border border-status-pending/40 bg-status-pending/15 text-heading",
    error: "border border-status-rejected/40 bg-status-rejected/15 text-heading",
};

export interface AdminDashboardViewProps {
    documents: readonly AdminDocumentReviewItem[];
    demandRows: readonly InstitutionShiftDemand[];
    statusFilter: AdminDocumentStatusFilter;
    searchQuery: string;
    tripsCount: number | null;
    isTripsLoading: boolean;
    tripsError: string | null;
    isDocumentsLoading?: boolean;
    documentsError?: string | null;
    isLivePendingOnly?: boolean;
    processingDocumentId: number | null;
    pendingRejection: AdminDocumentReviewItem | null;
    rejectionReason?: string;
    feedback: AdminFeedbackBanner | null;
    onStatusFilterChange: (filter: AdminDocumentStatusFilter) => void;
    onSearchQueryChange: (value: string) => void;
    onClearFilters: () => void;
    onApproveDocument: (item: AdminDocumentReviewItem) => void;
    onRequestReject: (item: AdminDocumentReviewItem) => void;
    onRejectionReasonChange?: (value: string) => void;
    onConfirmReject: () => void;
    onCancelReject: () => void;
    onDismissFeedback: () => void;
    onRetryTrips: () => void;
    onRetryDocuments?: () => void;
}

function DocumentRowActions({
    item,
    isBusy,
    isAnyBusy,
    onApproveDocument,
    onRequestReject,
}: {
    item: AdminDocumentReviewItem;
    isBusy: boolean;
    isAnyBusy: boolean;
    onApproveDocument: (item: AdminDocumentReviewItem) => void;
    onRequestReject: (item: AdminDocumentReviewItem) => void;
}): React.JSX.Element {
    const resolvedFileUrl = resolveDocumentFileUrl(item.filePath);
    const canOpenFile = resolvedFileUrl !== null && isSafeFileUrl(resolvedFileUrl);

    return (
        <div className="flex flex-wrap items-center gap-2">
            {canOpenFile && resolvedFileUrl ? (
                <a
                    href={resolvedFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-base border border-default-medium bg-nav-card px-3 py-2 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <svg
                        className="size-4 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                        />
                    </svg>
                    Ver Arquivo
                </a>
            ) : (
                <span className="inline-flex min-h-11 items-center rounded-base border border-default bg-neutral-secondary-low px-3 py-2 text-sm font-medium text-body">
                    Arquivo indisponível
                </span>
            )}

            {(item.status === "PENDENTE" || item.status === "REJEITADO") && (
                <button
                    type="button"
                    disabled={isAnyBusy}
                    onClick={() => onApproveDocument(item)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-base border border-status-approved/50 bg-status-approved/15 px-3 py-2 text-sm font-semibold text-heading transition-colors hover:bg-status-approved/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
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
                    {isBusy ? "Aprovando..." : "Aprovar"}
                </button>
            )}

            {item.status === "PENDENTE" && (
                <button
                    type="button"
                    disabled={isAnyBusy}
                    onClick={() => onRequestReject(item)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-base border border-danger/50 bg-danger/10 px-3 py-2 text-sm font-semibold text-heading transition-colors hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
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
                    Rejeitar
                </button>
            )}
        </div>
    );
}

export function AdminDashboardView({
    documents,
    demandRows,
    statusFilter,
    searchQuery,
    tripsCount,
    isTripsLoading,
    tripsError,
    isDocumentsLoading = false,
    documentsError = null,
    isLivePendingOnly = false,
    processingDocumentId,
    pendingRejection,
    rejectionReason = "",
    feedback,
    onStatusFilterChange,
    onSearchQueryChange,
    onClearFilters,
    onApproveDocument,
    onRequestReject,
    onRejectionReasonChange,
    onConfirmReject,
    onCancelReject,
    onDismissFeedback,
    onRetryTrips,
    onRetryDocuments,
}: AdminDashboardViewProps): React.JSX.Element {
    const kpis = computeAdminKpis(documents);
    const filterCounts = countDocumentsByStatus(documents);
    const filteredDocuments = filterAdminDocuments(documents, statusFilter, searchQuery);
    const demandSummary = computeDemandSummary(demandRows);
    const hasDemoItems = documents.some((item) => item.source === "demo");
    const visibleFilterOptions = isLivePendingOnly
        ? ADMIN_DOCUMENT_FILTER_OPTIONS.filter(
              (option) => option.value === "PENDENTE" || option.value === "ALL"
          )
        : ADMIN_DOCUMENT_FILTER_OPTIONS;
    const isAnyProcessing = processingDocumentId !== null;
    const isPendingRejectionBusy =
        pendingRejection !== null && processingDocumentId === pendingRejection.id;

    return (
        <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                    <h1 className="text-3xl font-bold tracking-tight text-heading">
                        Painel da Secretaria
                    </h1>
                    <p className="max-w-2xl text-base text-body">
                        Analise os documentos dos estudantes, acompanhe a demanda por turno e
                        gerencie as viagens do transporte escolar.
                    </p>
                </div>

                <Link
                    href="/admin/trips/new"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-base bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <svg
                        className="size-5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 4.5v15m7.5-7.5h-15"
                        />
                    </svg>
                    Nova Viagem
                </Link>
            </header>

            <section
                aria-label="Resumo da secretaria"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <article
                    className={`rounded-base border bg-neutral-primary-soft p-5 shadow-xs ${
                        kpis.pendingDocuments > 0
                            ? "border-status-pending/60"
                            : "border-default"
                    }`}
                >
                    <p className="text-sm font-medium text-body">Documentos para Analisar</p>
                    <p className="mt-2 text-3xl font-bold text-heading">{kpis.pendingDocuments}</p>
                    <a
                        href="#fila-documentos"
                        className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Ir para a fila
                    </a>
                </article>

                <article className="rounded-base border border-status-approved/40 bg-neutral-primary-soft p-5 shadow-xs">
                    <p className="text-sm font-medium text-body">Estudantes com Passe Ativo</p>
                    <p className="mt-2 text-3xl font-bold text-heading">
                        {isLivePendingOnly ? "—" : kpis.activeStudentPasses}
                    </p>
                    <p className="mt-3 text-sm text-body">
                        {isLivePendingOnly ? "Disponível em breve" : "Com documentação aprovada"}
                    </p>
                </article>

                <article className="rounded-base border border-status-rejected/40 bg-neutral-primary-soft p-5 shadow-xs">
                    <p className="text-sm font-medium text-body">Aguardando Reenvio</p>
                    <p className="mt-2 text-3xl font-bold text-heading">
                        {isLivePendingOnly ? "—" : kpis.rejectedDocuments}
                    </p>
                    <p className="mt-3 text-sm text-body">
                        {isLivePendingOnly ? "Disponível em breve" : "Documentos rejeitados"}
                    </p>
                </article>

                <article className="rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs">
                    <p className="text-sm font-medium text-body">Viagens Cadastradas</p>
                    <p className="mt-2 text-3xl font-bold text-heading">
                        {isTripsLoading ? "..." : tripsError || tripsCount === null ? "—" : tripsCount}
                    </p>
                    {tripsError ? (
                        <button
                            type="button"
                            onClick={onRetryTrips}
                            className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-base border border-default-medium bg-nav-card px-3 py-1.5 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Tentar novamente
                        </button>
                    ) : (
                        <Link
                            href="/admin/trips"
                            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Abrir viagens
                        </Link>
                    )}
                </article>
            </section>

            <section aria-label="Acesso rápido" className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Link
                    href="/admin/trips"
                    className="flex flex-col justify-between rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/15 text-heading">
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
                                    d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
                                />
                            </svg>
                        </span>
                        <h2 className="mt-4 text-lg font-bold text-heading">Gerenciar Viagens</h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-body">
                            Cadastre novas rotas, edite horários e acompanhe as viagens ativas.
                        </p>
                    </div>
                    <span className="mt-4 inline-flex items-center text-sm font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent">
                        Abrir viagens →
                    </span>
                </Link>

                <a
                    href="#fila-documentos"
                    className="flex flex-col justify-between rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs transition-colors hover:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/15 text-heading">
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
                        <h2 className="mt-4 text-lg font-bold text-heading">Analisar Documentos</h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-body">
                            Confira os comprovantes enviados e aprove ou solicite reenvio.
                        </p>
                    </div>
                    <div className="mt-4">
                        {kpis.pendingDocuments > 0 ? (
                            <span className="inline-flex items-center rounded-full border border-status-pending/40 bg-status-pending/15 px-3 py-1 text-xs font-semibold text-heading">
                                {kpis.pendingDocuments}{" "}
                                {kpis.pendingDocuments === 1 ? "pendente" : "pendentes"}
                            </span>
                        ) : (
                            <span className="text-sm font-semibold text-heading">
                                Fila em dia
                            </span>
                        )}
                    </div>
                </a>

                <article
                    aria-disabled="true"
                    className="flex flex-col justify-between rounded-base border border-dashed border-default-medium bg-neutral-secondary-low p-5 opacity-90"
                >
                    <div>
                        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-neutral-secondary-medium text-heading">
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
                                    d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"
                                />
                            </svg>
                        </span>
                        <h2 className="mt-4 text-lg font-bold text-heading">
                            Cadastro de Estudantes
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-body">
                            Consulta e edição da lista completa de estudantes cadastrados.
                        </p>
                    </div>
                    <span className="mt-4 inline-flex w-fit items-center rounded-full border border-status-pending/40 bg-status-pending/15 px-3 py-1 text-xs font-semibold text-heading">
                        Em breve
                    </span>
                </article>
            </section>

            <section
                id="fila-documentos"
                aria-label="Fila de análise de documentos"
                className="space-y-4 scroll-mt-6"
            >
                <div className="space-y-1">
                    <h2
                        id="fila-documentos-heading"
                        tabIndex={-1}
                        className="text-2xl font-bold tracking-tight text-heading focus:outline-none"
                    >
                        Análise de Documentos
                    </h2>
                    <p className="text-sm text-body">
                        Selecione um comprovante para visualizar, aprovar ou solicitar reenvio ao
                        estudante.
                    </p>
                    {hasDemoItems && (
                        <p className="text-sm font-medium text-body">
                            Exibindo dados de demonstração até a integração da listagem geral com o
                            servidor.
                        </p>
                    )}
                </div>

                {feedback && (
                    <div
                        role={feedback.tone === "error" ? "alert" : "status"}
                        className={`flex flex-col gap-3 rounded-base p-4 sm:flex-row sm:items-center sm:justify-between ${FEEDBACK_CLASSES[feedback.tone]}`}
                    >
                        <p className="text-sm font-semibold">{feedback.message}</p>
                        <button
                            type="button"
                            onClick={onDismissFeedback}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-neutral-primary-soft px-3 py-1.5 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Fechar aviso
                        </button>
                    </div>
                )}

                <div className="flex flex-col gap-4 rounded-base border border-default bg-neutral-primary-soft p-4 shadow-xs lg:flex-row lg:items-end lg:justify-between">
                    <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label="Filtrar documentos por situação"
                    >
                        {visibleFilterOptions.map((option) => {
                            const isActive = statusFilter === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => onStatusFilterChange(option.value)}
                                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium ${
                                        isActive
                                            ? "border-brand-strong bg-brand text-brand-text"
                                            : "border-default-medium bg-nav-card text-heading hover:bg-nav-card-hover"
                                    }`}
                                >
                                    <span>{option.label}</span>
                                    <span className="rounded-full bg-neutral-primary-soft/80 px-2 py-0.5 text-xs font-bold text-heading">
                                        {filterCounts[option.value]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="w-full lg:max-w-sm">
                        <label
                            htmlFor="admin-document-search"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Buscar por estudante, instituição ou documento
                        </label>
                        <div className="flex gap-2">
                            <input
                                id="admin-document-search"
                                type="search"
                                value={searchQuery}
                                onChange={(event) => onSearchQueryChange(event.target.value)}
                                placeholder="Ex.: Ana, ETEC ou declaração"
                                className="min-h-11 w-full rounded-base border border-default-medium bg-neutral-secondary-low px-3 py-2 text-sm text-heading placeholder:text-body focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-medium"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => onSearchQueryChange("")}
                                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-nav-card px-3 py-2 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                >
                                    Limpar
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {isDocumentsLoading ? (
                    <div className="rounded-base border border-default bg-neutral-primary-soft p-8 shadow-xs">
                        <LoadingSpinner />
                    </div>
                ) : documentsError ? (
                    <div
                        role="alert"
                        className="flex flex-col gap-3 rounded-base border border-status-rejected/40 bg-status-rejected/15 p-4 text-heading sm:flex-row sm:items-center sm:justify-between"
                    >
                        <p className="text-sm font-semibold">{documentsError}</p>
                        {onRetryDocuments && (
                            <button
                                type="button"
                                onClick={onRetryDocuments}
                                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-neutral-primary-soft px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                            >
                                Tentar novamente
                            </button>
                        )}
                    </div>
                ) : filteredDocuments.length === 0 ? (
                    <div className="rounded-base border border-default bg-neutral-primary-soft p-8 text-center shadow-xs">
                        {statusFilter === "PENDENTE" && !searchQuery.trim() ? (
                            <p className="text-base font-semibold text-heading">
                                Tudo em dia! Não há documentos aguardando análise no momento.
                            </p>
                        ) : (
                            <>
                                <p className="text-base font-semibold text-heading">
                                    Nenhum documento encontrado para os filtros selecionados.
                                </p>
                                <button
                                    type="button"
                                    onClick={onClearFilters}
                                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-base border border-default-medium bg-nav-card px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                                >
                                    Limpar filtros
                                </button>
                            </>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto rounded-base border border-default bg-neutral-primary-soft shadow-xs lg:block">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-default bg-neutral-secondary-low text-heading">
                                    <tr>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Estudante
                                        </th>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Instituição e Turno
                                        </th>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Documento
                                        </th>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Envio
                                        </th>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Situação
                                        </th>
                                        <th scope="col" className="px-4 py-3 font-semibold">
                                            Ações
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-default">
                                    {filteredDocuments.map((item) => (
                                        <tr key={item.id} className="align-top">
                                            <td className="px-4 py-4 font-semibold text-heading">
                                                {item.studentName}
                                            </td>
                                            <td className="px-4 py-4 text-body">
                                                {item.institution || item.shift ? (
                                                    <>
                                                        {item.institution && (
                                                            <p className="font-medium text-heading">
                                                                {item.institution}
                                                            </p>
                                                        )}
                                                        {item.shift && <p>{item.shift}</p>}
                                                    </>
                                                ) : (
                                                    <p>Não informado</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-medium text-heading">
                                                    {item.documentTypeLabel}
                                                </p>
                                                <p className="text-xs text-body">{item.fileName}</p>
                                            </td>
                                            <td className="px-4 py-4 whitespace-nowrap text-body">
                                                {item.submittedAt}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${BADGE_CLASSES[item.status]}`}
                                                >
                                                    {ADMIN_DOCUMENT_STATUS_LABELS[item.status]}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <DocumentRowActions
                                                    item={item}
                                                    isBusy={processingDocumentId === item.id}
                                                    isAnyBusy={isAnyProcessing}
                                                    onApproveDocument={onApproveDocument}
                                                    onRequestReject={onRequestReject}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="space-y-4 lg:hidden">
                            {filteredDocuments.map((item) => (
                                <article
                                    key={item.id}
                                    className="space-y-3 rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <h3 className="text-base font-bold text-heading">
                                                {item.studentName}
                                            </h3>
                                            {(item.institution || item.shift) && (
                                                <p className="text-sm text-body">
                                                    {[item.institution, item.shift]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                </p>
                                            )}
                                        </div>
                                        <span
                                            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${BADGE_CLASSES[item.status]}`}
                                        >
                                            {ADMIN_DOCUMENT_STATUS_LABELS[item.status]}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                        <div>
                                            <span className="font-semibold text-heading">
                                                {item.documentTypeLabel}
                                            </span>
                                            <p className="text-xs text-body">{item.fileName}</p>
                                        </div>
                                        <span className="text-body">
                                            Enviado em {item.submittedAt}
                                        </span>
                                    </div>

                                    <DocumentRowActions
                                        item={item}
                                        isBusy={processingDocumentId === item.id}
                                        isAnyBusy={isAnyProcessing}
                                        onApproveDocument={onApproveDocument}
                                        onRequestReject={onRequestReject}
                                    />
                                </article>
                            ))}
                        </div>
                    </>
                )}
            </section>

            <section aria-label="Demanda por instituição e turno" className="space-y-4">
                <div className="space-y-1">
                    <h2 className="text-2xl font-bold tracking-tight text-heading">
                        Demanda por Instituição e Turno
                    </h2>
                    <p className="text-sm text-body">
                        Total de estudantes distribuídos por instituição de ensino e período de
                        atendimento.
                    </p>
                </div>

                <div className="hidden overflow-x-auto rounded-base border border-default bg-neutral-primary-soft shadow-xs md:block">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-default bg-neutral-secondary-low text-heading">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    Instituição de Ensino
                                </th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">
                                    Manhã
                                </th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">
                                    Tarde
                                </th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">
                                    Noite
                                </th>
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    Total de Estudantes
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-default">
                            {demandSummary.rows.map((row) => (
                                <tr key={row.id}>
                                    <td className="px-4 py-4">
                                        <p className="font-semibold text-heading">
                                            {row.institution}
                                        </p>
                                        <p className="text-sm text-body">{row.educationLevel}</p>
                                    </td>
                                    <td className="px-4 py-4 text-right font-medium text-heading">
                                        {row.morning}
                                    </td>
                                    <td className="px-4 py-4 text-right font-medium text-heading">
                                        {row.afternoon}
                                    </td>
                                    <td className="px-4 py-4 text-right font-medium text-heading">
                                        {row.evening}
                                    </td>
                                    <td className="px-4 py-4">
                                        <div className="flex items-center gap-3">
                                            <span className="w-10 shrink-0 text-right font-bold text-heading">
                                                {row.total}
                                            </span>
                                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-secondary-medium">
                                                <div
                                                    className="h-full rounded-full bg-brand"
                                                    style={{ width: `${row.widthPercent}%` }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t-2 border-default bg-neutral-secondary-low font-bold text-heading">
                            <tr>
                                <td className="px-4 py-3">Total Geral</td>
                                <td className="px-4 py-3 text-right">
                                    {demandSummary.totals.morning}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    {demandSummary.totals.afternoon}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    {demandSummary.totals.evening}
                                </td>
                                <td className="px-4 py-3">{demandSummary.totals.total}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                <div className="space-y-3 md:hidden">
                    {demandSummary.rows.map((row) => (
                        <article
                            key={row.id}
                            className="space-y-3 rounded-base border border-default bg-neutral-primary-soft p-5 shadow-xs"
                        >
                            <div>
                                <h3 className="text-base font-bold text-heading">
                                    {row.institution}
                                </h3>
                                <p className="text-sm text-body">{row.educationLevel}</p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center text-sm">
                                <div className="rounded-base bg-neutral-secondary-low p-2">
                                    <p className="text-body">Manhã</p>
                                    <p className="font-bold text-heading">{row.morning}</p>
                                </div>
                                <div className="rounded-base bg-neutral-secondary-low p-2">
                                    <p className="text-body">Tarde</p>
                                    <p className="font-bold text-heading">{row.afternoon}</p>
                                </div>
                                <div className="rounded-base bg-neutral-secondary-low p-2">
                                    <p className="text-body">Noite</p>
                                    <p className="font-bold text-heading">{row.evening}</p>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <div className="flex justify-between text-sm font-semibold text-heading">
                                    <span>Total de Estudantes</span>
                                    <span>{row.total}</span>
                                </div>
                                <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-secondary-medium">
                                    <div
                                        className="h-full rounded-full bg-brand"
                                        style={{ width: `${row.widthPercent}%` }}
                                    />
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <ConfirmActionModal
                isOpen={pendingRejection !== null}
                title="Confirmar rejeição do documento"
                description="O estudante verá o documento como rejeitado e precisará enviar um novo arquivo."
                detailText={
                    pendingRejection
                        ? `${pendingRejection.studentName} — ${pendingRejection.documentTypeLabel}`
                        : undefined
                }
                reasonLabel="Motivo da rejeição (opcional)"
                reasonPlaceholder="Ex.: Documento ilegível ou incompleto"
                reasonValue={rejectionReason}
                reasonMaxLength={MAX_REJECTION_REASON_LENGTH}
                onReasonChange={onRejectionReasonChange}
                confirmLabel="Confirmar Rejeição"
                processingLabel="Rejeitando..."
                cancelLabel="Cancelar"
                tone="danger"
                isProcessing={isPendingRejectionBusy}
                fallbackFocusElementId="fila-documentos-heading"
                onConfirm={onConfirmReject}
                onCancel={onCancelReject}
            />
        </div>
    );
}
