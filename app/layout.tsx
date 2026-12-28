import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "Bus Pass",
    description: "Sistema de gerenciamento de passagens de ônibus",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="pt-BR" suppressHydrationWarning>
        <head>
            <script
                dangerouslySetInnerHTML={{
                    __html: `try{if(localStorage.getItem('bus-pass-theme')==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}`,
                }}
            />
        </head>
        <body
            className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-neutral-primary text-heading`}
        >
            <ThemeProvider>
                <AppShell>{children}</AppShell>
            </ThemeProvider>
        </body>
        </html>
    );
}
