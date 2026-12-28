'use client';

import Link from "next/link";
import TripsGrid from "@/components/TripsGrid";

const AdminTrips = () => {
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
                    <li className="text-body">Gerenciar Viagens</li>
                </ol>
            </nav>

            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                    <h1 className="text-3xl font-bold tracking-tight text-heading">
                        Gerenciar Viagens
                    </h1>
                    <p className="text-base text-body">
                        Cadastre novas rotas, atualize horários e acompanhe as viagens do
                        transporte escolar.
                    </p>
                </div>

                <Link
                    href="/admin/trips/new"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-base bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    <svg
                        className="size-5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 4.5v15m7.5-7.5h-15"
                        />
                    </svg>
                    Nova Viagem
                </Link>
            </header>

            <TripsGrid isAdmin={true} hideCreateButton={true} />
        </div>
    );
};

export default AdminTrips;
