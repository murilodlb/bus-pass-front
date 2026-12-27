import Link from "next/link";

export const BUS_ICON_PATH =
    "M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10M4 16h16M4 16v2a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1v-2m12.5 0v2a1 1 0 0 1-1 1H17.5a1 1 0 0 1-1-1v-2M4 11h16M8 14h.01M16 14h.01";

export type BrandLogoSize = "sm" | "md" | "lg";
export type BrandLogoSurface = "theme" | "hero";

export interface BusIconProps {
    className?: string;
}

export function BusIcon({ className }: BusIconProps): React.JSX.Element {
    return (
        <svg
            className={className}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
        >
            <path strokeLinecap="round" strokeLinejoin="round" d={BUS_ICON_PATH} />
        </svg>
    );
}

export interface BrandLogoProps {
    size?: BrandLogoSize;
    showText?: boolean;
    surface?: BrandLogoSurface;
    href?: string;
    ariaLabel?: string;
    onClick?: () => void;
    className?: string;
}

const SIZE_CLASSES: Record<
    BrandLogoSize,
    { text: string; heroIcon: string; badge: string; badgeIcon: string }
> = {
    sm: { text: "text-lg", heroIcon: "size-5", badge: "size-7 rounded-md", badgeIcon: "size-4" },
    md: { text: "text-xl", heroIcon: "size-6", badge: "size-9 rounded-lg", badgeIcon: "size-5" },
    lg: { text: "text-2xl", heroIcon: "size-7", badge: "size-10 rounded-lg", badgeIcon: "size-6" },
};

function resolveAriaLabel(href: string | undefined, ariaLabel: string | undefined): string {
    if (ariaLabel) {
        return ariaLabel;
    }
    if (href === "/") {
        return "BusPass, página inicial";
    }
    if (href === "/home") {
        return "BusPass, ir para Início";
    }
    return "BusPass";
}

export default function BrandLogo({
    size = "md",
    showText = true,
    surface = "theme",
    href,
    ariaLabel,
    onClick,
    className,
}: BrandLogoProps): React.JSX.Element {
    const scale = SIZE_CLASSES[size];
    const isHero = surface === "hero";
    const resolvedLabel = resolveAriaLabel(href, ariaLabel);

    const iconElement = isHero ? (
        <BusIcon className={`${scale.heroIcon} text-brand shrink-0`} />
    ) : (
        <span
            className={`${scale.badge} inline-flex items-center justify-center bg-brand-text text-brand shrink-0`}
        >
            <BusIcon className={scale.badgeIcon} />
        </span>
    );

    const wordmarkElement = showText ? (
        <span className={`${scale.text} font-bold tracking-tight whitespace-nowrap`}>
            Bus
            <span className={isHero ? "text-brand" : "text-brand-accent"}>Pass</span>
        </span>
    ) : null;

    const baseClasses = `inline-flex items-center gap-2 ${
        isHero ? "text-hero-fg" : "text-heading"
    }${className ? ` ${className}` : ""}`;

    if (href) {
        return (
            <Link
                href={href}
                onClick={onClick}
                aria-label={resolvedLabel}
                className={`${baseClasses} rounded-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium`}
            >
                {iconElement}
                {wordmarkElement}
            </Link>
        );
    }

    return (
        <div
            className={baseClasses}
            role={showText ? undefined : "img"}
            aria-label={showText ? undefined : resolvedLabel}
        >
            {iconElement}
            {wordmarkElement}
        </div>
    );
}
