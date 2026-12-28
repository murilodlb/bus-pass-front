import { HighlightItem, LandingNavLink } from "@/types/landing";

export const LANDING_HIGHLIGHTS: readonly HighlightItem[] = [
    {
        id: "digital",
        title: "100% Digital",
        description: "Envie seus documentos pelo celular, sem filas presenciais.",
        icon: "digital",
    },
    {
        id: "qrcode",
        title: "Carteirinha com QR Code",
        description: "Validação rápida pelo motorista no embarque.",
        icon: "qrcode",
    },
    {
        id: "routes",
        title: "Rotas e Horários",
        description: "Consulte viagens de ida e volta em um só lugar.",
        icon: "routes",
    },
];

export const LANDING_NAV_LINKS: readonly LandingNavLink[] = [
    { label: "Sobre", href: "/about" },
];
