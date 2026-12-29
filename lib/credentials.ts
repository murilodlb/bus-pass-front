import { SHIFT_OPTION_LABELS, normalizeStudyShift } from "@/lib/user";
import { DocumentDisplayStatus } from "@/types/document";

const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

const REQUIREMENT_STATUS_MAP: Record<string, DocumentDisplayStatus> = {
    NAO_ENVIADO: "NÃO ENVIADO",
    "NÃO ENVIADO": "NÃO ENVIADO",
    REJEITADO: "REJEITADO",
    REPROVADO: "REJEITADO",
    APROVADO: "APROVADO",
    PENDENTE: "PENDENTE",
};

/**
 * Builds the public credential verification URL with an optional base URL.
 */
export function buildCredentialVerificationUrl(credentialCode: string, baseUrl?: string): string {
    const path = `/verify/${encodeURIComponent(credentialCode)}`;
    const cleanBase = baseUrl?.trim().replace(/\/+$/, "") ?? "";
    return cleanBase ? `${cleanBase}${path}` : path;
}

/**
 * Formats an ISO date or timestamp string as dd/MM/yyyy without timezone shifting.
 */
export function formatCredentialValidity(iso: string | null | undefined): string {
    if (!iso) {
        return "A confirmar";
    }

    const match = ISO_DATE_PREFIX_PATTERN.exec(iso.trim());
    if (!match) {
        return "A confirmar";
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const utcDate = new Date(Date.UTC(year, month - 1, day));
    const isValidCalendarDate =
        utcDate.getUTCFullYear() === year &&
        utcDate.getUTCMonth() === month - 1 &&
        utcDate.getUTCDate() === day;

    if (!isValidCalendarDate) {
        return "A confirmar";
    }

    return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

/**
 * Formats a backend or legacy study shift code into a pt-BR display label.
 */
export function formatCredentialShift(shift: string | null | undefined): string {
    const normalized = normalizeStudyShift(shift);
    if (!normalized) {
        return "Não informado";
    }
    return SHIFT_OPTION_LABELS[normalized];
}

/**
 * Normalizes backend requirement status strings to DocumentDisplayStatus.
 */
export function normalizeRequirementStatus(
    status: string | null | undefined
): DocumentDisplayStatus {
    if (!status) {
        return "PENDENTE";
    }
    const key = status.trim().toUpperCase();
    return REQUIREMENT_STATUS_MAP[key] ?? "PENDENTE";
}
