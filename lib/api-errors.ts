import axios from "axios";

const NETWORK_ERROR_MESSAGE =
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";

const PAYLOAD_TOO_LARGE_MESSAGE =
    "O arquivo excede o tamanho máximo permitido (5 MB).";

export interface ParsedApiError {
    message: string;
    fields: Record<string, string>;
    status?: number;
    isNetworkError: boolean;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractFieldErrors(value: unknown): Record<string, string> {
    if (!isPlainRecord(value)) {
        return {};
    }

    const fields: Record<string, string> = {};
    for (const [key, fieldValue] of Object.entries(value)) {
        if (typeof fieldValue === "string" && fieldValue.trim().length > 0) {
            fields[key] = fieldValue;
        }
    }
    return fields;
}

/**
 * Extracts the HTTP status code from an unknown error when it is an Axios error with a response.
 */
export function getHttpErrorStatus(error: unknown): number | undefined {
    if (!axios.isAxiosError(error)) {
        return undefined;
    }

    const status = error.response?.status;
    return typeof status === "number" ? status : undefined;
}

/**
 * Normalizes Axios and unexpected errors into a consistent UI-friendly shape.
 */
export function parseApiError(error: unknown, fallbackMessage: string): ParsedApiError {
    if (!axios.isAxiosError(error)) {
        return {
            message: fallbackMessage,
            fields: {},
            isNetworkError: false,
        };
    }

    if (!error.response) {
        return {
            message: NETWORK_ERROR_MESSAGE,
            fields: {},
            isNetworkError: true,
        };
    }

    const status = typeof error.response.status === "number" ? error.response.status : undefined;
    const data: unknown = error.response.data;

    let message = status === 413 ? PAYLOAD_TOO_LARGE_MESSAGE : fallbackMessage;
    let fields: Record<string, string> = {};

    if (isPlainRecord(data)) {
        if (typeof data.error === "string" && data.error.trim().length > 0) {
            message = data.error;
        }
        fields = extractFieldErrors(data.fields);
    }

    return {
        message,
        fields,
        ...(status !== undefined ? { status } : {}),
        isNetworkError: false,
    };
}
