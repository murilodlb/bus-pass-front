import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { createTestJiti, renderWithNavigation } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    buildCredentialVerificationUrl,
    formatCredentialValidity,
    formatCredentialShift,
    normalizeRequirementStatus,
} = await jiti.import("../lib/credentials.ts");
const {
    getStudentCredentialStatus,
    verifyCredentialToken,
} = await jiti.import("../services/credentials.ts");
const { default: api } = await jiti.import("../services/api.ts");
const VerifyCredentialPageModule = await jiti.import("../app/verify/[token]/page.tsx");
const VerifyCredentialPage = VerifyCredentialPageModule.default ?? VerifyCredentialPageModule;
const { CredentialVerificationView } = VerifyCredentialPageModule;

test("buildCredentialVerificationUrl encodes credential code and normalizes baseUrl", () => {
    const sampleCode = "abc 123";
    assert.equal(
        buildCredentialVerificationUrl(sampleCode, "https://buspass.gov.br/"),
        "https://buspass.gov.br/verify/abc%20123"
    );
    assert.equal(
        buildCredentialVerificationUrl(sampleCode, "https://buspass.gov.br///"),
        "https://buspass.gov.br/verify/abc%20123"
    );
    assert.equal(
        buildCredentialVerificationUrl(sampleCode, ""),
        "/verify/abc%20123"
    );
    assert.equal(
        buildCredentialVerificationUrl(sampleCode),
        "/verify/abc%20123"
    );
});

test("formatCredentialValidity formats valid ISO dates timezone-safely and rejects invalid or impossible dates", () => {
    assert.equal(formatCredentialValidity("2026-12-31"), "31/12/2026");
    assert.equal(formatCredentialValidity("2026-12-31T23:59:59"), "31/12/2026");
    assert.equal(formatCredentialValidity("2026-02-31"), "A confirmar");
    assert.equal(formatCredentialValidity("2026-02-29"), "A confirmar");
    assert.equal(formatCredentialValidity(null), "A confirmar");
    assert.equal(formatCredentialValidity(undefined), "A confirmar");
    assert.equal(formatCredentialValidity(""), "A confirmar");
    assert.equal(formatCredentialValidity("not-a-date"), "A confirmar");
});

test("formatCredentialShift maps standard and legacy shifts to pt-BR labels", () => {
    assert.equal(formatCredentialShift("MATUTINO"), "Manhã");
    assert.equal(formatCredentialShift("VESPERTINO"), "Tarde");
    assert.equal(formatCredentialShift("NOTURNO"), "Noite");
    assert.equal(formatCredentialShift("TARDE"), "Tarde");
    assert.equal(formatCredentialShift("DESCONHECIDO"), "Não informado");
    assert.equal(formatCredentialShift(null), "Não informado");
    assert.equal(formatCredentialShift(undefined), "Não informado");
});

test("normalizeRequirementStatus maps backend requirement statuses to DocumentDisplayStatus", () => {
    assert.equal(normalizeRequirementStatus("NAO_ENVIADO"), "NÃO ENVIADO");
    assert.equal(normalizeRequirementStatus("NÃO ENVIADO"), "NÃO ENVIADO");
    assert.equal(normalizeRequirementStatus("REPROVADO"), "REJEITADO");
    assert.equal(normalizeRequirementStatus("REJEITADO"), "REJEITADO");
    assert.equal(normalizeRequirementStatus("PENDENTE"), "PENDENTE");
    assert.equal(normalizeRequirementStatus("APROVADO"), "APROVADO");
});

test("getStudentCredentialStatus calls GET /credentials/user/:userId and returns payload", async () => {
    const originalGet = api.get;
    const calledUrls = [];
    const expectedPayload = {
        userId: 1,
        eligible: true,
        profileCompleted: true,
        documentRequirements: [
            { type: "RG", status: "APROVADO" },
            { type: "COMPROVANTE_RESIDENCIA", status: "APROVADO" },
            { type: "DECLARACAO_DA_INSTITUICAO", status: "APROVADO" },
        ],
        missingRequirements: [],
        credential: {
            id: 10,
            userId: 1,
            qrCodeToken: "bp-demo-code-001",
            status: "ATIVA",
            issuedAt: "2026-03-01T10:00:00",
            validUntil: "2026-12-31",
            revocationReason: null,
        },
    };

    api.get = async (url) => {
        calledUrls.push(url);
        return { data: expectedPayload };
    };

    try {
        const result = await getStudentCredentialStatus(1);
        assert.deepEqual(calledUrls, ["/credentials/user/1"]);
        assert.deepEqual(result, expectedPayload);
    } finally {
        api.get = originalGet;
    }
});

test("verifyCredentialToken handles 200 valid/invalid, 404 NOT_FOUND, and rethrows 500 or network errors", async () => {
    const originalGet = api.get;
    const qrCodeId = "code/1";
    const calledUrls = [];

    try {
        const validResponse = {
            valid: true,
            status: "ATIVA",
            studentName: "Ana Paula Silva",
            instituteName: "Instituto Federal",
            courseName: "Sistemas de Informação",
            shift: "NOTURNO",
            validUntil: "2026-12-31",
            message: "Credencial válida",
        };
        api.get = async (url) => {
            calledUrls.push(url);
            return { data: validResponse };
        };

        const validOutcome = await verifyCredentialToken(qrCodeId);
        assert.deepEqual(calledUrls, ["/credentials/verify/code%2F1"]);
        assert.deepEqual(validOutcome, { kind: "VERIFIED", data: validResponse });

        const revokedResponse = {
            ...validResponse,
            valid: false,
            status: "REVOGADA",
            message: "Credencial revogada",
        };
        api.get = async () => ({ data: revokedResponse });
        const revokedOutcome = await verifyCredentialToken(qrCodeId);
        assert.deepEqual(revokedOutcome, { kind: "VERIFIED", data: revokedResponse });

        api.get = async () => {
            const notFoundError = new Error("Not Found");
            notFoundError.isAxiosError = true;
            notFoundError.response = {
                status: 404,
                data: { error: "Credencial não encontrada" },
            };
            throw notFoundError;
        };
        const notFoundOutcome = await verifyCredentialToken(qrCodeId);
        assert.deepEqual(notFoundOutcome, {
            kind: "NOT_FOUND",
            message: "Credencial não encontrada",
        });

        api.get = async () => {
            const serverError = new Error("Internal Server Error");
            serverError.isAxiosError = true;
            serverError.response = {
                status: 500,
                data: { error: "Erro interno" },
            };
            throw serverError;
        };
        await assert.rejects(() => verifyCredentialToken(qrCodeId), {
            message: "Internal Server Error",
        });

        api.get = async () => {
            const networkError = new Error("Network Error");
            networkError.isAxiosError = true;
            throw networkError;
        };
        await assert.rejects(() => verifyCredentialToken(qrCodeId), {
            message: "Network Error",
        });
    } finally {
        api.get = originalGet;
    }
});

test("VerifyCredentialPage renders LoadingSpinner inside min-h-screen during initial load", () => {
    const html = renderWithNavigation(React.createElement(VerifyCredentialPage), {
        pathname: "/verify/qr-demo-1",
        params: { token: "qr-demo-1" },
    });

    assert.match(html, /min-h-screen/);
    assert.match(html, /role="status"/);
});

test("CredentialVerificationView renders valid credential state with student metadata and formatted fields", () => {
    const html = renderWithNavigation(
        React.createElement(CredentialVerificationView, {
            isLoading: false,
            result: {
                valid: true,
                status: "ATIVA",
                studentName: "Lucas Ferreira",
                instituteName: "Instituto Federal do RN",
                courseName: "Engenharia Civil",
                shift: "MATUTINO",
                validUntil: "2026-12-31",
                message: "Credencial ativa e regular.",
            },
            notFoundMessage: null,
            errorMessage: null,
            onRetry: () => {},
        }),
        { pathname: "/verify/qr-demo-1" }
    );

    assert.match(html, /<h1[^>]*>Carteirinha Válida<\/h1>/);
    assert.match(html, /status-approved/);
    assert.ok(html.includes("Lucas Ferreira"));
    assert.ok(html.includes("Instituto Federal do RN"));
    assert.ok(html.includes("Engenharia Civil"));
    assert.ok(html.includes("Manhã"));
    assert.ok(html.includes("31/12/2026"));
    assert.match(html, /href="\/home"/);
    assert.match(html, /href="\/"/);
});

test("CredentialVerificationView renders invalid EXPIRADA and REVOGADA states with status badges and message", () => {
    const expiredHtml = renderWithNavigation(
        React.createElement(CredentialVerificationView, {
            isLoading: false,
            result: {
                valid: false,
                status: "EXPIRADA",
                studentName: "Mariana Costa",
                instituteName: "UFERSA",
                courseName: "Agronomia",
                shift: "VESPERTINO",
                validUntil: "2025-12-31",
                message: "A validade semestral desta carteirinha expirou.",
            },
            notFoundMessage: null,
            errorMessage: null,
            onRetry: () => {},
        }),
        { pathname: "/verify/qr-demo-1" }
    );

    assert.match(expiredHtml, /<h1[^>]*>Carteirinha Inválida<\/h1>/);
    assert.ok(expiredHtml.includes("Expirada"));
    assert.ok(expiredHtml.includes("A validade semestral desta carteirinha expirou."));
    assert.ok(expiredHtml.includes("Mariana Costa"));
    assert.ok(expiredHtml.includes("UFERSA"));
    assert.ok(expiredHtml.includes("Agronomia"));

    const revokedHtml = renderWithNavigation(
        React.createElement(CredentialVerificationView, {
            isLoading: false,
            result: {
                valid: false,
                status: "REVOGADA",
                studentName: "Mariana Costa",
                instituteName: "UFERSA",
                courseName: "Agronomia",
                shift: "NOTURNO",
                validUntil: "2026-12-31",
                message: "Documento pendente de atualização cadastral.",
            },
            notFoundMessage: null,
            errorMessage: null,
            onRetry: () => {},
        }),
        { pathname: "/verify/qr-demo-1" }
    );

    assert.match(revokedHtml, /<h1[^>]*>Carteirinha Inválida<\/h1>/);
    assert.ok(revokedHtml.includes("Revogada"));
    assert.ok(revokedHtml.includes("Documento pendente de atualização cadastral."));
});

test("CredentialVerificationView renders not-found (404) and error (5xx/offline) states", () => {
    const notFoundHtml = renderWithNavigation(
        React.createElement(CredentialVerificationView, {
            isLoading: false,
            result: null,
            notFoundMessage: "Nenhuma carteirinha corresponde a este código.",
            errorMessage: null,
            onRetry: () => {},
        }),
        { pathname: "/verify/qr-demo-1" }
    );

    assert.match(notFoundHtml, /<h1[^>]*>Carteirinha não encontrada<\/h1>/);
    assert.ok(notFoundHtml.includes("Nenhuma carteirinha corresponde a este código."));

    const errorHtml = renderWithNavigation(
        React.createElement(CredentialVerificationView, {
            isLoading: false,
            result: null,
            notFoundMessage: null,
            errorMessage: "Não foi possível conectar ao servidor.",
            onRetry: () => {},
        }),
        { pathname: "/verify/qr-demo-1" }
    );

    assert.match(errorHtml, /role="alert"/);
    assert.ok(errorHtml.includes("Não foi possível conectar ao servidor."));
    assert.ok(errorHtml.includes("Tentar novamente"));
});

test("app/verify/[token]/page.tsx follows WCAG AA contrast and inclusive terminology rules", () => {
    const source = fs.readFileSync("app/verify/[token]/page.tsx", "utf8");
    assert.doesNotMatch(source, /dark:text-status-rejected/);
    assert.doesNotMatch(source, /universit[áa]ri[oa]/i);
    assert.doesNotMatch(source, /faculdade/i);
});
