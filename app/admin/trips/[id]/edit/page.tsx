'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import LoadingSpinner from "@/components/LoadingSpinner";
import TripForm, { hasTripChanges } from "@/components/TripForm";
import { getTripById, updateTrip } from "@/services/trips";
import { TripType } from "@/types/trip";

const EditTrip = () => {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const numericId = Number(params.id);
    const isInvalidId = !Number.isInteger(numericId) || numericId <= 0;

    const [tripData, setTripData] = useState<TripType | undefined>(undefined);
    const [isLoading, setIsLoading] = useState<boolean>(!isInvalidId);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [reloadToken, setReloadToken] = useState<number>(0);

    useEffect(() => {
        if (isInvalidId) {
            return;
        }

        let cancelled = false;

        const loadTrip = async (): Promise<void> => {
            try {
                const data = await getTripById(numericId);
                if (!cancelled) {
                    setTripData(data);
                    setLoadError(null);
                }
            } catch {
                if (!cancelled) {
                    setTripData(undefined);
                    setLoadError("Não foi possível carregar os dados desta viagem.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void loadTrip();

        return () => {
            cancelled = true;
        };
    }, [numericId, isInvalidId, reloadToken]);

    const handleRetryLoad = (): void => {
        setIsLoading(true);
        setLoadError(null);
        setReloadToken((prev) => prev + 1);
    };

    const handleUpdateTrip = async (updatedData: TripType): Promise<void> => {
        if (tripData && !hasTripChanges(tripData, updatedData)) {
            return;
        }

        setIsSubmitting(true);
        setSubmitError(null);

        try {
            await updateTrip(numericId, updatedData);
            router.push("/admin/trips");
            router.refresh();
        } catch {
            setSubmitError(
                "Não foi possível salvar as alterações da viagem. Tente novamente."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            <nav aria-label="Navegação estrutural" className="text-sm text-body">
                <ol className="flex flex-wrap items-center gap-2">
                    <li>
                        <Link
                            href="/admin"
                            className="font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Painel da Secretaria
                        </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li>
                        <Link
                            href="/admin/trips"
                            className="font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Gerenciar Viagens
                        </Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li className="text-body">Editar Viagem</li>
                </ol>
            </nav>

            {isLoading ? (
                <div className="rounded-base border border-default bg-neutral-primary-soft p-8 shadow-xs">
                    <LoadingSpinner />
                </div>
            ) : isInvalidId || loadError || !tripData ? (
                <div
                    role="alert"
                    className="max-w-xl space-y-4 rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs"
                >
                    <h1 className="text-2xl font-bold text-heading">Erro ao abrir viagem</h1>
                    <p className="text-sm text-body">
                        {isInvalidId
                            ? "O identificador informado para esta viagem não é válido."
                            : loadError ?? "Viagem não encontrada."}
                    </p>
                    <div className="flex flex-wrap gap-3">
                        {!isInvalidId && (
                            <button
                                type="button"
                                onClick={handleRetryLoad}
                                className="inline-flex min-h-11 items-center justify-center rounded-base bg-brand px-4 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                            >
                                Tentar novamente
                            </button>
                        )}
                        <Link
                            href="/admin/trips"
                            className="inline-flex min-h-11 items-center justify-center rounded-base border border-default-medium bg-nav-card px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            Voltar para Viagens
                        </Link>
                    </div>
                </div>
            ) : (
                <>
                    <header className="space-y-2">
                        <h1 className="text-3xl font-bold tracking-tight text-heading">
                            Editar Viagem
                        </h1>
                        <p className="text-base text-body">
                            Atualize os dados da rota e salve para aplicar as mudanças aos
                            estudantes.
                        </p>
                    </header>

                    {submitError && (
                        <div
                            role="alert"
                            className="rounded-base border border-status-rejected/40 bg-status-rejected/15 p-4 text-sm font-semibold text-heading"
                        >
                            {submitError}
                        </div>
                    )}

                    <div className="rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs">
                        <TripForm
                            key={tripData.id}
                            trip={tripData}
                            isSubmitting={isSubmitting}
                            onSubmit={handleUpdateTrip}
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default EditTrip;
