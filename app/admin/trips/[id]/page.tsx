'use client';

import Link from "next/link";
import { useParams } from "next/navigation";
import TripDetails from "@/components/TripDetails";

const AdminTripPage = () => {
    const params = useParams<{ id: string }>();
    const numericId = Number(params.id);
    const isInvalidId = !Number.isInteger(numericId) || numericId <= 0;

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
                    <li className="text-body">Detalhes</li>
                </ol>
            </nav>

            {isInvalidId ? (
                <div
                    role="alert"
                    className="max-w-xl space-y-4 rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs"
                >
                    <h1 className="text-2xl font-bold text-heading">Viagem inválida</h1>
                    <p className="text-sm text-body">
                        O identificador informado para esta viagem não é válido.
                    </p>
                    <Link
                        href="/admin/trips"
                        className="inline-flex min-h-11 items-center justify-center rounded-base bg-brand px-4 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Voltar para Viagens
                    </Link>
                </div>
            ) : (
                <>
                    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-2">
                            <h1 className="text-3xl font-bold tracking-tight text-heading">
                                Detalhes da Viagem
                            </h1>
                            <p className="text-base text-body">
                                Confira as informações desta rota do transporte escolar.
                            </p>
                        </div>

                        <Link
                            href={`/admin/trips/${numericId}/edit`}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-base bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            <svg
                                className="size-4 shrink-0"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2}
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125"
                                />
                            </svg>
                            Editar Viagem
                        </Link>
                    </header>

                    <TripDetails />
                </>
            )}
        </div>
    );
};

export default AdminTripPage;
