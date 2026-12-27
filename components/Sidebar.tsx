'use client';

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";
import { isNavItemActive, SIDEBAR_NAV_ITEMS } from "@/lib/navigation";

const Sidebar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const sidebarRef = useRef<HTMLDivElement>(null);
    const pathname = usePathname();

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (isOpen && sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);

    return (
        <div
            ref={sidebarRef}
            className={`${isOpen ? "w-72 p-4" : "w-14 px-2 py-4"} fixed top-0 left-0 h-full z-50 bg-neutral-primary-soft text-heading border-r border-default shadow-sm transition-all duration-200 flex flex-col overflow-y-auto overflow-x-hidden`}
        >
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Alternar menu lateral"
                aria-expanded={isOpen}
                className="w-full max-w-11 min-h-11 rounded-base border border-default-medium bg-nav-card hover:bg-nav-card-hover text-heading shadow-xs transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
                <svg viewBox="0 0 24 24" fill="currentColor" className="size-6" aria-hidden="true">
                    <path
                        fillRule="evenodd"
                        d="M3 6.75A.75.75 0 0 1 3.75 6h16.5a.75.75 0 0 1 0 1.5H3.75A.75.75 0 0 1 3 6.75ZM3 12a.75.75 0 0 1 .75-.75h16.5a.75.75 0 0 1 0 1.5H3.75A.75.75 0 0 1 3 12Zm0 5.25a.75.75 0 0 1 .75-.75h16.5a.75.75 0 0 1 0 1.5H3.75a.75.75 0 0 1-.75-.75Z"
                        clipRule="evenodd"
                    />
                </svg>
            </button>

            <div className={`my-4 flex items-center shrink-0 ${isOpen ? "justify-start" : "w-full max-w-11 justify-center"}`}>
                <BrandLogo
                    href="/home"
                    surface="theme"
                    size="md"
                    showText={isOpen}
                    onClick={() => setIsOpen(false)}
                />
            </div>

            <nav aria-label="Navegação principal" className={isOpen ? "mt-2 block" : "hidden"}>
                <ul className="flex flex-col gap-2.5">
                    {SIDEBAR_NAV_ITEMS.map((item) => {
                        const active = isNavItemActive(pathname, item.to);
                        return (
                            <li key={item.to}>
                                <Link
                                    href={item.to}
                                    onClick={() => setIsOpen(false)}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex items-center w-full min-h-12 px-4 py-3 rounded-base border text-lg leading-6 shadow-xs transition-colors ${
                                        active
                                            ? "bg-brand hover:bg-brand-strong text-brand-text border-brand-strong font-bold"
                                            : "bg-nav-card hover:bg-nav-card-hover text-heading border-default-medium font-medium"
                                    }`}
                                >
                                    {item.name}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="mt-auto pt-4 border-t border-default">
                <ThemeToggle compact={!isOpen} />
            </div>
        </div>
    );
};

export default Sidebar;
