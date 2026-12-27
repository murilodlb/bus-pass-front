export type BackendDocumentCode =
    | "RG"
    | "COMPROVANTE_RESIDENCIA"
    | "DECLARACAO_DA_INSTITUICAO"
    | "OUTROS";

export type DocumentStatusValue = "PENDENTE" | "APROVADO" | "REJEITADO" | "REPROVADO";

export type DocumentDisplayStatus = "NÃO ENVIADO" | "PENDENTE" | "APROVADO" | "REJEITADO";

export interface DocumentType {
    id: number;
    userId: number;
    fileName: string;
    filePath: string;
    status: DocumentStatusValue | string;
    type: BackendDocumentCode | string;
}

export interface DocumentCardItem {
    key: string;
    id?: number;
    code: BackendDocumentCode;
    label: string;
    fileName: string;
    filePath: string | null;
    status: DocumentDisplayStatus;
}
