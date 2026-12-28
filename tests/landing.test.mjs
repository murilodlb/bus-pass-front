import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createJiti } from "jiti";

globalThis.React = React;

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const { LANDING_HIGHLIGHTS, LANDING_NAV_LINKS } = await jiti.import("../lib/landing.ts");
const LandingPageModule = await jiti.import("../app/page.tsx");
const LandingPage = LandingPageModule.default ?? LandingPageModule;

function unwrapModuleDefaultTypes(node) {
    if (node == null || typeof node !== "object") {
        return node;
    }
    if (Array.isArray(node)) {
        return node.map(unwrapModuleDefaultTypes);
    }
    if (React.isValidElement(node)) {
        let type = node.type;
        while (type && typeof type === "object" && !type.$$typeof && type.default) {
            type = type.default;
        }
        const children = node.props?.children;
        if (children === undefined) {
            return React.cloneElement({ ...node, type }, node.props);
        }
        const unwrapped = unwrapModuleDefaultTypes(children);
        return Array.isArray(unwrapped)
            ? React.cloneElement({ ...node, type }, node.props, ...unwrapped)
            : React.cloneElement({ ...node, type }, node.props, unwrapped);
    }
    return node;
}

function renderLandingHtml() {
    return renderToStaticMarkup(unwrapModuleDefaultTypes(LandingPage()));
}

test("LANDING_HIGHLIGHTS and LANDING_NAV_LINKS define exact landing content", () => {
    assert.deepEqual(
        LANDING_HIGHLIGHTS.map((h) => ({ title: h.title, description: h.description })),
        [
            {
                title: "100% Digital",
                description: "Envie seus documentos pelo celular, sem filas presenciais.",
            },
            {
                title: "Carteirinha com QR Code",
                description: "Validação rápida pelo motorista no embarque.",
            },
            {
                title: "Rotas e Horários",
                description: "Consulte viagens de ida e volta em um só lugar.",
            },
        ]
    );
    assert.deepEqual(LANDING_NAV_LINKS, [{ label: "Sobre", href: "/about" }]);
});

test("LandingPage renders header links, single h1, hero CTAs, and 3 highlights", () => {
    const html = renderLandingHtml();

    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1);
    assert.ok((html.match(/<h2[\s>]/g) ?? []).length >= 3);

    const aboutLinks = html.match(/href="\/about"/g) ?? [];
    assert.ok(aboutLinks.length >= 2, `Expected >=2 links to /about, got ${aboutLinks.length}`);
    assert.match(html, /href="\/login"/);
    assert.match(html, /href="\/user\/sign-up"/);
    assert.match(html, /href="\/"/);

    for (const copy of [
        "Começar agora",
        "Como funciona",
        "Entrar",
        "Transporte Escolar Digital",
        "Seu passe escolar na palma da mão.",
    ]) {
        assert.ok(html.includes(copy), `Missing landing copy: ${copy}`);
    }
});

test("LandingPage renders next/image fill hero background with priority and decorative alt", () => {
    const html = renderLandingHtml();

    assert.match(html, /rel="preload"[^>]*as="image"/);
    assert.match(html, /data-nimg="fill"/);
    assert.match(html, /sizes="100vw"/);
    assert.match(html, /landing\.jpeg/);
    assert.match(html, /object-cover/);
    assert.match(html, /object-\[55%_center\]/);
    assert.match(html, /lg:object-center/);
    assert.match(html, /<img[^>]*alt=""/);
});

test("LandingPage uses theme-independent hero tokens and avoids flipping tokens", () => {
    const html = renderLandingHtml();

    assert.doesNotMatch(html, /neutral-(primary|secondary)/);
    assert.doesNotMatch(html, /text-heading/);
    assert.doesNotMatch(html, /text-body/);
    assert.doesNotMatch(html, /nav-card/);

    assert.match(html, /aria-label="BusPass, página inicial"/);
    assert.match(html, /M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10/);
    assert.match(html, /<main[^>]*bg-hero-scrim/);
    assert.match(html, /from-hero-scrim/);
    assert.match(html, /text-hero-fg/);
    assert.match(html, /bg-brand/);
    assert.match(html, /text-brand-text/);
});

test("LandingPage uses broad school transport terminology and does not duplicate /about", () => {
    const html = renderLandingHtml();

    assert.doesNotMatch(html, /universit/i);
    assert.match(html, /transporte escolar/i);
    assert.match(html, /passe escolar/i);
    assert.match(html, /carteirinha estudantil/i);

    assert.ok(!html.includes("Perguntas Frequentes"));
    assert.ok(!html.includes("Passo 1"));
    assert.ok(!html.includes("Modalidades da Plataforma"));
});

test("globals.css compiles static hero tokens outside .dark and gradient utilities", async () => {
    const css = fs.readFileSync("app/globals.css", "utf8");
    const result = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
    const out = result.css.toLowerCase();

    assert.match(out, /--color-hero-scrim:\s*#0f172a/);
    assert.match(out, /--color-hero-fg:\s*#ffffff/);
    assert.match(out, /--color-hero-fg-muted:\s*#e2e8f0/);

    const darkMatch = out.match(/\.dark\s*\{([^}]*)\}/);
    assert.ok(darkMatch, "Expected .dark block in compiled CSS");
    assert.doesNotMatch(darkMatch[1], /hero/);

    assert.match(out, /bg-linear-to-r/);
    assert.match(out, /from-hero-scrim/);
});
