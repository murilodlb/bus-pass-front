import { BackendDocumentCode, DocumentType } from "@/types/document";
import api from "./api";

// CRUD Documentos

export async function createDocument(document: Omit<DocumentType, "id">, userId: number): Promise<DocumentType> {
    try {
        const response = await api.post<DocumentType>(`/documents/user/${userId}`, document);
        return response.data;
    } catch (error) {
        console.error("Erro ao anexar documento:", error);
        throw error;
    }
}

export async function readDocuments(userId: number): Promise<DocumentType[]> {
    try {
        const response = await api.get<DocumentType[]>(`/documents/user/${userId}`);
        return response.data;
    } catch (error) {
        console.error("Erro ao ler documentos deste usuário:", error);
        throw error;
    }
}

export async function getDocumentById(documentId: number): Promise<DocumentType> {
    try {
        const response = await api.get<DocumentType>(`/documents/${documentId}`);
        return response.data;
    } catch (error) {
        console.error("Erro ao buscar documento por ID:", error);
        throw error;
    }
}

export async function uploadDocument(
    file: File,
    type: BackendDocumentCode,
    userId: number
): Promise<DocumentType> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);

    try {
        const response = await api.post<DocumentType>(`/documents/user/${userId}/upload`, formData);
        return response.data;
    } catch (error) {
        console.error("Erro ao fazer upload do documento:", error);
        throw error;
    }
}

export async function updateDocument(
    documentId: number,
    file: File,
    type: BackendDocumentCode
): Promise<DocumentType> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);

    try {
        const response = await api.put<DocumentType>(`/documents/${documentId}`, formData);
        return response.data;
    } catch (error) {
        console.error("Erro ao atualizar documento:", error);
        throw error;
    }
}

export async function deleteDocument(documentId: number): Promise<DocumentType> {
    try {
        const response = await api.delete<DocumentType>(`/documents/${documentId}`);
        return response.data;
    } catch (error) {
        console.error("Erro ao deletar documento:", error);
        throw error;
    }
}

export async function approveDocument(documentId: number): Promise<DocumentType> {
    try {
        const response = await api.put<DocumentType>(`/documents/${documentId}/approve`);
        return response.data;
    } catch (error) {
        console.error("Erro ao aprovar documento:", error);
        throw error;
    }
}

export async function rejectDocument(documentId: number): Promise<DocumentType> {
    try {
        const response = await api.put<DocumentType>(`/documents/${documentId}/reject`);
        return response.data;
    } catch (error) {
        console.error("Erro ao reprovar documento:", error);
        throw error;
    }
}
