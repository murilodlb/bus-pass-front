import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import {
    PathnameContext,
    PathParamsContext,
    ReadonlyURLSearchParams,
    SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { createJiti } from "jiti";

export function createTestJiti(metaUrl) {
    globalThis.React = React;
    return createJiti(metaUrl, { alias: { "@": process.cwd() }, jsx: true });
}

export function createMockRouter(overrides = {}) {
    const calls = [];
    const record = (method) => (...args) => {
        calls.push({ method, args });
    };

    return {
        back: record("back"),
        forward: record("forward"),
        refresh: record("refresh"),
        push: record("push"),
        replace: record("replace"),
        prefetch: record("prefetch"),
        ...overrides,
        calls,
    };
}

export function renderWithNavigation(
    element,
    { router, pathname = "/", params = {}, searchParams = "" } = {}
) {
    const activeRouter = router ?? createMockRouter();
    const readonlySearchParams =
        searchParams instanceof ReadonlyURLSearchParams
            ? searchParams
            : new ReadonlyURLSearchParams(new URLSearchParams(searchParams));

    return renderToStaticMarkup(
        React.createElement(
            AppRouterContext.Provider,
            { value: activeRouter },
            React.createElement(
                PathnameContext.Provider,
                { value: pathname },
                React.createElement(
                    PathParamsContext.Provider,
                    { value: params },
                    React.createElement(
                        SearchParamsContext.Provider,
                        { value: readonlySearchParams },
                        element
                    )
                )
            )
        )
    );
}

export function createMemoryStorage() {
    const map = new Map();
    return {
        getItem(key) {
            return map.has(key) ? map.get(key) : null;
        },
        setItem(key, value) {
            map.set(key, String(value));
        },
        removeItem(key) {
            map.delete(key);
        },
        dump() {
            return Array.from(map.values()).join("\n");
        },
    };
}

export function createThrowingStorage() {
    return {
        getItem() {
            throw new Error("storage blocked");
        },
        setItem() {
            throw new Error("storage blocked");
        },
        removeItem() {
            throw new Error("storage blocked");
        },
    };
}
