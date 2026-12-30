'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminDashboardView } from "@/components/AdminDashboardView";
import {
    INSTITUTION_SHIFT_DEMAND,
    mapPendingDocumentToAdminItem,
} from "@/lib/admin";
import { parseApiError } from "@/lib/api-errors";
import {
    approveDocument,
    getPendingDocuments,
    rejectDocument,
} from "@/services/documents";
import { readTrips } from "@/services/trips";
import {
    AdminDocumentReviewItem,
    AdminDocumentStatusFilter,
    AdminFeedbackBanner,
} from "@/types/admin";

const TRIPS_ERROR_MESSAGE = "Não foi possível carregar as viagens.";
const DOCUMENTS_ERROR_MESSAGE = "Não foi possível carregar os documentos pendentes.";
const GENERIC_ACTION_ERROR = "Não foi possível concluir a ação. Tente novamente.";

export default function AdminPage(): React.JSX.Element {
    const [documents, setDocuments] = useState<readonly AdminDocumentReviewItem[]>([]);
    const [isDocumentsLoading, setIsDocumentsLoading] = useState<boolean>(true);
    const [documentsError, setDocumentsError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<AdminDocumentStatusFilter>("PENDENTE");
    const [searchQuery, setSearchQuery] = useState<string>("");

    const [tripsCount, setTripsCount] = useState<number | null>(null);
    const [isTripsLoading, setIsTripsLoading] = useState<boolean>(true);
    const [tripsError, setTripsError] = useState<string | null>(null);

    const [processingDocumentId, setProcessingDocumentId] = useState<number | null>(null);
    const [pendingRejection, setPendingRejection] = useState<AdminDocumentReviewItem | null>(null);
    const [rejectionReason, setRejectionReason] = useState<string>("");
    const [feedback, setFeedback] = useState<AdminFeedbackBanner | null>(null);

    const mountedRef = useRef<boolean>(true);
    const tripsRequestIdRef = useRef<number>(0);
    const documentsRequestIdRef = useRef<number>(0);
    const processingRef = useRef<boolean>(false);

    const loadTripsCount = useCallback(async (): Promise<void> => {
        const requestId = ++tripsRequestIdRef.current;
        setIsTripsLoading(true);
        setTripsError(null);

        try {
            const trips = await readTrips();
            if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
                return;
            }
            setTripsCount(Array.isArray(trips) ? trips.length : 0);
        } catch {
            if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
                return;
            }
            setTripsCount(null);
            setTripsError(TRIPS_ERROR_MESSAGE);
        } finally {
            if (mountedRef.current && requestId === tripsRequestIdRef.current) {
                setIsTripsLoading(false);
            }
        }
    }, []);

    const loadPendingDocuments = useCallback(async (): Promise<void> => {
        const requestId = ++documentsRequestIdRef.current;
        setIsDocumentsLoading(true);
        setDocumentsError(null);

        try {
            const pending = await getPendingDocuments();
            if (!mountedRef.current || requestId !== documentsRequestIdRef.current) {
                return;
            }
            const mapped = Array.isArray(pending)
                ? pending.map(mapPendingDocumentToAdminItem)
                : [];
            setDocuments(mapped);
        } catch (error) {
            if (!mountedRef.current || requestId !== documentsRequestIdRef.current) {
                return;
            }
            setDocuments([]);
            setDocumentsError(parseApiError(error, DOCUMENTS_ERROR_MESSAGE).message);
        } finally {
            if (mountedRef.current && requestId === documentsRequestIdRef.current) {
                setIsDocumentsLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        void loadTripsCount();
        void loadPendingDocuments();

        return () => {
            mountedRef.current = false;
        };
    }, [loadPendingDocuments, loadTripsCount]);

    const handleApproveDocument = useCallback(async (item: AdminDocumentReviewItem): Promise<void> => {
        if (processingRef.current) {
            return;
        }

        processingRef.current = true;
        setProcessingDocumentId(item.id);
        setFeedback(null);

        try {
            await approveDocument(item.id);
            if (!mountedRef.current) {
                return;
            }
            setDocuments((prev) => prev.filter((doc) => doc.id !== item.id));
            setFeedback({
                tone: "success",
                message: "Documento aprovado com sucesso.",
            });
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            setFeedback({
                tone: "error",
                message: parseApiError(error, GENERIC_ACTION_ERROR).message,
            });
        } finally {
            processingRef.current = false;
            if (mountedRef.current) {
                setProcessingDocumentId(null);
            }
        }
    }, []);

    const handleConfirmReject = useCallback(async (): Promise<void> => {
        if (!pendingRejection || processingRef.current) {
            return;
        }

        const target = pendingRejection;
        processingRef.current = true;
        setProcessingDocumentId(target.id);
        setFeedback(null);

        try {
            await rejectDocument(target.id, rejectionReason);
            if (!mountedRef.current) {
                return;
            }
            setDocuments((prev) => prev.filter((doc) => doc.id !== target.id));
            setFeedback({
                tone: "success",
                message: "Documento rejeitado. O estudante poderá enviar um novo arquivo.",
            });
            setPendingRejection(null);
            setRejectionReason("");
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            setFeedback({
                tone: "error",
                message: parseApiError(error, GENERIC_ACTION_ERROR).message,
            });
        } finally {
            processingRef.current = false;
            if (mountedRef.current) {
                setProcessingDocumentId(null);
            }
        }
    }, [pendingRejection, rejectionReason]);

    const handleClearFilters = useCallback((): void => {
        setStatusFilter("ALL");
        setSearchQuery("");
    }, []);

    return (
        <AdminDashboardView
            documents={documents}
            demandRows={INSTITUTION_SHIFT_DEMAND}
            statusFilter={statusFilter}
            searchQuery={searchQuery}
            tripsCount={tripsCount}
            isTripsLoading={isTripsLoading}
            tripsError={tripsError}
            isDocumentsLoading={isDocumentsLoading}
            documentsError={documentsError}
            isLivePendingOnly={true}
            processingDocumentId={processingDocumentId}
            pendingRejection={pendingRejection}
            rejectionReason={rejectionReason}
            feedback={feedback}
            onStatusFilterChange={setStatusFilter}
            onSearchQueryChange={setSearchQuery}
            onClearFilters={handleClearFilters}
            onApproveDocument={(item) => {
                void handleApproveDocument(item);
            }}
            onRequestReject={(item) => {
                if (processingRef.current) {
                    return;
                }
                setRejectionReason("");
                setPendingRejection(item);
            }}
            onRejectionReasonChange={setRejectionReason}
            onConfirmReject={() => {
                void handleConfirmReject();
            }}
            onCancelReject={() => {
                if (!processingRef.current) {
                    setPendingRejection(null);
                    setRejectionReason("");
                }
            }}
            onDismissFeedback={() => setFeedback(null)}
            onRetryTrips={() => {
                void loadTripsCount();
            }}
            onRetryDocuments={() => {
                void loadPendingDocuments();
            }}
        />
    );
}
