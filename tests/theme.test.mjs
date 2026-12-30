import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
const {
    THEME_STORAGE_KEY,
    parseStoredTheme,
    nextTheme,
    readStoredTheme,
    createThemeStore,
} = await jiti.import("../lib/theme.ts");

test("parseStoredTheme defaults to light for null, empty, or unknown values", () => {
    assert.equal(THEME_STORAGE_KEY, "bus-pass-theme");
    assert.equal(parseStoredTheme(null), "light");
    assert.equal(parseStoredTheme(undefined), "light");
    assert.equal(parseStoredTheme(""), "light");
    assert.equal(parseStoredTheme("system"), "light");
    assert.equal(parseStoredTheme("light"), "light");
    assert.equal(parseStoredTheme("dark"), "dark");
});

test("nextTheme toggles between light and dark", () => {
    assert.equal(nextTheme("light"), "dark");
    assert.equal(nextTheme("dark"), "light");
});

test("readStoredTheme returns light when storage is unavailable or throws", () => {
    assert.equal(readStoredTheme(null), "light");
    assert.equal(
        readStoredTheme({
            getItem() {
                throw new Error("SecurityError");
            },
        }),
        "light"
    );
    assert.equal(
        readStoredTheme({
            getItem(key) {
                return key === "bus-pass-theme" ? "dark" : null;
            },
        }),
        "dark"
    );
});

test("createThemeStore keeps in-memory toggle state when storage throws", () => {
    const brokenStorage = {
        getItem() {
            throw new Error("SecurityError");
        },
        setItem() {
            throw new Error("QuotaExceededError");
        },
    };
    const store = createThemeStore(() => brokenStorage);
    assert.equal(store.getSnapshot(), "light");
    store.toggleTheme();
    assert.equal(store.getSnapshot(), "dark");
    store.toggleTheme();
    assert.equal(store.getSnapshot(), "light");
});

test("createThemeStore keeps in-memory toggle state when only setItem throws", () => {
    const readOnlyStorage = {
        getItem() {
            return "light";
        },
        setItem() {
            throw new Error("SecurityError");
        },
    };
    const store = createThemeStore(() => readOnlyStorage);
    assert.equal(store.getSnapshot(), "light");
    store.setTheme("dark");
    assert.equal(store.getSnapshot(), "dark");
});

test("globals.css compiles light default tokens and .dark palette overrides", async () => {
    const css = fs.readFileSync("app/globals.css", "utf8");
    const result = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
    const out = result.css.toLowerCase();

    assert.match(out, /--color-neutral-primary:\s*#f8fafc/);
    assert.match(out, /--color-neutral-primary-soft:\s*#ffffff/);
    assert.match(out, /--color-default:\s*#e2e8f0/);
    assert.match(out, /--color-default-medium:\s*#cbd5e1/);
    assert.match(out, /--color-neutral-tertiary:\s*#cbd5e1/);
    assert.match(out, /--color-danger:\s*#dc2626/);
    assert.match(out, /--color-danger-medium:\s*#fca5a5/);

    assert.match(out, /\.dark\s*\{[^}]*--color-neutral-primary:\s*#0b1220/);
    assert.match(out, /\.dark\s*\{[^}]*--color-neutral-primary-soft:\s*#162033/);
    assert.match(out, /\.dark\s*\{[^}]*--color-heading:\s*#f1f5f9/);
    assert.match(out, /\.dark\s*\{[^}]*--color-body:\s*#94a3b8/);
    assert.match(out, /body\s*\{[^}]*font-family:\s*var\(--font-sans\)/);
    assert.ok(out.includes("var(--font-inter)"));
    assert.match(out, /--radius-base:\s*12px/);
    assert.match(out, /\.rounded-base\s*\{[^}]*border-radius:\s*var\(--radius-base\)/);
});

test("app/layout.tsx and app/globals.css configure Inter via next/font/google and Tailwind v4 @theme inline", () => {
    const layoutSource = fs.readFileSync("app/layout.tsx", "utf8");
    const cssSource = fs.readFileSync("app/globals.css", "utf8");

    assert.match(layoutSource, /import\s*\{\s*Inter\s*\}\s*from\s*"next\/font\/google"/);
    assert.match(layoutSource, /variable:\s*"--font-inter"/);
    assert.match(layoutSource, /<html[^>]*className=\{inter\.variable\}/);
    assert.match(layoutSource, /<body[^>]*className="[^"]*font-sans/);
    assert.doesNotMatch(layoutSource, /Geist/);

    assert.match(
        cssSource,
        /@theme inline\s*\{\s*--font-sans:\s*var\(--font-inter\),\s*ui-sans-serif,\s*system-ui,\s*-apple-system,\s*sans-serif;\s*\}/
    );
    assert.doesNotMatch(cssSource, /Arial/);
});
