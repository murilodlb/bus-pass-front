export type AdminDocumentStatus = "PENDENTE" | "APROVADO" | "REJEITADO";

export type AdminDocumentStatusFilter = "ALL" | AdminDocumentStatus;

export type AdminDocumentSource = "api" | "demo";

export type AdminShiftLabel = "Manhã" | "Tarde" | "Noite";

export interface AdminDocumentReviewItem {
    id: number;
    studentId: number;
    studentName: string;
    institution?: string;
    shift?: AdminShiftLabel;
    documentTypeLabel: string;
    submittedAt: string;
    fileName: string;
    filePath: string;
    status: AdminDocumentStatus;
    otherRequiredDocsApproved: boolean;
    source: AdminDocumentSource;
}

export interface AdminKpiSummary {
    pendingDocuments: number;
    activeStudentPasses: number;
    rejectedDocuments: number;
}

export interface InstitutionShiftDemand {
    id: string;
    institution: string;
    educationLevel: string;
    morning: number;
    afternoon: number;
    evening: number;
}

export interface DemandRowWithMetrics extends InstitutionShiftDemand {
    total: number;
    widthPercent: number;
}

export interface DemandSummary {
    rows: DemandRowWithMetrics[];
    totals: {
        morning: number;
        afternoon: number;
        evening: number;
        total: number;
    };
    maxRowTotal: number;
}

export interface AdminFeedbackBanner {
    tone: "success" | "warning" | "error";
    message: string;
}
