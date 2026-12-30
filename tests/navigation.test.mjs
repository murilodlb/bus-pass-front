import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
const { SIDEBAR_NAV_ITEMS, isNavItemActive, isPublicRoute } = await jiti.import("../lib/navigation.ts");

test("SIDEBAR_NAV_ITEMS defines the 6 canonical application routes", () => {
    assert.equal(SIDEBAR_NAV_ITEMS.length, 6);
    assert.deepEqual(
        SIDEBAR_NAV_ITEMS.map((i) => i.to),
        ["/home", "/trips", "/documents", "/user", "/about", "/admin"]
    );
    const aboutItem = SIDEBAR_NAV_ITEMS.find((i) => i.to === "/about");
    assert.equal(aboutItem?.name, "Sobre");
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

    assert.equal(isNavItemActive("/about", "/about"), true);
    assert.equal(isNavItemActive("/about/team", "/about"), true);
    assert.equal(isNavItemActive("/about-us", "/about"), false);

    assert.equal(isNavItemActive(null, "/home"), false);
    assert.equal(isNavItemActive(undefined, "/home"), false);
    assert.equal(isNavItemActive("", "/home"), false);
});

test("isPublicRoute matches /, /login, /user/sign-up, and /verify/* routes without prefix collisions", () => {
    for (const p of ["/", "/login", "/user/sign-up", "/verify/qr-demo-1"]) {
        assert.equal(isPublicRoute(p), true, p);
    }
    for (const p of [
        "/user",
        "/user/sign-up/extra",
        "/login/x",
        "/verify",
        "/verify-extra",
        "/about",
        "/home",
        "/documents",
        "/documents/new",
        "/trips",
        "/admin",
        "",
        null,
        undefined,
    ]) {
        assert.equal(isPublicRoute(p), false, String(p));
    }
});

test("globals.css compiles --color-nav-card and --color-nav-card-hover for light and .dark", async () => {
    const css = fs.readFileSync("app/globals.css", "utf8");
    const result = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
    const out = result.css.toLowerCase();

    assert.match(out, /--color-nav-card:\s*#f1f5f9/);
    assert.match(out, /--color-nav-card-hover:\s*#e2e8f0/);
    assert.match(out, /\.dark\s*\{[^}]*--color-nav-card:\s*#1e293b/);
    assert.match(out, /\.dark\s*\{[^}]*--color-nav-card-hover:\s*#2d3b50/);
});

test("Sidebar toggle button stays capped at max-w-11 while closing", () => {
    const source = fs.readFileSync("components/Sidebar.tsx", "utf8");

    assert.doesNotMatch(source, /isOpen\s*\?\s*"w-11"\s*:\s*"w-full"/);
    assert.match(source, /className="w-full max-w-11 min-h-11/);
    assert.match(source, /isOpen\s*\?\s*"justify-start"\s*:\s*"w-full max-w-11 justify-center"/);
});
