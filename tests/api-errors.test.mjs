import test from "node:test";
import assert from "node:assert/strict";
import { createTestJiti } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const { parseApiError, getHttpErrorStatus } = await jiti.import("../lib/api-errors.ts");

test("parseApiError extracts message and valid string fields from Axios 400 response", () => {
    const axiosError = {
        isAxiosError: true,
        response: {
            status: 400,
            data: {
                error: "Dados inválidos",
                fields: {
                    instituteName: "Obrigatório",
                    shift: "Turno inválido",
                    ignored: 123,
                    blank: "   ",
                },
            },
        },
    };

    const parsed = parseApiError(axiosError, "Erro padrão");

    assert.deepEqual(parsed, {
        message: "Dados inválidos",
        fields: {
            instituteName: "Obrigatório",
            shift: "Turno inválido",
        },
        status: 400,
        isNetworkError: false,
    });
    assert.equal(getHttpErrorStatus(axiosError), 400);
});

test("parseApiError extracts message and status from Axios 404 response", () => {
    const axiosError = {
        isAxiosError: true,
        response: {
            status: 404,
            data: {
                error: "Perfil estudantil não encontrado",
            },
        },
    };

    const parsed = parseApiError(axiosError, "Erro padrão");

    assert.deepEqual(parsed, {
        message: "Perfil estudantil não encontrado",
        fields: {},
        status: 404,
        isNetworkError: false,
    });
    assert.equal(getHttpErrorStatus(axiosError), 404);
});

test("parseApiError falls back to fallbackMessage on Axios 500 with empty or non-object body", () => {
    const emptyBodyError = {
        isAxiosError: true,
        response: {
            status: 500,
            data: undefined,
        },
    };

    const stringBodyError = {
        isAxiosError: true,
        response: {
            status: 500,
            data: "Internal Server Error",
        },
    };

    assert.deepEqual(parseApiError(emptyBodyError, "Falha ao processar solicitação."), {
        message: "Falha ao processar solicitação.",
        fields: {},
        status: 500,
        isNetworkError: false,
    });

    assert.deepEqual(parseApiError(stringBodyError, "Falha ao processar solicitação."), {
        message: "Falha ao processar solicitação.",
        fields: {},
        status: 500,
        isNetworkError: false,
    });
});

test("parseApiError identifies network error when Axios error has no response", () => {
    const networkError = {
        isAxiosError: true,
    };

    const parsed = parseApiError(networkError, "Erro padrão");

    assert.deepEqual(parsed, {
        message: "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
        fields: {},
        isNetworkError: true,
    });
    assert.equal(parsed.status, undefined);
    assert.equal(getHttpErrorStatus(networkError), undefined);
});

test("parseApiError and getHttpErrorStatus handle non-Axios Error and unknown values", () => {
    const genericError = new Error("Something broke");
    const unknownValue = "unexpected";

    const parsedGeneric = parseApiError(genericError, "Não foi possível concluir.");
    assert.deepEqual(parsedGeneric, {
        message: "Não foi possível concluir.",
        fields: {},
        isNetworkError: false,
    });
    assert.equal(parsedGeneric.status, undefined);
    assert.equal(getHttpErrorStatus(genericError), undefined);

    const parsedUnknown = parseApiError(unknownValue, "Não foi possível concluir.");
    assert.deepEqual(parsedUnknown, {
        message: "Não foi possível concluir.",
        fields: {},
        isNetworkError: false,
    });
    assert.equal(parsedUnknown.status, undefined);
    assert.equal(getHttpErrorStatus(unknownValue), undefined);
    assert.equal(getHttpErrorStatus(null), undefined);
});

test("parseApiError returns 5 MB payload message on Axios 413 with empty body and preserves server message when provided", () => {
    const emptyBody413 = {
        isAxiosError: true,
        response: {
            status: 413,
            data: undefined,
        },
    };

    assert.deepEqual(parseApiError(emptyBody413, "Erro padrão"), {
        message: "O arquivo excede o tamanho máximo permitido (5 MB).",
        fields: {},
        status: 413,
        isNetworkError: false,
    });

    const customBody413 = {
        isAxiosError: true,
        response: {
            status: 413,
            data: {
                error: "Limite de envio excedido no servidor.",
            },
        },
    };

    assert.deepEqual(parseApiError(customBody413, "Erro padrão"), {
        message: "Limite de envio excedido no servidor.",
        fields: {},
        status: 413,
        isNetworkError: false,
    });
});
