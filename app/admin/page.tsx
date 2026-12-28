'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { AdminDashboardView } from "@/components/AdminDashboardView";
import {
    INITIAL_ADMIN_DOCUMENTS,
    INSTITUTION_SHIFT_DEMAND,
    applyDocumentDecision,
} from "@/lib/admin";
import { approveDocument, rejectDocument } from "@/services/documents";
import { readTrips } from "@/services/trips";
import {
    AdminDocumentReviewItem,
    AdminDocumentStatusFilter,
    AdminFeedbackBanner,
} from "@/types/admin";

const TRIPS_ERROR_MESSAGE = "Não foi possível carregar as viagens.";
const GENERIC_ACTION_ERROR = "Não foi possível concluir a ação. Tente novamente.";
const NETWORK_UNREACHABLE_ERROR =
    "Servidor indisponível no momento. Verifique sua conexão e tente novamente.";
const DEMO_LOCAL_UPDATE_WARNING =
    "Modo de demonstração: alteração aplicada apenas localmente.";

export default function AdminPage(): React.JSX.Element {
    /**
     * Once Spring Boot exposes GET /documents, load the queue here and map each
     * backend document with source: "api" instead of INITIAL_ADMIN_DOCUMENTS.
     */
    const [documents, setDocuments] = useState<readonly AdminDocumentReviewItem[]>(
        INITIAL_ADMIN_DOCUMENTS
    );
    const [statusFilter, setStatusFilter] = useState<AdminDocumentStatusFilter>("PENDENTE");
    const [searchQuery, setSearchQuery] = useState<string>("");

    const [tripsCount, setTripsCount] = useState<number | null>(null);
    const [isTripsLoading, setIsTripsLoading] = useState<boolean>(true);
    const [tripsError, setTripsError] = useState<string | null>(null);

    const [processingDocumentId, setProcessingDocumentId] = useState<number | null>(null);
    const [pendingRejection, setPendingRejection] = useState<AdminDocumentReviewItem | null>(null);
    const [feedback, setFeedback] = useState<AdminFeedbackBanner | null>(null);

    const mountedRef = useRef<boolean>(true);
    const tripsRequestIdRef = useRef<number>(0);
    const processingRef = useRef<boolean>(false);

    useEffect(() => {
        mountedRef.current = true;
        const requestId = ++tripsRequestIdRef.current;

        const loadTripsCount = async (): Promise<void> => {
            try {
                const trips = await readTrips();
                if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
                    return;
                }
                setTripsCount(Array.isArray(trips) ? trips.length : 0);
                setTripsError(null);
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
        };

        void loadTripsCount();

        return () => {
            mountedRef.current = false;
        };
    }, []);

    const handleRetryTrips = useCallback(async (): Promise<void> => {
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

    const handleApproveDocument = useCallback(async (item: AdminDocumentReviewItem): Promise<void> => {
        if (processingRef.current) {
            return;
        }

        if (item.source === "demo") {
            setDocuments((prev) => applyDocumentDecision(prev, item.id, "APROVADO"));
            setFeedback({
                tone: "warning",
                message: DEMO_LOCAL_UPDATE_WARNING,
            });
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
            setDocuments((prev) => applyDocumentDecision(prev, item.id, "APROVADO"));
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
                message:
                    axios.isAxiosError(error) && !error.response
                        ? NETWORK_UNREACHABLE_ERROR
                        : GENERIC_ACTION_ERROR,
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
        if (target.source === "demo") {
            setDocuments((prev) => applyDocumentDecision(prev, target.id, "REJEITADO"));
            setFeedback({
                tone: "warning",
                message: DEMO_LOCAL_UPDATE_WARNING,
            });
            setPendingRejection(null);
            return;
        }

        processingRef.current = true;
        setProcessingDocumentId(target.id);
        setFeedback(null);

        try {
            await rejectDocument(target.id);
            if (!mountedRef.current) {
                return;
            }
            setDocuments((prev) => applyDocumentDecision(prev, target.id, "REJEITADO"));
            setFeedback({
                tone: "success",
                message: "Documento rejeitado. O estudante poderá enviar um novo arquivo.",
            });
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            setFeedback({
                tone: "error",
                message:
                    axios.isAxiosError(error) && !error.response
                        ? NETWORK_UNREACHABLE_ERROR
                        : GENERIC_ACTION_ERROR,
            });
        } finally {
            processingRef.current = false;
            if (mountedRef.current) {
                setProcessingDocumentId(null);
                setPendingRejection(null);
            }
        }
    }, [pendingRejection]);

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
            processingDocumentId={processingDocumentId}
            pendingRejection={pendingRejection}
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
                setPendingRejection(item);
            }}
            onConfirmReject={() => {
                void handleConfirmReject();
            }}
            onCancelReject={() => {
                if (!processingRef.current) {
                    setPendingRejection(null);
                }
            }}
            onDismissFeedback={() => setFeedback(null)}
            onRetryTrips={() => {
                void handleRetryTrips();
            }}
        />
    );
}
