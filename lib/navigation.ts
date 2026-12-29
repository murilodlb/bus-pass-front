export interface NavItem {
    name: string;
    to: string;
}

export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
    { name: "Início", to: "/home" },
    { name: "Viagens", to: "/trips" },
    { name: "Documentos", to: "/documents" },
    { name: "Perfil", to: "/user" },
    { name: "Sobre", to: "/about" },
    { name: "Administração", to: "/admin" },
];

export const PUBLIC_ROUTES: readonly string[] = ["/", "/login", "/user/sign-up"];

export function isPublicRoute(pathname: string | null | undefined): boolean {
    if (!pathname) {
        return false;
    }

    return PUBLIC_ROUTES.includes(pathname) || pathname.startsWith("/verify/");
}

export function isNavItemActive(pathname: string | null | undefined, itemTo: string): boolean {
    if (!pathname) {
        return false;
    }

    if (itemTo === "/") {
        return pathname === "/";
    }

    return pathname === itemTo || pathname.startsWith(`${itemTo}/`);
}
