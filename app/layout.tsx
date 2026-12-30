import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
    display: "swap",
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
        <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
        <head>
            <script
                dangerouslySetInnerHTML={{
                    __html: `try{if(localStorage.getItem('bus-pass-theme')==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}`,
                }}
            />
        </head>
        <body
            className="font-sans min-h-screen bg-neutral-primary text-heading"
        >
            <ThemeProvider>
                <AppShell>{children}</AppShell>
            </ThemeProvider>
        </body>
        </html>
    );
}
