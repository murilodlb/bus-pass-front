export interface NavItem {
    name: string;
    to: string;
}

export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
    { name: "Início", to: "/home" },
    { name: "Viagens", to: "/trips" },
    { name: "Documentos", to: "/documents" },
    { name: "Perfil", to: "/user" },
    { name: "Sobre a página", to: "/" },
    { name: "Administração", to: "/admin" },
];

export function isNavItemActive(pathname: string | null | undefined, itemTo: string): boolean {
    if (!pathname) {
        return false;
    }

    if (itemTo === "/") {
        return pathname === "/";
    }

    return pathname === itemTo || pathname.startsWith(`${itemTo}/`);
}
