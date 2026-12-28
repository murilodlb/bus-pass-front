import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const {
    HOW_IT_WORKS_STEPS,
    PLATFORM_MODALITIES,
    FAQ_ITEMS,
    toggleFaqId,
} = await jiti.import("../lib/about.ts");

test("HOW_IT_WORKS_STEPS defines the 3 student pass lifecycle stages in pt-BR", () => {
    assert.equal(HOW_IT_WORKS_STEPS.length, 3);
    assert.deepEqual(
        HOW_IT_WORKS_STEPS.map((s) => s.title),
        ["Envio Digital", "Validação pela Prefeitura", "Carteirinha Digital com QR Code"]
    );
    assert.match(HOW_IT_WORKS_STEPS[0].description, /5\s*MB/);
    assert.match(HOW_IT_WORKS_STEPS[1].description, /Em Análise/);
    assert.match(HOW_IT_WORKS_STEPS[2].description, /QR Code/);
});

test("PLATFORM_MODALITIES contrasts Transporte Municipal (Ativo) and Passagens Comerciais (Em breve)", () => {
    assert.equal(PLATFORM_MODALITIES.length, 2);
    assert.deepEqual(
        PLATFORM_MODALITIES.map((m) => ({
            id: m.id,
            title: m.title,
            badgeLabel: m.badgeLabel,
            badgeTone: m.badgeTone,
        })),
        [
            { id: "prefeitura", title: "Transporte Municipal", badgeLabel: "Ativo", badgeTone: "approved" },
            { id: "empresa", title: "Passagens Comerciais", badgeLabel: "Em breve", badgeTone: "pending" },
        ]
    );
    assert.ok(PLATFORM_MODALITIES[0].features.length >= 4);
    assert.ok(PLATFORM_MODALITIES[1].features.length >= 4);
});

test("FAQ_ITEMS covers all 4 required student/boarding questions in pt-BR", () => {
    assert.ok(FAQ_ITEMS.length >= 4);
    const combined = FAQ_ITEMS.map((f) => `${f.question} ${f.answer}`).join(" ");
    assert.match(combined, /PDF/i);
    assert.match(combined, /5\s*MB/i);
    assert.match(combined, /RG ou CPF/);
    assert.match(combined, /Comprovante de residência/);
    assert.match(combined, /Declaração de vínculo/);
    assert.match(combined, /Reenviar/);
    assert.match(combined, /QR Code/);
});

test("toggleFaqId opens closed items, collapses open items, and switches active items", () => {
    assert.equal(toggleFaqId(null, "faq-1"), "faq-1");
    assert.equal(toggleFaqId("faq-1", "faq-1"), null);
    assert.equal(toggleFaqId("faq-1", "faq-2"), "faq-2");
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

globalThis.React = React;
const FaqAccordionModule = await jiti.import("../components/FaqAccordion.tsx");
const FaqAccordion = FaqAccordionModule.default ?? FaqAccordionModule;

test("FaqAccordion returns empty markup when items array is empty", () => {
    assert.equal(renderToStaticMarkup(React.createElement(FaqAccordion, { items: [] })), "");
});

test("FaqAccordion renders semantic h3 > button[type=button] with valid aria-controls and hidden regions", () => {
    const html = renderToStaticMarkup(
        React.createElement(FaqAccordion, {
            items: FAQ_ITEMS,
            defaultOpenId: FAQ_ITEMS[0].id,
        })
    );

    assert.match(html, /<h3[\s>]/);
    assert.match(html, /<button[^>]*type="button"[^>]*aria-expanded="true"/);
    assert.match(html, /<button[^>]*type="button"[^>]*aria-expanded="false"/);

    const controlsMatches = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(controlsMatches.length, FAQ_ITEMS.length);
    for (const panelId of controlsMatches) {
        assert.ok(
            html.includes(`id="${panelId}"`),
            `Expected panel id="${panelId}" to exist in DOM for aria-controls`
        );
    }

    assert.match(html, /role="region"/);
    assert.match(html, /hidden=""/);
    assert.match(html, /rotate-180/);
});

const AboutPageModule = await jiti.import("../app/about/page.tsx");
const AboutPage = AboutPageModule.default ?? AboutPageModule;

test("AboutPage renders Hero CTAs (/documents, /trips), 3 steps, 2 modalities, and 4 FAQs with h1->h2->h3 hierarchy", () => {
    const html = renderToStaticMarkup(React.createElement(AboutPage));

    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1);
    assert.ok((html.match(/<h2[\s>]/g) ?? []).length >= 3);
    assert.ok((html.match(/<h3[\s>]/g) ?? []).length >= 9);

    assert.match(html, /href="\/documents"/);
    assert.match(html, /href="\/trips"/);
    assert.match(html, /Secretaria de Educação/);
    assert.match(html, /Ativo/);
    assert.match(html, /Em breve/);

    for (const step of HOW_IT_WORKS_STEPS) {
        assert.ok(html.includes(step.title), `Missing step title: ${step.title}`);
    }
    for (const faq of FAQ_ITEMS) {
        assert.ok(html.includes(faq.question), `Missing FAQ question: ${faq.question}`);
    }
});

test("AboutPage uses high-contrast text-heading on light tinted badge pills paired with dark: semantic hues", () => {
    const html = renderToStaticMarkup(React.createElement(AboutPage));

    assert.match(html, /Sobre o BusPass/);
    assert.match(html, /bg-brand\/15 text-heading dark:text-brand/);
    assert.match(html, /bg-status-approved\/15 text-heading dark:text-status-approved/);
    assert.match(html, /bg-status-pending\/15 text-heading dark:text-status-pending/);
});
