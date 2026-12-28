import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

export interface AuthCardShellProps {
    title: string;
    subtitle: string;
    footerPrompt: string;
    footerLinkLabel: string;
    footerLinkHref: string;
    maxWidth?: "md" | "lg";
    children: React.ReactNode;
}

export default function AuthCardShell({
    title,
    subtitle,
    footerPrompt,
    footerLinkLabel,
    footerLinkHref,
    maxWidth = "md",
    children,
}: AuthCardShellProps): React.JSX.Element {
    const widthClass = maxWidth === "lg" ? "max-w-lg" : "max-w-md";

    return (
        <main className="min-h-screen flex flex-col items-center justify-center bg-neutral-primary px-4 py-10 sm:px-6">
            <BrandLogo href="/" size="lg" surface="theme" className="mb-6" />

            <section
                className={`w-full ${widthClass} rounded-base border border-default bg-neutral-primary-soft p-6 shadow-sm md:p-8`}
            >
                <header className="mb-6 space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight text-heading">{title}</h1>
                    <p className="text-sm leading-relaxed text-body">{subtitle}</p>
                </header>

                {children}

                <footer className="mt-6 border-t border-default pt-5 text-center text-sm text-body">
                    <span>{footerPrompt} </span>
                    <Link
                        href={footerLinkHref}
                        className="font-semibold text-heading underline decoration-brand underline-offset-4 transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        {footerLinkLabel}
                    </Link>
                </footer>
            </section>

            <Link
                href="/"
                className="mt-6 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-base px-3 py-2 text-sm font-semibold text-body transition-colors hover:text-brand-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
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
                        d="M15.75 19.5 8.25 12l7.5-7.5"
                    />
                </svg>
                Voltar para o início
            </Link>
        </main>
    );
}
