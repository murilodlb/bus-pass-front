import {
    BackendDocumentCode,
    DocumentCardItem,
    DocumentDisplayStatus,
    DocumentType,
} from "@/types/document";
import { FormErrors } from "@/types/form";

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 5 * 1024 * 1024;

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

function normalizeDisplayStatus(status: string | undefined): DocumentDisplayStatus {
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

function toCardItem(doc: DocumentType, code: BackendDocumentCode): DocumentCardItem {
    return {
        key: `doc-${doc.id}`,
        id: doc.id,
        code,
        label: DOCUMENT_TYPE_LABELS[code],
        fileName: doc.fileName,
        filePath: doc.filePath || null,
        status: normalizeDisplayStatus(doc.status),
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
            };
        }

        const latest = matches.reduce((best, current) =>
            current.id > best.id ? current : best
        );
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
