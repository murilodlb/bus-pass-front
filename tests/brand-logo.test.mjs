import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createJiti } from "jiti";

globalThis.React = React;

const EXPECTED_BUS_PATH =
    "M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10M4 16h16M4 16v2a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1v-2m12.5 0v2a1 1 0 0 1-1 1H17.5a1 1 0 0 1-1-1v-2M4 11h16M8 14h.01M16 14h.01";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const BrandLogoModule = await jiti.import("../components/BrandLogo.tsx");
const BrandLogo = BrandLogoModule.default ?? BrandLogoModule;
const { BUS_ICON_PATH, BusIcon } = BrandLogoModule;

test("BUS_ICON_PATH and BusIcon render canonical bus vector geometry with aria-hidden", () => {
    assert.equal(BUS_ICON_PATH, EXPECTED_BUS_PATH);
    const svg = renderToStaticMarkup(React.createElement(BusIcon, { className: "size-6" }));
    assert.match(svg, /viewBox="0 0 24 24"/);
    assert.match(svg, /stroke-width="1\.8"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.ok(svg.includes(`d="${EXPECTED_BUS_PATH}"`));
});

test("BrandLogo surface='hero' size='lg' renders Link with hero-only tokens and accessible label", () => {
    const html = renderToStaticMarkup(
        React.createElement(BrandLogo, { href: "/", surface: "hero", size: "lg" })
    );
    assert.match(html, /^<a\b/);
    assert.match(html, /href="\/"/);
    assert.match(html, /aria-label="BusPass, página inicial"/);
    assert.match(html, /text-hero-fg/);
    assert.match(html, /text-brand/);
    assert.match(html, /text-2xl/);
    assert.match(html, /size-7/);
    assert.doesNotMatch(html, /text-heading|bg-brand-text|text-brand-accent|neutral-|dark:/);
});

test("BrandLogo surface='theme' renders dark-slate icon badge, brand-accent Pass, and supports showText=false", () => {
    const expanded = renderToStaticMarkup(
        React.createElement(BrandLogo, { href: "/home", surface: "theme", size: "md", showText: true })
    );
    assert.match(expanded, /href="\/home"/);
    assert.match(expanded, /aria-label="BusPass, ir para Início"/);
    assert.match(expanded, /bg-brand-text/);
    assert.match(expanded, /text-brand-accent/);
    assert.match(expanded, /text-heading/);
    assert.match(expanded, /size-9/);
    assert.ok(expanded.includes("Bus"));
    assert.ok(expanded.includes("Pass"));

    const collapsedLink = renderToStaticMarkup(
        React.createElement(BrandLogo, { href: "/home", surface: "theme", size: "md", showText: false })
    );
    assert.match(collapsedLink, /aria-label="BusPass, ir para Início"/);
    assert.ok(!collapsedLink.includes(">Pass<"));

    const staticIconOnly = renderToStaticMarkup(
        React.createElement(BrandLogo, { showText: false, size: "sm" })
    );
    assert.match(staticIconOnly, /^<div\b/);
    assert.match(staticIconOnly, /role="img"/);
    assert.match(staticIconOnly, /aria-label="BusPass"/);
});

test("globals.css compiles --color-brand-accent for Light (#a16207) and .dark (#facc15)", async () => {
    const css = fs.readFileSync("app/globals.css", "utf8");
    const result = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
    const out = result.css.toLowerCase();

    assert.match(out, /--color-brand-accent:\s*#a16207/);
    assert.match(out, /\.dark\s*\{[^}]*--color-brand-accent:\s*#facc15/);
});

import path from "node:path";

function collectSourceFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if ([".git", ".next", "node_modules", "tests"].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectSourceFiles(full, out);
        else if (/\.(ts|tsx|css|mjs|json|md)$/.test(entry.name)) out.push(full);
    }
    return out;
}

test("app/icon.svg uses canonical BUS_ICON_PATH on #0F172A badge with #FACC15 stroke and legacy assets are removed", () => {
    assert.equal(fs.existsSync("app/icon.svg"), true);
    assert.equal(fs.existsSync("app/favicon.ico"), false);
    assert.equal(fs.existsSync("public/bus-pass-logo.png"), false);

    const svg = fs.readFileSync("app/icon.svg", "utf8");
    assert.match(svg, /viewBox="0 0 32 32"/);
    assert.match(svg, /fill="#0F172A"/i);
    assert.match(svg, /stroke="#FACC15"/i);
    assert.ok(svg.includes(`d="${EXPECTED_BUS_PATH}"`));

    for (const file of collectSourceFiles(process.cwd())) {
        const content = fs.readFileSync(file, "utf8");
        assert.doesNotMatch(content, /bus-pass-logo/, `Unexpected bus-pass-logo ref in ${file}`);
        assert.doesNotMatch(content, /favicon\.ico/, `Unexpected favicon.ico ref in ${file}`);
    }
});
