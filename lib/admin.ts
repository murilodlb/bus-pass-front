import {
    AdminDocumentReviewItem,
    AdminDocumentStatus,
    AdminDocumentStatusFilter,
    AdminKpiSummary,
    DemandSummary,
    InstitutionShiftDemand,
} from "@/types/admin";
import { DocumentResponse } from "@/types/document";
import {
    formatDocumentTimestamp,
    getDocumentLabel,
    resolveDocumentFileUrl,
} from "@/lib/documents";

/**
 * Fallback document review queue used until the Spring Boot API exposes a
 * list-all endpoint (e.g. GET /documents). When that endpoint ships, map the
 * backend rows to AdminDocumentReviewItem with source: "api" and pass them as
 * the initial queue state in app/admin/page.tsx.
 */
export const INITIAL_ADMIN_DOCUMENTS: readonly AdminDocumentReviewItem[] = [
    {
        id: 501,
        studentId: 10,
        studentName: "Ana Beatriz Ferreira",
        institution: "IFRN Parnamirim",
        shift: "Manhã",
        documentTypeLabel: "Declaração de vínculo",
        submittedAt: "28/12/2026",
        fileName: "declaracao-ana-ferreira.pdf",
        filePath: "https://example.com/documentos/declaracao-ana-ferreira.pdf",
        status: "PENDENTE",
        otherRequiredDocsApproved: true,
        source: "demo",
    },
    {
        id: 502,
        studentId: 11,
        studentName: "Lucas Henrique Oliveira",
        institution: "IFRN Natal Central",
        shift: "Tarde",
        documentTypeLabel: "Comprovante de residência",
        submittedAt: "28/12/2026",
        fileName: "comprovante-lucas-oliveira.jpg",
        filePath: "https://example.com/documentos/comprovante-lucas-oliveira.jpg",
        status: "PENDENTE",
        otherRequiredDocsApproved: false,
        source: "demo",
    },
    {
        id: 503,
        studentId: 12,
        studentName: "Mariana Costa Souza",
        institution: "UFRN",
        shift: "Noite",
        documentTypeLabel: "RG ou CPF",
        submittedAt: "27/12/2026",
        fileName: "rg-mariana-souza.png",
        filePath: "https://example.com/documentos/rg-mariana-souza.png",
        status: "PENDENTE",
        otherRequiredDocsApproved: true,
        source: "demo",
    },
    {
        id: 504,
        studentId: 13,
        studentName: "Gabriel Almeida Santos",
        institution: "UFRN",
        shift: "Noite",
        documentTypeLabel: "Declaração de vínculo",
        submittedAt: "26/12/2026",
        fileName: "declaracao-gabriel-santos.pdf",
        filePath: "https://example.com/documentos/declaracao-gabriel-santos.pdf",
        status: "APROVADO",
        otherRequiredDocsApproved: true,
        source: "demo",
    },
    {
        id: 505,
        studentId: 14,
        studentName: "Juliana Pereira Lima",
        institution: "UNI-RN",
        shift: "Manhã",
        documentTypeLabel: "RG ou CPF",
        submittedAt: "25/12/2026",
        fileName: "rg-juliana-lima.pdf",
        filePath: "https://example.com/documentos/rg-juliana-lima.pdf",
        status: "APROVADO",
        otherRequiredDocsApproved: true,
        source: "demo",
    },
    {
        id: 506,
        studentId: 15,
        studentName: "Rafael Mendes Rocha",
        institution: "IFRN Parnamirim",
        shift: "Noite",
        documentTypeLabel: "Comprovante de residência",
        submittedAt: "24/12/2026",
        fileName: "comprovante-rafael-rocha.jpg",
        filePath: "https://example.com/documentos/comprovante-rafael-rocha.jpg",
        status: "REJEITADO",
        otherRequiredDocsApproved: false,
        source: "demo",
    },
];

/**
 * Static headcount aggregation by institution and shift structured to match a
 * future Spring Boot summary endpoint.
 */
export const INSTITUTION_SHIFT_DEMAND: readonly InstitutionShiftDemand[] = [
    {
        id: "demand-ifrn-par",
        institution: "IFRN Parnamirim",
        educationLevel: "Ensino Médio",
        morning: 68,
        afternoon: 42,
        evening: 18,
    },
    {
        id: "demand-ifrn-cnat",
        institution: "IFRN Natal Central",
        educationLevel: "Ensino Técnico e Superior",
        morning: 45,
        afternoon: 38,
        evening: 52,
    },
    {
        id: "demand-uni-rn",
        institution: "UNI-RN",
        educationLevel: "Ensino Superior",
        morning: 24,
        afternoon: 36,
        evening: 49,
    },
    {
        id: "demand-ufrn",
        institution: "UFRN",
        educationLevel: "Ensino Superior",
        morning: 12,
        afternoon: 19,
        evening: 74,
    },
];

export const ADMIN_DOCUMENT_STATUS_LABELS: Record<AdminDocumentStatus, string> = {
    PENDENTE: "Aguardando Análise",
    APROVADO: "Aprovado",
    REJEITADO: "Rejeitado",
};

export const ADMIN_DOCUMENT_FILTER_OPTIONS: ReadonlyArray<{
    value: AdminDocumentStatusFilter;
    label: string;
}> = [
    { value: "PENDENTE", label: "Pendentes" },
    { value: "APROVADO", label: "Aprovados" },
    { value: "REJEITADO", label: "Rejeitados" },
    { value: "ALL", label: "Todos" },
];

export function normalizeSearchText(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

export function computeAdminKpis(items: readonly AdminDocumentReviewItem[]): AdminKpiSummary {
    let pendingDocuments = 0;
    let rejectedDocuments = 0;
    const activeStudentIds = new Set<number>();

    for (const item of items) {
        if (item.status === "PENDENTE") {
            pendingDocuments += 1;
        } else if (item.status === "REJEITADO") {
            rejectedDocuments += 1;
        } else if (item.status === "APROVADO" && item.otherRequiredDocsApproved) {
            activeStudentIds.add(item.studentId);
        }
    }

    return {
        pendingDocuments,
        activeStudentPasses: activeStudentIds.size,
        rejectedDocuments,
    };
}

export function countDocumentsByStatus(
    items: readonly AdminDocumentReviewItem[]
): Record<AdminDocumentStatusFilter, number> {
    const counts: Record<AdminDocumentStatusFilter, number> = {
        PENDENTE: 0,
        APROVADO: 0,
        REJEITADO: 0,
        ALL: items.length,
    };

    for (const item of items) {
        counts[item.status] += 1;
    }

    return counts;
}

export function filterAdminDocuments(
    items: readonly AdminDocumentReviewItem[],
    statusFilter: AdminDocumentStatusFilter,
    query: string
): AdminDocumentReviewItem[] {
    const normalizedQuery = normalizeSearchText(query);

    return items.filter((item) => {
        if (statusFilter !== "ALL" && item.status !== statusFilter) {
            return false;
        }

        if (!normalizedQuery) {
            return true;
        }

        const haystack = normalizeSearchText(
            `${item.studentName} ${item.studentId} ${item.institution ?? ""} ${item.documentTypeLabel} ${item.fileName}`
        );
        return haystack.includes(normalizedQuery);
    });
}

function normalizeAdminDocumentStatus(status: string | undefined): AdminDocumentStatus {
    const upper = (status ?? "").toUpperCase();
    if (upper === "APROVADO") {
        return "APROVADO";
    }
    if (upper === "REJEITADO" || upper === "REPROVADO") {
        return "REJEITADO";
    }
    return "PENDENTE";
}

export function mapPendingDocumentToAdminItem(doc: DocumentResponse): AdminDocumentReviewItem {
    return {
        id: doc.id,
        studentId: doc.userId,
        studentName: `Estudante #${doc.userId}`,
        documentTypeLabel: getDocumentLabel(doc.type),
        submittedAt: formatDocumentTimestamp(doc.uploadedAt) ?? "Data não informada",
        fileName: doc.fileName,
        filePath: resolveDocumentFileUrl(doc.filePath) ?? "",
        status: normalizeAdminDocumentStatus(doc.status),
        otherRequiredDocsApproved: false,
        source: "api",
    };
}

export function applyDocumentDecision(
    items: readonly AdminDocumentReviewItem[],
    documentId: number,
    nextStatus: AdminDocumentStatus
): AdminDocumentReviewItem[] {
    return items.map((item) =>
        item.id === documentId ? { ...item, status: nextStatus } : item
    );
}

export function computeDemandSummary(rows: readonly InstitutionShiftDemand[]): DemandSummary {
    const totals = {
        morning: 0,
        afternoon: 0,
        evening: 0,
        total: 0,
    };

    const rowTotals = rows.map((row) => {
        const total = row.morning + row.afternoon + row.evening;
        totals.morning += row.morning;
        totals.afternoon += row.afternoon;
        totals.evening += row.evening;
        totals.total += total;
        return total;
    });

    const maxRowTotal = rowTotals.length > 0 ? Math.max(...rowTotals) : 0;

    return {
        rows: rows.map((row, index) => {
            const total = rowTotals[index];
            const widthPercent = maxRowTotal > 0 ? Math.round((total / maxRowTotal) * 100) : 0;
            return {
                ...row,
                total,
                widthPercent,
            };
        }),
        totals,
        maxRowTotal,
    };
}

export function isSafeFileUrl(url: string | null | undefined): boolean {
    if (!url) {
        return false;
    }

    const trimmed = url.trim();
    if (!trimmed) {
        return false;
    }

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return true;
    }

    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}
