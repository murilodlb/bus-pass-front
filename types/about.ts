export type StepIconKind = "upload" | "review" | "qrcode";

export interface StepItem {
    stepNumber: number;
    id: string;
    title: string;
    description: string;
    highlights: readonly string[];
    icon: StepIconKind;
}

export type ModalityStatusTone = "approved" | "pending";

export interface ModalityItem {
    id: "prefeitura" | "empresa";
    title: string;
    subtitle: string;
    badgeLabel: "Ativo" | "Em breve";
    badgeTone: ModalityStatusTone;
    features: readonly string[];
}

export interface FaqItem {
    id: string;
    question: string;
    answer: string;
}
