'use client';

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import LoadingSpinner from "@/components/LoadingSpinner";
import { parseApiError } from "@/lib/api-errors";
import { formatCredentialShift, formatCredentialValidity } from "@/lib/credentials";
import { verifyCredentialToken } from "@/services/credentials";
import { CredentialVerificationResponse } from "@/types/credential";

const DEFAULT_NOT_FOUND_MESSAGE = "Nenhuma carteirinha corresponde a este código.";
const DEFAULT_ERROR_MESSAGE = "Não foi possível verificar a carteirinha no momento.";

const STATUS_LABELS: Record<string, string> = {
    ATIVA: "Ativa",
    EXPIRADA: "Expirada",
    REVOGADA: "Revogada",
};

function formatStatusLabel(status: string, valid: boolean): string {
    const normalized = status.trim().toUpperCase();
    return STATUS_LABELS[normalized] ?? (valid ? "Ativa" : "Inválida");
}

export interface CredentialVerificationViewProps {
    isLoading: boolean;
    result: CredentialVerificationResponse | null;
    notFoundMessage: string | null;
    errorMessage: string | null;
    onRetry: () => void;
}

export function CredentialVerificationView({
    isLoading,
    result,
    notFoundMessage,
    errorMessage,
    onRetry,
}: CredentialVerificationViewProps): React.JSX.Element {
    return (
        <div className="min-h-screen bg-neutral-primary text-heading flex flex-col justify-between px-4 py-8 sm:px-6">
            <header className="w-full max-w-md mx-auto flex items-center justify-center pb-6">
                <BrandLogo size="lg" href="/" />
            </header>

            <main className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center">
                {isLoading ? (
                    <section className="bg-neutral-primary-soft border border-default rounded-base p-8 shadow-sm text-center">
                        <LoadingSpinner />
                        <p className="mt-4 text-sm text-body">
                            Verificando autenticidade da carteirinha...
                        </p>
                    </section>
                ) : errorMessage ? (
                    <section
                        role="alert"
                        className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-base p-6 shadow-sm text-center space-y-4"
                    >
                        <h1 className="text-xl font-bold text-red-700 dark:text-red-300">
                            Não foi possível verificar
                        </h1>
                        <p className="text-sm text-red-700 dark:text-red-300">{errorMessage}</p>
                        <button
                            type="button"
                            onClick={onRetry}
                            className="inline-flex items-center justify-center rounded-base bg-brand hover:bg-brand-strong text-brand-text font-semibold px-5 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium cursor-pointer"
                        >
                            Tentar novamente
                        </button>
                    </section>
                ) : notFoundMessage || !result ? (
                    <section className="bg-neutral-primary-soft border border-default rounded-base p-6 shadow-sm text-center space-y-3">
                        <h1 className="text-xl font-bold text-heading">
                            Carteirinha não encontrada
                        </h1>
                        <p className="text-sm text-body">
                            {notFoundMessage ?? DEFAULT_NOT_FOUND_MESSAGE}
                        </p>
                    </section>
                ) : (
                    <VerificationResultCard result={result} />
                )}
            </main>

            <footer className="w-full max-w-md mx-auto pt-8 text-center text-xs text-body flex items-center justify-center gap-4">
                <Link href="/home" className="hover:text-heading underline underline-offset-4">
                    Acessar painel
                </Link>
                <span aria-hidden="true">•</span>
                <Link href="/" className="hover:text-heading underline underline-offset-4">
                    Página inicial
                </Link>
            </footer>
        </div>
    );
}

function VerificationResultCard({
    result,
}: {
    result: CredentialVerificationResponse;
}): React.JSX.Element {
    const isValid = result.valid;
    const statusLabel = formatStatusLabel(result.status, isValid);
    const shiftLabel = formatCredentialShift(result.shift);
    const validityLabel = formatCredentialValidity(result.validUntil);

    return (
        <section
            className={`bg-neutral-primary-soft border-2 rounded-base shadow-md overflow-hidden ${
                isValid
                    ? "border-status-approved"
                    : "border-red-300 dark:border-red-800"
            }`}
        >
            <div
                className={`px-6 py-5 border-b ${
                    isValid
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900"
                        : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900"
                }`}
            >
                <div className="flex items-center justify-between gap-3">
                    <h1
                        className={`text-xl font-bold ${
                            isValid
                                ? "text-status-approved"
                                : "text-red-700 dark:text-red-300"
                        }`}
                    >
                        {isValid ? "Carteirinha Válida" : "Carteirinha Inválida"}
                    </h1>
                    <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
                            isValid
                                ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200"
                                : "bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200"
                        }`}
                    >
                        {statusLabel}
                    </span>
                </div>
                {result.message ? (
                    <p
                        className={`mt-2 text-sm ${
                            isValid
                                ? "text-emerald-800 dark:text-emerald-200"
                                : "text-red-700 dark:text-red-300"
                        }`}
                    >
                        {result.message}
                    </p>
                ) : null}
            </div>

            <dl className="p-6 space-y-4">
                <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-body">
                        Estudante
                    </dt>
                    <dd className="mt-1 text-base font-semibold text-heading">
                        {result.studentName}
                    </dd>
                </div>

                <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-body">
                        Instituição de Ensino
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-heading">
                        {result.instituteName}
                    </dd>
                </div>

                <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-body">
                        Curso
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-heading">
                        {result.courseName}
                    </dd>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-default">
                    <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-body">
                            Turno
                        </dt>
                        <dd className="mt-1.5">
                            <span className="inline-flex items-center rounded-full bg-neutral-secondary-low px-2.5 py-0.5 text-xs font-medium text-heading border border-default">
                                {shiftLabel}
                            </span>
                        </dd>
                    </div>

                    <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-body">
                            Validade
                        </dt>
                        <dd className="mt-1.5 text-sm font-semibold text-heading">
                            {validityLabel}
                        </dd>
                    </div>
                </div>
            </dl>
        </section>
    );
}

export default function VerifyCredentialPage(): React.JSX.Element {
    const params = useParams<{ token?: string | string[] }>();
    const rawParam = params?.token;
    const credentialCode =
        typeof rawParam === "string"
            ? rawParam.trim()
            : Array.isArray(rawParam)
              ? (rawParam[0] ?? "").trim()
              : "";

    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [result, setResult] = useState<CredentialVerificationResponse | null>(null);
    const [notFoundMessage, setNotFoundMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState<number>(0);

    const handleRetry = useCallback(() => {
        setRetryCount((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let isActive = true;

        async function loadVerification(): Promise<void> {
            if (!credentialCode) {
                if (isActive) {
                    setResult(null);
                    setErrorMessage(null);
                    setNotFoundMessage(DEFAULT_NOT_FOUND_MESSAGE);
                    setIsLoading(false);
                }
                return;
            }

            setIsLoading(true);
            setResult(null);
            setNotFoundMessage(null);
            setErrorMessage(null);

            try {
                const outcome = await verifyCredentialToken(credentialCode);
                if (!isActive) {
                    return;
                }

                if (outcome.kind === "NOT_FOUND") {
                    setNotFoundMessage(outcome.message);
                } else {
                    setResult(outcome.data);
                }
            } catch (error) {
                if (!isActive) {
                    return;
                }
                const parsed = parseApiError(error, DEFAULT_ERROR_MESSAGE);
                setErrorMessage(parsed.message);
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        void loadVerification();

        return () => {
            isActive = false;
        };
    }, [credentialCode, retryCount]);

    return (
        <CredentialVerificationView
            isLoading={isLoading}
            result={result}
            notFoundMessage={notFoundMessage}
            errorMessage={errorMessage}
            onRetry={handleRetry}
        />
    );
}
