'use client';

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { uploadDocument, updateDocument } from "@/services/documents";
import { BackendDocumentCode, DocumentType } from "@/types/document";
import { FormErrors } from "@/types/form";
import {
    DOCUMENT_FORM_OPTIONS,
    isMandatoryDocumentCode,
    mapDocumentApiFieldErrors,
    normalizeDocumentCode,
    normalizeDocumentDisplayStatus,
    validateDocumentFile,
    validateDocumentSubmission,
} from "@/lib/documents";
import { parseApiError } from "@/lib/api-errors";
import { getCurrentUserId } from "@/lib/session";

interface DocumentFormProps {
    document?: DocumentType;
}

const DocumentForm = ({ document }: DocumentFormProps) => {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [documentType, setDocumentType] = useState<BackendDocumentCode | "">(() => {
        if (document?.type) {
            return normalizeDocumentCode(document.type) ?? "";
        }
        return normalizeDocumentCode(searchParams.get("type")) ?? "";
    });
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<FormErrors>({});

    const existingFileName = document?.fileName ?? null;
    const normalizedDocumentStatus = document
        ? normalizeDocumentDisplayStatus(document.status)
        : null;
    const rejectionReason =
        normalizedDocumentStatus === "REJEITADO"
            ? document?.rejectionReason?.trim() ?? ""
            : "";
    const showApprovedMandatoryWarning =
        normalizedDocumentStatus === "APROVADO" &&
        isMandatoryDocumentCode(document?.type);

    const applySelectedFile = (selectedFile: File | undefined) => {
        setErrors((prev) => ({ ...prev, file: undefined, global: undefined }));

        if (!selectedFile) {
            return;
        }

        const validationError = validateDocumentFile(selectedFile);
        if (validationError) {
            setErrors((prev) => ({ ...prev, file: validationError }));
            setFile(null);
            return;
        }

        setFile(selectedFile);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        applySelectedFile(e.target.files?.[0]);
        e.target.value = "";
    };

    const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragging) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        applySelectedFile(e.dataTransfer.files?.[0]);
    };

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();

        const newErrors = validateDocumentSubmission({ documentType, file });
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        if (!file || !documentType) {
            return;
        }

        try {
            setIsLoading(true);
            setErrors({});

            if (document?.id) {
                await updateDocument(document.id, file, documentType);
            } else {
                await uploadDocument(file, documentType, getCurrentUserId());
            }

            router.push("/documents");
            router.refresh();
        } catch (err) {
            console.error("Erro na comunicação com a API:", err);
            const parsed = parseApiError(
                err,
                "Ocorreu um erro ao enviar o documento. Tente novamente."
            );
            const fieldErrors = mapDocumentApiFieldErrors(parsed.fields);
            setErrors({
                ...fieldErrors,
                global: parsed.message,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const dropzoneColorClass =
        isDragging || file
            ? "border-brand bg-brand/10"
            : errors.file
                ? "border-red-500 hover:border-red-500"
                : "border-default-medium hover:border-brand hover:bg-neutral-secondary-low";

    return (
        <div className="max-w-2xl mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-heading">
                    {document?.id ? "Reenviar Documento" : "Anexar Documento"}
                </h1>
                <p className="text-body mt-1">Envie seus comprovantes em formato PDF ou Imagem.</p>
            </div>

            {rejectionReason && (
                <div
                    role="alert"
                    className="mb-6 p-4 bg-red-500/10 border border-red-500/40 rounded-base text-red-700 dark:text-red-300 text-sm"
                >
                    <p className="font-semibold">Motivo da rejeição:</p>
                    <p className="mt-1">{rejectionReason}</p>
                </div>
            )}

            {showApprovedMandatoryWarning && (
                <div
                    role="status"
                    className="mb-6 p-4 bg-amber-500/10 border border-amber-500/40 rounded-base text-amber-800 dark:text-amber-200 text-sm"
                >
                    <p className="font-semibold">Atenção ao reenviar documento aprovado:</p>
                    <p className="mt-1">
                        Ao reenviar um documento obrigatório já aprovado, ele voltará para
                        &quot;Em Análise&quot; e seu passe ativo será temporariamente suspenso
                        até a nova aprovação.
                    </p>
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="bg-neutral-primary-soft p-6 md:p-8 border border-default rounded-base shadow-xl"
            >
                <div className="mb-6">
                    <label htmlFor="type" className="block text-sm font-medium text-heading mb-2">
                        Tipo de Documento
                    </label>
                    <select
                        id="type"
                        value={documentType}
                        disabled={isLoading}
                        onChange={(e) => {
                            setDocumentType(normalizeDocumentCode(e.target.value) ?? "");
                            setErrors((prev) => ({ ...prev, type: undefined }));
                        }}
                        className={`w-full p-3 bg-neutral-secondary-medium border text-heading text-sm rounded-base outline-none shadow-xs transition-colors disabled:opacity-60 ${
                            errors.type
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                : "border-default-medium focus:border-brand focus:ring-brand"
                        }`}
                    >
                        <option value="" disabled>
                            Selecione o documento...
                        </option>
                        {DOCUMENT_FORM_OPTIONS.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                    {errors.type && (
                        <p className="text-status-rejected dark:text-red-300 text-xs mt-1">
                            {errors.type}
                        </p>
                    )}
                </div>

                <div className="mb-6">
                    <label htmlFor="dropzone-file" className="block text-sm font-medium text-heading mb-2">
                        Arquivo
                    </label>
                    <label
                        htmlFor="dropzone-file"
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-base cursor-pointer transition-colors ${dropzoneColorClass}`}
                    >
                        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                            <svg
                                className={`w-10 h-10 mb-3 ${file || isDragging ? "text-brand-strong dark:text-brand" : "text-body"}`}
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={1.5}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z"
                                />
                            </svg>
                            {file ? (
                                <>
                                    <p className="mb-1 text-sm text-heading font-semibold">{file.name}</p>
                                    <p className="text-xs text-body">
                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                    </p>
                                </>
                            ) : existingFileName ? (
                                <>
                                    <p className="mb-1 text-sm text-heading font-semibold">
                                        Arquivo atual: {existingFileName}
                                    </p>
                                    <p className="text-xs text-body">
                                        Clique ou arraste um novo arquivo para substituir
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="mb-1 text-sm text-body">
                                        <span className="font-semibold text-heading">
                                            Clique para selecionar
                                        </span>{" "}
                                        ou arraste o arquivo
                                    </p>
                                    <p className="text-xs text-body">PDF, PNG ou JPG (Max. 5MB)</p>
                                </>
                            )}
                        </div>
                        <input
                            id="dropzone-file"
                            type="file"
                            disabled={isLoading}
                            className="hidden"
                            accept=".pdf, image/jpeg, image/png"
                            onChange={handleFileChange}
                        />
                    </label>
                    {errors.file && (
                        <p className="text-status-rejected dark:text-red-300 text-xs mt-2 font-medium">
                            {errors.file}
                        </p>
                    )}
                </div>

                {errors.global && (
                    <div
                        role="alert"
                        className="mb-6 p-3 bg-red-500/10 border border-red-500/50 rounded-base text-red-700 dark:text-red-300 text-sm flex items-start gap-2"
                    >
                        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                        </svg>
                        <span>{errors.global}</span>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full text-brand-text bg-brand hover:bg-brand-strong disabled:opacity-50 disabled:cursor-not-allowed focus:ring-4 focus:ring-brand-medium shadow-xs font-bold rounded-base text-sm px-5 py-3 transition-colors flex justify-center items-center cursor-pointer"
                >
                    {isLoading
                        ? "Enviando..."
                        : document?.id
                            ? "Enviar Novo Arquivo"
                            : "Enviar Documento"}
                </button>
            </form>
        </div>
    );
};

export default DocumentForm;
