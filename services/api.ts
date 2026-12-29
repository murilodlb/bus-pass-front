import axios from "axios";

export const API_BASE_URL: string = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

function hasDeleteMethod(headers: unknown): headers is { delete: (name: string) => unknown } {
    return (
        typeof headers === "object" &&
        headers !== null &&
        typeof (headers as { delete?: unknown }).delete === "function"
    );
}

function isHeaderRecord(headers: unknown): headers is Record<string, unknown> {
    return typeof headers === "object" && headers !== null;
}

/**
 * Removes explicit Content-Type headers when sending FormData so the browser
 * sets multipart/form-data with the required boundary automatically.
 */
export function stripFormDataContentType<T extends { data?: unknown; headers?: unknown }>(
    config: T
): T {
    if (typeof FormData !== "undefined" && config.data instanceof FormData && config.headers) {
        if (hasDeleteMethod(config.headers)) {
            config.headers.delete("Content-Type");
            config.headers.delete("content-type");
        } else if (isHeaderRecord(config.headers)) {
            delete config.headers["Content-Type"];
            delete config.headers["content-type"];
        }
    }

    return config;
}

const api = axios.create({
    baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => stripFormDataContentType(config));

export default api;
