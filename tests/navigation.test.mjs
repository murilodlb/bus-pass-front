import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
const { SIDEBAR_NAV_ITEMS, isNavItemActive } = await jiti.import("../lib/navigation.ts");

test("SIDEBAR_NAV_ITEMS defines the 6 canonical application routes", () => {
    assert.equal(SIDEBAR_NAV_ITEMS.length, 6);
    assert.deepEqual(
        SIDEBAR_NAV_ITEMS.map((i) => i.to),
        ["/home", "/trips", "/documents", "/user", "/", "/admin"]
    );
});

test("isNavItemActive matches exact root, nested segments, and rejects prefix collisions", () => {
    assert.equal(isNavItemActive("/", "/"), true);
    assert.equal(isNavItemActive("/documents", "/"), false);

    assert.equal(isNavItemActive("/documents", "/documents"), true);
    assert.equal(isNavItemActive("/documents/new", "/documents"), true);
    assert.equal(isNavItemActive("/documents/12/edit", "/documents"), true);
    assert.equal(isNavItemActive("/documents-archive", "/documents"), false);

    assert.equal(isNavItemActive("/trips", "/trips"), true);
    assert.equal(isNavItemActive("/trips/5", "/trips"), true);
    assert.equal(isNavItemActive("/admin/trips", "/trips"), false);
    assert.equal(isNavItemActive("/admin/trips", "/admin"), true);

    assert.equal(isNavItemActive(null, "/home"), false);
    assert.equal(isNavItemActive(undefined, "/home"), false);
    assert.equal(isNavItemActive("", "/home"), false);
});

test("globals.css compiles --color-nav-card and --color-nav-card-hover for light and .dark", async () => {
    const css = fs.readFileSync("app/globals.css", "utf8");
    const result = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
    const out = result.css.toLowerCase();

    assert.match(out, /--color-nav-card:\s*#e2e8f0/);
    assert.match(out, /--color-nav-card-hover:\s*#cbd5e1/);
    assert.match(out, /\.dark\s*\{[^}]*--color-nav-card:\s*#334155/);
    assert.match(out, /\.dark\s*\{[^}]*--color-nav-card-hover:\s*#475569/);
});
