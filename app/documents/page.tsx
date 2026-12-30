'use client';

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DocumentCardItem } from "@/types/document";
import { readDocuments } from "@/services/documents";
import {
    formatDocumentTimestamp,
    mergeDocumentsWithGhosts,
    resolveDocumentFileUrl,
} from "@/lib/documents";
import { getCurrentUserId } from "@/lib/session";
import LoadingSpinner from "@/components/LoadingSpinner";

export interface DocumentsPageViewProps {
    documents: DocumentCardItem[];
    isLoading: boolean;
    fetchError: string | null;
    onRetry: () => void;
    onNewDocument: () => void;
    onAttachDocument: (code: DocumentCardItem["code"]) => void;
    onResubmitDocument: (id: number) => void;
}

function renderDocumentStatus(status: DocumentCardItem["status"]) {
    switch (status) {
        case "APROVADO":
            return (
                <span className="text-status-approved font-medium flex items-center gap-1 shrink-0 text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Aprovado
                </span>
            );
        case "PENDENTE":
            return (
                <span className="text-status-pending font-medium flex items-center gap-1 shrink-0 text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Em Análise
                </span>
            );
        case "REJEITADO":
            return (
                <span className="text-status-rejected dark:text-red-300 font-medium flex items-center gap-1 shrink-0 text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Rejeitado
                </span>
            );
        case "NÃO ENVIADO":
            return (
                <span className="text-body font-medium flex items-center gap-1 shrink-0 text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Pendente de Envio
                </span>
            );
    }
}

export function DocumentsPageView({
    documents,
    isLoading,
    fetchError,
    onRetry,
    onNewDocument,
    onAttachDocument,
    onResubmitDocument,
}: DocumentsPageViewProps) {
    return (
        <div>
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-heading">Meus Documentos</h1>
                    <p className="text-body mt-1">
                        Gerencie os comprovantes necessários para o seu passe livre.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onNewDocument}
                    className="text-brand-text bg-brand hover:bg-brand-strong focus:ring-4 focus:ring-brand-medium shadow-xs font-medium rounded-base text-sm px-5 py-2.5 transition-colors cursor-pointer"
                >
                    Anexar Documento
                </button>
            </div>

            {fetchError && (
                <div
                    role="alert"
                    className="mb-5 p-4 bg-red-500/10 border border-red-500/40 rounded-base flex flex-wrap items-center justify-between gap-3"
                >
                    <p className="text-red-700 dark:text-red-300 text-sm">{fetchError}</p>
                    <button
                        type="button"
                        onClick={onRetry}
                        className="text-sm font-medium text-heading bg-neutral-primary-soft hover:bg-neutral-secondary-low border border-default rounded-base px-3 py-1.5 transition-colors cursor-pointer"
                    >
                        Tentar novamente
                    </button>
                </div>
            )}

            {isLoading ? (
                <LoadingSpinner />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">
                    {documents.map((doc) => {
                        const rejectionReason =
                            doc.status === "REJEITADO" ? doc.rejectionReason?.trim() : "";
                        const uploadedLabel = formatDocumentTimestamp(doc.uploadedAt);
                        const reviewedLabel = formatDocumentTimestamp(doc.reviewedAt);
                        const safeFileUrl = resolveDocumentFileUrl(doc.filePath);

                        return (
                            <div
                                key={doc.key}
                                className="bg-neutral-primary-soft p-5 border border-default rounded-base shadow-xs flex flex-col h-full"
                            >
                                <div className="flex justify-between items-start gap-2 mb-4">
                                    <h2 className="text-lg font-semibold text-heading truncate">
                                        {doc.label}
                                    </h2>
                                    {renderDocumentStatus(doc.status)}
                                </div>

                                {rejectionReason && (
                                    <div className="mb-4 p-3 rounded-base bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300">
                                        <p className="font-semibold">Motivo da rejeição:</p>
                                        <p className="mt-1">{rejectionReason}</p>
                                    </div>
                                )}

                                {(uploadedLabel || reviewedLabel) && (
                                    <div className="mb-4 space-y-1 text-xs text-body">
                                        {uploadedLabel && <p>Enviado em {uploadedLabel}</p>}
                                        {reviewedLabel && <p>Analisado em {reviewedLabel}</p>}
                                    </div>
                                )}

                                <div className="mt-auto pt-4 border-t border-default flex justify-between items-center gap-3">
                                    {doc.status === "NÃO ENVIADO" ? (
                                        <button
                                            type="button"
                                            onClick={() => onAttachDocument(doc.code)}
                                            className="w-full text-center text-sm font-medium text-brand-text bg-brand hover:bg-brand-strong rounded-base py-2 transition-colors cursor-pointer"
                                        >
                                            Anexar Arquivo
                                        </button>
                                    ) : (
                                        <>
                                            {safeFileUrl ? (
                                                <a
                                                    href={safeFileUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-sm text-body hover:text-heading hover:underline truncate"
                                                >
                                                    Ver arquivo ({doc.fileName})
                                                </a>
                                            ) : (
                                                <span className="text-sm text-body truncate">
                                                    {doc.fileName}
                                                </span>
                                            )}

                                            {doc.status === "REJEITADO" &&
                                                doc.id !== undefined &&
                                                (() => {
                                                    const documentId = doc.id;
                                                    return (
                                                        <button
                                                            type="button"
                                                            onClick={() => onResubmitDocument(documentId)}
                                                            className="text-sm font-medium text-status-rejected dark:text-red-300 hover:underline shrink-0 cursor-pointer"
                                                        >
                                                            Reenviar
                                                        </button>
                                                    );
                                                })()}
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

const Documents = () => {
    const [documents, setDocuments] = useState<DocumentCardItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const router = useRouter();

    const fetchDocuments = useCallback(async () => {
        try {
            setIsLoading(true);
            setFetchError(null);
            const data = await readDocuments(getCurrentUserId());
            setDocuments(mergeDocumentsWithGhosts(data));
        } catch (error) {
            console.error("Erro ao buscar documentos: ", error);
            setFetchError(
                "Não foi possível sincronizar seus documentos com o servidor. Exibindo os documentos obrigatórios pendentes."
            );
            setDocuments(mergeDocumentsWithGhosts([]));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchDocuments();
    }, [fetchDocuments]);

    return (
        <DocumentsPageView
            documents={documents}
            isLoading={isLoading}
            fetchError={fetchError}
            onRetry={() => void fetchDocuments()}
            onNewDocument={() => router.push("/documents/new")}
            onAttachDocument={(code) => router.push(`/documents/new?type=${code}`)}
            onResubmitDocument={(id) => router.push(`/documents/${id}/edit`)}
        />
    );
};

export default Documents;
