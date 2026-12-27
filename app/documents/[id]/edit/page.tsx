'use client';

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DocumentForm from "@/components/DocumentForm";
import { getDocumentById } from "@/services/documents";
import { DocumentType } from "@/types/document";
import LoadingSpinner from "@/components/LoadingSpinner";

const EditDocument = () => {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const numericId = Number(params.id);
    const isInvalidId = !Number.isInteger(numericId) || numericId <= 0;

    const [documentData, setDocumentData] = useState<DocumentType | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(!isInvalidId);
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        if (isInvalidId) {
            return;
        }

        let cancelled = false;

        const loadDocument = async () => {
            setIsLoading(true);
            setLoadError(null);
            try {
                const data = await getDocumentById(numericId);
                if (!cancelled) {
                    setDocumentData(data);
                }
            } catch (error) {
                console.error("Erro ao carregar o documento:", error);
                if (!cancelled) {
                    setDocumentData(null);
                    setLoadError("Não foi possível carregar este documento para reenvio.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void loadDocument();

        return () => {
            cancelled = true;
        };
    }, [numericId, isInvalidId, reloadToken]);

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <LoadingSpinner />
            </div>
        );
    }

    if (isInvalidId || loadError || !documentData) {
        const message = isInvalidId
            ? "O identificador do documento é inválido."
            : loadError ?? "Documento não encontrado.";

        return (
            <div className="max-w-xl mx-auto bg-neutral-primary-soft border border-default rounded-base p-6 shadow-xs">
                <h1 className="text-xl font-bold text-heading mb-2">
                    Erro ao abrir documento
                </h1>
                <p className="text-body text-sm mb-6">{message}</p>
                <div className="flex flex-wrap gap-3">
                    {!isInvalidId && (
                        <button
                            type="button"
                            onClick={() => setReloadToken((prev) => prev + 1)}
                            className="text-brand-text bg-brand hover:bg-brand-strong rounded-base text-sm font-medium px-4 py-2 transition-colors cursor-pointer"
                        >
                            Tentar novamente
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => router.push("/documents")}
                        className="text-heading bg-neutral-secondary-low hover:bg-neutral-secondary-medium border border-default rounded-base text-sm font-medium px-4 py-2 transition-colors cursor-pointer"
                    >
                        Voltar para Meus Documentos
                    </button>
                </div>
            </div>
        );
    }

    return <DocumentForm key={documentData.id} document={documentData} />;
};

export default EditDocument;
