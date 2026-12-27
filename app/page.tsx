import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LANDING_HIGHLIGHTS, LANDING_NAV_LINKS } from "@/lib/landing";
import { HighlightIcon } from "@/types/landing";

export const metadata: Metadata = {
    title: "BusPass | Passe escolar digital",
    description:
        "Envie seus documentos pelo celular e acompanhe a aprovação da prefeitura para receber sua carteirinha estudantil digital no transporte escolar.",
};

function renderHighlightIcon(icon: HighlightIcon) {
    switch (icon) {
        case "digital":
            return (
                <svg
                    className="size-6 shrink-0 text-brand mt-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M10.5 1.5H8.25A2.25 2.25 0 0 0 6 3.75v16.5a2.25 2.25 0 0 0 2.25 2.25h7.5A2.25 2.25 0 0 0 18 20.25V3.75a2.25 2.25 0 0 0-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"
                    />
                </svg>
            );
        case "qrcode":
            return (
                <svg
                    className="size-6 shrink-0 text-brand mt-0.5"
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
        case "routes":
            return (
                <svg
                    className="size-6 shrink-0 text-brand mt-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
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
}

export default function LandingPage() {
    return (
        <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-hero-scrim text-hero-fg">
            <Image
                src="/images/landing.jpeg"
                alt=""
                fill
                priority
                sizes="100vw"
                className="object-cover object-[55%_center] lg:object-center"
            />

            <div
                aria-hidden="true"
                className="absolute inset-0 bg-linear-to-t from-hero-scrim/85 via-hero-scrim/45 via-45% to-hero-scrim/20 lg:bg-linear-to-r lg:from-hero-scrim/80 lg:via-hero-scrim/45 lg:via-40% lg:to-transparent lg:to-75%"
            />

            <header className="relative z-10 flex items-center justify-between px-5 py-4 md:px-10 md:py-6">
                <Link
                    href="/"
                    aria-label="BusPass, página inicial"
                    className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-hero-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium rounded-base"
                >
                    <svg
                        className="size-7 text-brand shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10M4 16h16M4 16v2a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1v-2m12.5 0v2a1 1 0 0 1-1 1H17.5a1 1 0 0 1-1-1v-2M4 11h16M8 14h.01M16 14h.01"
                        />
                    </svg>
                    <span>
                        Bus<span className="text-brand">Pass</span>
                    </span>
                </Link>

                <nav aria-label="Navegação pública" className="flex items-center gap-2 sm:gap-4">
                    {LANDING_NAV_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="min-h-11 inline-flex items-center px-3 text-sm md:text-base font-medium text-hero-fg-muted hover:text-hero-fg transition-colors rounded-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                        >
                            {link.label}
                        </Link>
                    ))}
                    <Link
                        href="/login"
                        className="min-h-11 inline-flex items-center justify-center rounded-full border border-hero-fg/40 px-5 text-sm md:text-base font-semibold text-hero-fg hover:bg-hero-fg/10 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Entrar
                    </Link>
                </nav>
            </header>

            <section
                aria-labelledby="landing-hero-heading"
                className="relative z-10 px-5 py-10 md:px-10"
            >
                <div className="max-w-xl lg:max-w-2xl">
                    <span className="inline-flex items-center bg-brand/15 text-brand border border-brand/40 rounded-full px-3 py-1 text-xs font-semibold">
                        Transporte Escolar Digital
                    </span>

                    <h1
                        id="landing-hero-heading"
                        className="mt-4 text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-tight text-hero-fg"
                    >
                        Seu passe escolar na palma da mão.
                    </h1>

                    <p className="mt-4 text-base md:text-lg text-hero-fg-muted leading-relaxed">
                        Envie seus documentos pelo celular, acompanhe a aprovação da prefeitura e
                        apresente sua carteirinha estudantil digital no embarque.
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row gap-3">
                        <Link
                            href="/user/sign-up"
                            className="inline-flex items-center justify-center bg-brand text-brand-text hover:bg-brand-strong font-semibold rounded-base min-h-12 px-6 text-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium transition-colors"
                        >
                            Começar agora
                        </Link>
                        <Link
                            href="/about"
                            className="inline-flex items-center justify-center border border-hero-fg/40 bg-hero-fg/10 hover:bg-hero-fg/20 text-hero-fg backdrop-blur-sm font-semibold rounded-base min-h-12 px-6 text-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium transition-colors"
                        >
                            Como funciona
                        </Link>
                    </div>
                </div>
            </section>

            <section
                aria-label="Destaques"
                className="relative z-10 px-5 pb-6 md:px-10 md:pb-10"
            >
                <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
                    {LANDING_HIGHLIGHTS.map((item) => (
                        <li
                            key={item.id}
                            className="flex items-start gap-3 rounded-base border border-hero-fg/15 bg-hero-scrim/60 backdrop-blur-md p-4"
                        >
                            {renderHighlightIcon(item.icon)}
                            <div>
                                <h2 className="text-base font-semibold text-hero-fg">
                                    {item.title}
                                </h2>
                                <p className="text-sm text-hero-fg-muted mt-1 leading-relaxed">
                                    {item.description}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>
        </main>
    );
}
