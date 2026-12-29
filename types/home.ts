export type PassEligibilityState = "APPROVED" | "REJECTED" | "PENDING_REVIEW" | "MISSING";

export type PassStatusTone = "approved" | "pending" | "rejected";

export interface PassEligibilitySummary {
    state: PassEligibilityState;
    tone: PassStatusTone;
    totalRequired: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    missingCount: number;
    progressPercent: number;
    badgeLabel: string;
    title: string;
    description: string;
    ctaLabel: string;
    quickActionBadge: string;
}

export type TripShift = "MORNING" | "AFTERNOON" | "EVENING";

export type ShiftFilter = "ALL" | TripShift;

export interface ShiftFilterOption {
    value: ShiftFilter;
    label: string;
}

export interface StudentPassProfile {
    name: string;
    institution: string;
    courseName?: string;
    shift: string;
    validity: string;
    registrationCode: string;
    verificationCode: string;
}

export type NoticeCategory = "Prazo" | "Embarque" | "Documentos";

export interface MunicipalNotice {
    id: string;
    category: NoticeCategory;
    dateLabel: string;
    title: string;
    body: string;
}
