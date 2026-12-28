import type { Metadata } from "next";
import Link from "next/link";
import FaqAccordion from "@/components/FaqAccordion";
import { FAQ_ITEMS, HOW_IT_WORKS_STEPS, PLATFORM_MODALITIES } from "@/lib/about";
import { ModalityStatusTone, StepIconKind } from "@/types/about";

export const metadata: Metadata = {
    title: "Sobre | Bus Pass",
    description:
        "Conheça como o BusPass digitaliza o cadastro do transporte universitário municipal e a verificação de embarque por QR Code.",
};

function renderStepIcon(icon: StepIconKind) {
    switch (icon) {
        case "upload":
            return (
                <svg
                    className="size-6 text-brand-strong dark:text-brand"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z"
                    />
                </svg>
            );
        case "review":
            return (
                <svg
                    className="size-6 text-brand-strong dark:text-brand"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                    />
                </svg>
            );
        case "qrcode":
            return (
                <svg
                    className="size-6 text-brand-strong dark:text-brand"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5Z"
                    />
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6.75 6.75h.75v.75h-.75v-.75ZM6.75 16.5h.75v.75h-.75v-.75ZM16.5 6.75h.75v.75h-.75v-.75ZM13.5 13.5h.75v.75h-.75v-.75ZM13.5 19.5h.75v.75h-.75v-.75ZM19.5 13.5h.75v.75h-.75v-.75ZM19.5 19.5h.75v.75h-.75v-.75ZM16.5 16.5h.75v.75h-.75v-.75Z"
                    />
                </svg>
            );
    }
}

function getBadgeClasses(tone: ModalityStatusTone): string {
    return tone === "approved"
        ? "bg-status-approved/15 text-heading dark:text-status-approved border border-status-approved/30"
        : "bg-status-pending/15 text-heading dark:text-status-pending border border-status-pending/30";
}

function renderFeatureIcon(tone: ModalityStatusTone) {
    if (tone === "approved") {
        return (
            <svg
                className="size-4 shrink-0 text-status-approved mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
                aria-hidden="true"
            >
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
        );
    }

    return (
        <svg
            className="size-4 shrink-0 text-status-pending mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        </svg>
    );
}

export default function AboutPage() {
    return (
        <div className="max-w-5xl mx-auto pb-12 space-y-12">
            <section
                aria-labelledby="about-hero-heading"
                className="bg-neutral-primary-soft border border-default rounded-base p-6 md:p-10 shadow-xs"
            >
                <span className="inline-flex items-center bg-brand/15 text-heading dark:text-brand border border-brand/30 rounded-full px-3 py-1 text-xs font-semibold">
                    Sobre o BusPass
                </span>
                <h1
                    id="about-hero-heading"
                    className="text-3xl md:text-4xl font-bold text-heading tracking-tight mt-4"
                >
                    Transporte universitário digital, sem filas e sem papelada
                </h1>
                <p className="text-body text-base md:text-lg mt-3 max-w-3xl leading-relaxed">
                    O BusPass foi criado para eliminar filas presenciais e cópias impressas na{" "}
                    <span className="font-semibold text-heading">Secretaria de Educação</span>{" "}
                    durante o cadastro do transporte universitário municipal, além de digitalizar a
                    verificação de embarque feita pelos motoristas com QR Code.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                        href="/documents"
                        className="text-brand-text bg-brand hover:bg-brand-strong focus:ring-4 focus:ring-brand-medium font-semibold rounded-base text-sm px-5 py-3 shadow-xs transition-colors inline-flex items-center gap-2"
                    >
                        Enviar Documentos
                    </Link>
                    <Link
                        href="/trips"
                        className="text-heading bg-nav-card hover:bg-nav-card-hover border border-default-medium font-semibold rounded-base text-sm px-5 py-3 shadow-xs transition-colors inline-flex items-center gap-2"
                    >
                        Ver Viagens Disponíveis
                    </Link>
                </div>
            </section>

            <section aria-labelledby="how-it-works-heading">
                <h2 id="how-it-works-heading" className="text-2xl font-bold text-heading">
                    Como Funciona
                </h2>
                <p className="text-body mt-1">
                    Acompanhe as três etapas do passe estudantil municipal, do envio à conferência no
                    embarque.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
                    {HOW_IT_WORKS_STEPS.map((step) => (
                        <article
                            key={step.id}
                            className="bg-neutral-primary-soft p-6 border border-default rounded-base shadow-xs flex flex-col h-full"
                        >
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <span className="inline-flex items-center bg-neutral-secondary-low border border-default text-xs font-semibold text-heading px-2.5 py-1 rounded-base">
                                    Passo {step.stepNumber}
                                </span>
                                {renderStepIcon(step.icon)}
                            </div>

                            <h3 className="text-lg font-semibold text-heading">{step.title}</h3>
                            <p className="text-sm text-body mt-2 leading-relaxed">
                                {step.description}
                            </p>

                            <div className="mt-auto pt-4 flex flex-wrap gap-2">
                                {step.highlights.map((highlight) => (
                                    <span
                                        key={highlight}
                                        className="bg-neutral-secondary-low border border-default text-xs font-medium text-heading px-2.5 py-1 rounded-base"
                                    >
                                        {highlight}
                                    </span>
                                ))}
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section aria-labelledby="modalities-heading">
                <h2 id="modalities-heading" className="text-2xl font-bold text-heading">
                    Modalidades da Plataforma
                </h2>
                <p className="text-body mt-1">
                    Conheça o que já está ativo para o transporte universitário e o que chegará na
                    próxima fase.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
                    {PLATFORM_MODALITIES.map((modality) => (
                        <article
                            key={modality.id}
                            className="bg-neutral-primary-soft p-6 border border-default rounded-base shadow-xs flex flex-col h-full"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <h3 className="text-xl font-bold text-heading">{modality.title}</h3>
                                <span
                                    className={`inline-flex items-center shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getBadgeClasses(
                                        modality.badgeTone
                                    )}`}
                                >
                                    {modality.badgeLabel}
                                </span>
                            </div>

                            <p className="text-sm text-body mt-2 leading-relaxed">
                                {modality.subtitle}
                            </p>

                            <ul className="mt-5 pt-4 border-t border-default space-y-2.5">
                                {modality.features.map((feature) => (
                                    <li
                                        key={feature}
                                        className="flex items-start gap-2.5 text-sm text-heading"
                                    >
                                        {renderFeatureIcon(modality.badgeTone)}
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>
                        </article>
                    ))}
                </div>
            </section>

            <section aria-labelledby="faq-heading">
                <h2 id="faq-heading" className="text-2xl font-bold text-heading">
                    Perguntas Frequentes
                </h2>
                <p className="text-body mt-1">
                    Respostas rápidas sobre envio de arquivos, validação e embarque.
                </p>

                <div className="mt-6">
                    <FaqAccordion items={FAQ_ITEMS} defaultOpenId={FAQ_ITEMS[0]?.id ?? null} />
                </div>
            </section>
        </div>
    );
}
