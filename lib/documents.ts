import {
    BackendDocumentCode,
    DocumentCardItem,
    DocumentDisplayStatus,
    DocumentType,
} from "@/types/document";
import { FormErrors } from "@/types/form";
import { API_BASE_URL } from "@/services/api";

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_REJECTION_REASON_LENGTH = 500;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
    "application/pdf",
    "image/jpeg",
    "image/png",
] as const;

export const REQUIRED_DOCUMENT_CODES: readonly BackendDocumentCode[] = [
    "RG",
    "COMPROVANTE_RESIDENCIA",
    "DECLARACAO_DA_INSTITUICAO",
];

export const DOCUMENT_TYPE_LABELS: Record<BackendDocumentCode, string> = {
    RG: "RG ou CPF",
    COMPROVANTE_RESIDENCIA: "Comprovante de residência",
    DECLARACAO_DA_INSTITUICAO: "Declaração de vínculo",
    OUTROS: "Outros",
};

export const DOCUMENT_FORM_OPTIONS: ReadonlyArray<{ code: BackendDocumentCode; label: string }> = [
    { code: "RG", label: DOCUMENT_TYPE_LABELS.RG },
    { code: "COMPROVANTE_RESIDENCIA", label: DOCUMENT_TYPE_LABELS.COMPROVANTE_RESIDENCIA },
    { code: "DECLARACAO_DA_INSTITUICAO", label: DOCUMENT_TYPE_LABELS.DECLARACAO_DA_INSTITUICAO },
    { code: "OUTROS", label: DOCUMENT_TYPE_LABELS.OUTROS },
];

const LABEL_TO_CODE = new Map<string, BackendDocumentCode>(
    (Object.entries(DOCUMENT_TYPE_LABELS) as Array<[BackendDocumentCode, string]>).map(
        ([code, label]) => [label.toLowerCase(), code]
    )
);

export function normalizeDocumentCode(raw: string | null | undefined): BackendDocumentCode | null {
    if (!raw) {
        return null;
    }

    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }

    const upper = trimmed.toUpperCase();
    if (upper in DOCUMENT_TYPE_LABELS) {
        return upper as BackendDocumentCode;
    }

    return LABEL_TO_CODE.get(trimmed.toLowerCase()) ?? null;
}

export function getDocumentLabel(raw: string): string {
    const code = normalizeDocumentCode(raw);
    return code ? DOCUMENT_TYPE_LABELS[code] : raw;
}

/**
 * Resolves a stored document file path into a safe HTTP(S) URL or null for unsafe/empty values.
 */
export function resolveDocumentFileUrl(
    filePath: string | null | undefined,
    baseUrl?: string
): string | null {
    if (!filePath) {
        return null;
    }

    const trimmed = filePath.trim();
    if (!trimmed || trimmed.startsWith("//")) {
        return null;
    }

    if (trimmed.startsWith("/")) {
        const resolvedBase = (baseUrl ?? API_BASE_URL).replace(/\/+$/, "");
        return `${resolvedBase}${trimmed}`;
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return trimmed;
        }
        return null;
    } catch {
        return null;
    }
}

export function isMandatoryDocumentCode(code: string | null | undefined): boolean {
    const normalized = normalizeDocumentCode(code);
    return normalized !== null && REQUIRED_DOCUMENT_CODES.includes(normalized);
}

export function validateDocumentFile(file: Pick<File, "size" | "type">): string | undefined {
    if (file.size === 0) {
        return "O arquivo selecionado está vazio.";
    }

    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
        return "O arquivo é muito grande. O limite máximo é de 5MB.";
    }

    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(file.type as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number])) {
        return "Formato inválido. Aceitamos apenas PDF, JPG ou PNG.";
    }

    return undefined;
}

export function validateDocumentSubmission(input: {
    documentType: string;
    file: File | null;
}): FormErrors {
    const newErrors: FormErrors = {};

    if (!input.documentType) {
        newErrors.type = "Por favor, selecione um tipo de documento";
    }

    if (!input.file) {
        newErrors.file = "Por favor, selecione um arquivo para upload";
    } else {
        const fileError = validateDocumentFile(input.file);
        if (fileError) {
            newErrors.file = fileError;
        }
    }

    return newErrors;
}

export function normalizeDocumentDisplayStatus(status: string | undefined): DocumentDisplayStatus {
    const upper = (status ?? "").toUpperCase();
    if (upper === "APROVADO") {
        return "APROVADO";
    }
    if (upper === "REJEITADO" || upper === "REPROVADO") {
        return "REJEITADO";
    }
    if (upper === "PENDENTE") {
        return "PENDENTE";
    }
    return "PENDENTE";
}

const ISO_DATETIME_PATTERN =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?/;

interface ParsedTimestamp {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    millisecond: number;
}

function parseIsoTimestampParts(iso: string | null | undefined): ParsedTimestamp | null {
    if (!iso) {
        return null;
    }

    const match = ISO_DATETIME_PATTERN.exec(iso.trim());
    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] ? Number(match[6]) : 0;
    const msRaw = match[7] ? match[7].slice(0, 3).padEnd(3, "0") : "0";
    const millisecond = Number(msRaw);

    if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31 ||
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59 ||
        second < 0 ||
        second > 59
    ) {
        return null;
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, day, hour, minute, second, millisecond };
}

function toTimestampMs(iso: string | null | undefined): number | null {
    const parts = parseIsoTimestampParts(iso);
    if (!parts) {
        return null;
    }
    return Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
        parts.millisecond
    );
}

export function formatDocumentTimestamp(iso: string | null | undefined): string | null {
    const parts = parseIsoTimestampParts(iso);
    if (!parts) {
        return null;
    }

    const day = String(parts.day).padStart(2, "0");
    const month = String(parts.month).padStart(2, "0");
    const hour = String(parts.hour).padStart(2, "0");
    const minute = String(parts.minute).padStart(2, "0");

    return `${day}/${month}/${parts.year} ${hour}:${minute}`;
}

export function mapDocumentApiFieldErrors(fields: Record<string, string>): FormErrors {
    const errors: FormErrors = {};
    const typeError = fields.type?.trim() || fields.documentType?.trim();
    if (typeError) {
        errors.type = typeError;
    }
    const fileError = fields.file?.trim();
    if (fileError) {
        errors.file = fileError;
    }
    return errors;
}

function pickLatestSubmission(best: DocumentType, current: DocumentType): DocumentType {
    const bestTs = toTimestampMs(best.uploadedAt);
    const currentTs = toTimestampMs(current.uploadedAt);

    if (bestTs !== null && currentTs !== null) {
        if (currentTs !== bestTs) {
            return currentTs > bestTs ? current : best;
        }
        return current.id > best.id ? current : best;
    }

    if (currentTs !== null && bestTs === null) {
        return current;
    }
    if (bestTs !== null && currentTs === null) {
        return best;
    }

    return current.id > best.id ? current : best;
}

function toCardItem(doc: DocumentType, code: BackendDocumentCode): DocumentCardItem {
    const trimmedReason = doc.rejectionReason?.trim();
    return {
        key: `doc-${doc.id}`,
        id: doc.id,
        code,
        label: DOCUMENT_TYPE_LABELS[code],
        fileName: doc.fileName,
        filePath: doc.filePath || null,
        status: normalizeDocumentDisplayStatus(doc.status),
        storageProvider: doc.storageProvider ?? null,
        rejectionReason: trimmedReason ? trimmedReason : null,
        uploadedAt: doc.uploadedAt ?? null,
        reviewedAt: doc.reviewedAt ?? null,
    };
}

export function mergeDocumentsWithGhosts(uploaded: DocumentType[]): DocumentCardItem[] {
    const consumedIds = new Set<number>();

    const requiredCards: DocumentCardItem[] = REQUIRED_DOCUMENT_CODES.map((code) => {
        const matches = uploaded.filter((doc) => normalizeDocumentCode(doc.type) === code);
        if (matches.length === 0) {
            return {
                key: `missing-${code}`,
                code,
                label: DOCUMENT_TYPE_LABELS[code],
                fileName: "Nenhum arquivo selecionado",
                filePath: null,
                status: "NÃO ENVIADO",
                storageProvider: null,
                rejectionReason: null,
                uploadedAt: null,
                reviewedAt: null,
            };
        }

        const latest = matches.reduce(pickLatestSubmission);
        for (const match of matches) {
            consumedIds.add(match.id);
        }

        return toCardItem(latest, code);
    });

    const extraCards: DocumentCardItem[] = uploaded
        .filter((doc) => !consumedIds.has(doc.id))
        .map((doc) => {
            const code = normalizeDocumentCode(doc.type) ?? "OUTROS";
            return {
                ...toCardItem(doc, code),
                label: getDocumentLabel(doc.type),
            };
        });

    return [...requiredCards, ...extraCards];
}
