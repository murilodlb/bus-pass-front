export type BackendDocumentCode =
    | "RG"
    | "COMPROVANTE_RESIDENCIA"
    | "DECLARACAO_DA_INSTITUICAO"
    | "OUTROS";

export type DocumentStatusValue = "PENDENTE" | "APROVADO" | "REJEITADO" | "REPROVADO";

export type DocumentDisplayStatus = "NÃO ENVIADO" | "PENDENTE" | "APROVADO" | "REJEITADO";

export type StorageProvider = "LOCAL" | "EXTERNAL_URL" | "GOOGLE_DRIVE";

export interface RejectDocumentPayload {
    rejectionReason?: string;
}

export interface DocumentType {
    id: number;
    userId: number;
    fileName: string;
    filePath: string;
    status: DocumentStatusValue | string;
    type: BackendDocumentCode | string;
    storageProvider?: StorageProvider | null;
    rejectionReason?: string | null;
    uploadedAt?: string | null;
    reviewedAt?: string | null;
}

export type DocumentResponse = DocumentType;

export interface DocumentCardItem {
    key: string;
    id?: number;
    code: BackendDocumentCode;
    label: string;
    fileName: string;
    filePath: string | null;
    status: DocumentDisplayStatus;
    storageProvider?: StorageProvider | null;
    rejectionReason?: string | null;
    uploadedAt?: string | null;
    reviewedAt?: string | null;
}
