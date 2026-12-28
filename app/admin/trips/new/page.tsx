'use client';

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TripForm from "@/components/TripForm";
import { createTrip } from "@/services/trips";
import { FormErrors } from "@/types/form";
import { TripType } from "@/types/trip";

const NewTrip = () => {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errors, setErrors] = useState<FormErrors>({});

    const handleCreateTrip = async (data: TripType): Promise<void> => {
        setIsSubmitting(true);
        setErrors({});

        try {
            await createTrip(data);
            router.push("/admin/trips");
            router.refresh();
        } catch {
            setErrors({
                global: "Não foi possível cadastrar a viagem. Verifique os dados e tente novamente.",
            });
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
                    <li className="text-body">Nova Viagem</li>
                </ol>
            </nav>

            <header className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-heading">
                    Cadastrar Nova Viagem
                </h1>
                <p className="text-base text-body">
                    Preencha origem, destino, horário de saída e modalidade do transporte escolar.
                </p>
            </header>

            {errors.global && (
                <div
                    role="alert"
                    className="rounded-base border border-status-rejected/40 bg-status-rejected/15 p-4 text-sm font-semibold text-heading"
                >
                    {errors.global}
                </div>
            )}

            <div className="rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs">
                <TripForm isSubmitting={isSubmitting} onSubmit={handleCreateTrip} />
            </div>
        </div>
    );
};

export default NewTrip;
