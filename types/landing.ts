export type HighlightIcon = "digital" | "qrcode" | "routes";

export interface HighlightItem {
    id: string;
    title: string;
    description: string;
    icon: HighlightIcon;
}

export interface LandingNavLink {
    label: string;
    href: string;
}
