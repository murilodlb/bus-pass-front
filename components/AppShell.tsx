'use client';

import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import BackButton from "@/components/BackButton";
import { isPublicRoute } from "@/lib/navigation";

export interface ShellFrameProps {
    isPublic: boolean;
    children: React.ReactNode;
}

export function ShellFrame({ isPublic, children }: ShellFrameProps): React.JSX.Element {
    if (isPublic) {
        return <>{children}</>;
    }

    return (
        <div className="flex min-h-screen ml-14">
            <Sidebar />
            <main className="flex-1 p-4">
                <BackButton />
                {children}
            </main>
        </div>
    );
}

export default function AppShell({ children }: { children: React.ReactNode }): React.JSX.Element {
    const pathname = usePathname();
    return <ShellFrame isPublic={isPublicRoute(pathname)}>{children}</ShellFrame>;
}
