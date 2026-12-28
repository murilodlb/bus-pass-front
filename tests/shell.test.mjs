import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { createJiti } from "jiti";

const mockRouter = {
    back() {},
    forward() {},
    refresh() {},
    push() {},
    replace() {},
    prefetch() {},
};

globalThis.React = React;

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const { ShellFrame } = await jiti.import("../components/AppShell.tsx");
const SidebarModule = await jiti.import("../components/Sidebar.tsx");
const Sidebar = SidebarModule.default ?? SidebarModule;
const BackButtonModule = await jiti.import("../components/BackButton.tsx");
const BackButton = BackButtonModule.default ?? BackButtonModule;
const LoginModule = await jiti.import("../app/login/page.tsx");
const LoginPage = LoginModule.default ?? LoginModule;
const SignUpModule = await jiti.import("../app/user/sign-up/page.tsx");
const SignUpPage = SignUpModule.default ?? SignUpModule;

function collectTypes(node, out = []) {
    if (node == null || typeof node === "boolean" || typeof node === "string" || typeof node === "number") {
        return out;
    }
    if (Array.isArray(node)) {
        for (const item of node) {
            collectTypes(item, out);
        }
        return out;
    }
    if (React.isValidElement(node)) {
        out.push(node.type);
        collectTypes(node.props?.children, out);
    }
    return out;
}

function findElement(node, predicate) {
    if (node == null || typeof node === "boolean" || typeof node === "string" || typeof node === "number") {
        return null;
    }
    if (Array.isArray(node)) {
        for (const item of node) {
            const found = findElement(item, predicate);
            if (found) return found;
        }
        return null;
    }
    if (React.isValidElement(node)) {
        if (predicate(node)) return node;
        return findElement(node.props?.children, predicate);
    }
    return null;
}

test("ShellFrame omits Sidebar and BackButton on public routes", () => {
    const marker = React.createElement("span", { "data-marker": "public" }, "hi");
    const tree = ShellFrame({ isPublic: true, children: marker });
    const types = collectTypes(tree);

    assert.ok(types.includes("span"));
    assert.ok(!types.includes(Sidebar));
    assert.ok(!types.includes(BackButton));
});

test("ShellFrame renders Sidebar, BackButton, ml-14 root, and main.flex-1.p-4 on app routes", () => {
    const marker = React.createElement("span", { "data-marker": "app" }, "hi");
    const tree = ShellFrame({ isPublic: false, children: marker });
    const types = collectTypes(tree);

    assert.ok(types.includes(Sidebar));
    assert.ok(types.includes(BackButton));
    assert.ok(types.includes("span"));
    assert.match(tree.props.className, /\bml-14\b/);

    const mainEl = findElement(tree, (el) => el.type === "main");
    assert.ok(mainEl, "Expected a <main> element in app shell");
    assert.match(mainEl.props.className, /\bflex-1\b/);
    assert.match(mainEl.props.className, /\bp-4\b/);
});

test("login and sign-up stubs wrap content in <main className='min-h-screen ...'>", () => {
    const loginHtml = renderToStaticMarkup(
        React.createElement(AppRouterContext.Provider, { value: mockRouter }, React.createElement(LoginPage))
    );
    const signUpHtml = renderToStaticMarkup(
        React.createElement(AppRouterContext.Provider, { value: mockRouter }, React.createElement(SignUpPage))
    );

    assert.match(loginHtml, /<main[^>]*min-h-screen/);
    assert.match(signUpHtml, /<main[^>]*min-h-screen/);
});

test("landing image exists only at public/images/landing.jpeg", () => {
    assert.equal(fs.existsSync("public/images/landing.jpeg"), true);
    assert.equal(fs.existsSync("landing.jpeg"), false);
    assert.equal(fs.existsSync("app/landing.jpeg"), false);
});
