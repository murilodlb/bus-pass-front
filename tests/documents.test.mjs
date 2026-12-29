import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { createTestJiti, renderWithNavigation } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    MAX_DOCUMENT_FILE_SIZE_BYTES,
    MAX_REJECTION_REASON_LENGTH,
    normalizeDocumentCode,
    isMandatoryDocumentCode,
    normalizeDocumentDisplayStatus,
    formatDocumentTimestamp,
    mapDocumentApiFieldErrors,
    validateDocumentFile,
    validateDocumentSubmission,
    mergeDocumentsWithGhosts,
    resolveDocumentFileUrl,
} = await jiti.import("../lib/documents.ts");
const { getCurrentUserId } = await jiti.import("../lib/session.ts");
const apiModule = await jiti.import("../services/api.ts");
const api = apiModule.default ?? apiModule;
const { stripFormDataContentType, API_BASE_URL } = apiModule;
const {
    uploadDocument,
    updateDocument,
    rejectDocument,
    getPendingDocuments,
} = await jiti.import("../services/documents.ts");

test("normalizeDocumentCode accepts both backend enum codes and AGENTS.md Portuguese labels", () => {
    assert.equal(normalizeDocumentCode("RG"), "RG");
    assert.equal(normalizeDocumentCode("RG ou CPF"), "RG");
    assert.equal(normalizeDocumentCode("COMPROVANTE_RESIDENCIA"), "COMPROVANTE_RESIDENCIA");
    assert.equal(normalizeDocumentCode("Comprovante de residência"), "COMPROVANTE_RESIDENCIA");
    assert.equal(normalizeDocumentCode("DECLARACAO_DA_INSTITUICAO"), "DECLARACAO_DA_INSTITUICAO");
    assert.equal(normalizeDocumentCode("Declaração de vínculo"), "DECLARACAO_DA_INSTITUICAO");
    assert.equal(normalizeDocumentCode("OUTROS"), "OUTROS");
    assert.equal(normalizeDocumentCode("Outros"), "OUTROS");
    assert.equal(normalizeDocumentCode("INVALIDO"), null);
    assert.equal(normalizeDocumentCode(null), null);
});

test("validateDocumentFile enforces non-empty, <= 5MB boundary, and PDF/JPG/PNG MIME types", () => {
    assert.equal(
        validateDocumentFile({ size: 0, type: "application/pdf" }),
        "O arquivo selecionado está vazio."
    );
    assert.equal(
        validateDocumentFile({ size: MAX_DOCUMENT_FILE_SIZE_BYTES, type: "application/pdf" }),
        undefined
    );
    assert.equal(
        validateDocumentFile({ size: MAX_DOCUMENT_FILE_SIZE_BYTES + 1, type: "image/png" }),
        "O arquivo é muito grande. O limite máximo é de 5MB."
    );
    assert.equal(
        validateDocumentFile({ size: 1024, type: "text/plain" }),
        "Formato inválido. Aceitamos apenas PDF, JPG ou PNG."
    );
});

test("mergeDocumentsWithGhosts builds 3 required slots, normalizes REPROVADO, and preserves OUTROS", () => {
    const merged = mergeDocumentsWithGhosts([
        {
            id: 10,
            userId: 1,
            type: "RG",
            fileName: "rg.pdf",
            filePath: "https://drive.google.com/rg",
            status: "REPROVADO",
        },
        {
            id: 11,
            userId: 1,
            type: "OUTROS",
            fileName: "atestado.png",
            filePath: "https://drive.google.com/outros",
            status: "PENDENTE",
        },
    ]);

    assert.equal(merged.length, 4);
    assert.deepEqual(
        merged.map((c) => ({ key: c.key, code: c.code, label: c.label, status: c.status })),
        [
            { key: "doc-10", code: "RG", label: "RG ou CPF", status: "REJEITADO" },
            {
                key: "missing-COMPROVANTE_RESIDENCIA",
                code: "COMPROVANTE_RESIDENCIA",
                label: "Comprovante de residência",
                status: "NÃO ENVIADO",
            },
            {
                key: "missing-DECLARACAO_DA_INSTITUICAO",
                code: "DECLARACAO_DA_INSTITUICAO",
                label: "Declaração de vínculo",
                status: "NÃO ENVIADO",
            },
            { key: "doc-11", code: "OUTROS", label: "Outros", status: "PENDENTE" },
        ]
    );
});

test("mergeDocumentsWithGhosts picks highest id for duplicate required types and handles empty list", () => {
    const empty = mergeDocumentsWithGhosts([]);
    assert.deepEqual(
        empty.map((c) => c.key),
        [
            "missing-RG",
            "missing-COMPROVANTE_RESIDENCIA",
            "missing-DECLARACAO_DA_INSTITUICAO",
        ]
    );

    const duped = mergeDocumentsWithGhosts([
        { id: 2, userId: 1, type: "RG", fileName: "old.pdf", filePath: "/old", status: "REJEITADO" },
        { id: 9, userId: 1, type: "RG", fileName: "new.pdf", filePath: "/new", status: "PENDENTE" },
    ]);
    assert.equal(duped[0].id, 9);
    assert.equal(duped[0].status, "PENDENTE");
    assert.equal(duped[0].fileName, "new.pdf");
});

test("uploadDocument and updateDocument send FormData without manual Content-Type headers", async () => {
    const calls = [];
    const origPost = api.post;
    const origPut = api.put;
    api.post = async (url, data, config) => {
        calls.push({ method: "POST", url, data, config });
        return { data: { id: 1, userId: 1, fileName: "rg.pdf", filePath: "/rg.pdf", status: "PENDENTE", type: "RG" } };
    };
    api.put = async (url, data, config) => {
        calls.push({ method: "PUT", url, data, config });
        return { data: { id: 7, userId: 1, fileName: "rg2.pdf", filePath: "/rg2.pdf", status: "PENDENTE", type: "RG" } };
    };

    try {
        const file = new File(["pdf-bytes"], "rg.pdf", { type: "application/pdf" });
        await uploadDocument(file, "RG", 1);
        await updateDocument(7, file, "RG");

        assert.equal(calls.length, 2);
        assert.equal(calls[0].url, "/documents/user/1/upload");
        assert.ok(calls[0].data instanceof FormData);
        assert.equal(calls[0].data.get("type"), "RG");
        assert.equal(calls[0].data.get("file").name, "rg.pdf");
        assert.equal(calls[0].config, undefined);

        assert.equal(calls[1].url, "/documents/7");
        assert.ok(calls[1].data instanceof FormData);
        assert.equal(calls[1].data.get("type"), "RG");
        assert.equal(calls[1].config, undefined);
    } finally {
        api.post = origPost;
        api.put = origPut;
    }
});

test("getCurrentUserId reads valid positive integer from storage or falls back to 1", () => {
    assert.equal(getCurrentUserId(null), 1);
    assert.equal(getCurrentUserId({ getItem: () => "42" }), 42);
    assert.equal(getCurrentUserId({ getItem: () => "invalid" }), 1);
});

test("validateDocumentSubmission accumulates type and file errors together", () => {
    const errors = validateDocumentSubmission({ documentType: "", file: null });
    assert.equal(errors.type, "Por favor, selecione um tipo de documento");
    assert.equal(errors.file, "Por favor, selecione um arquivo para upload");

    const file = new File(["pdf"], "ok.pdf", { type: "application/pdf" });
    assert.deepEqual(validateDocumentSubmission({ documentType: "RG", file }), {});
});

const DocumentsPageModule = await jiti.import("../app/documents/page.tsx");
const DocumentsPage = DocumentsPageModule.default ?? DocumentsPageModule;
const { DocumentsPageView } = DocumentsPageModule;
const NewDocumentPageModule = await jiti.import("../app/documents/new/page.tsx");
const NewDocumentPage = NewDocumentPageModule.default ?? NewDocumentPageModule;
const EditDocumentPageModule = await jiti.import("../app/documents/[id]/edit/page.tsx");
const EditDocumentPage = EditDocumentPageModule.default ?? EditDocumentPageModule;
const DocumentFormModule = await jiti.import("../components/DocumentForm.tsx");
const DocumentForm = DocumentFormModule.default ?? DocumentFormModule;

test("DocumentsPage initial SSR renders Meus Documentos heading, CTA, and loading spinner", () => {
    const html = renderWithNavigation(React.createElement(DocumentsPage), {
        pathname: "/documents",
    });

    assert.match(html, /<h1[^>]*>Meus Documentos<\/h1>/);
    assert.ok(html.includes("Anexar Documento"));
    assert.match(html, /role="status"/);
});

test("DocumentsPageView renders all 4 card statuses and fetchError alert with retry", () => {
    const docs = mergeDocumentsWithGhosts([
        {
            id: 1,
            userId: 1,
            type: "RG",
            fileName: "rg.pdf",
            filePath: "https://drive.google.com/rg",
            status: "APROVADO",
        },
        {
            id: 2,
            userId: 1,
            type: "COMPROVANTE_RESIDENCIA",
            fileName: "residencia.png",
            filePath: "https://drive.google.com/residencia",
            status: "PENDENTE",
        },
        {
            id: 3,
            userId: 1,
            type: "OUTROS",
            fileName: "atestado.jpg",
            filePath: "https://drive.google.com/atestado",
            status: "REJEITADO",
        },
    ]);

    const html = renderWithNavigation(
        React.createElement(DocumentsPageView, {
            documents: docs,
            isLoading: false,
            fetchError: "Não foi possível sincronizar seus documentos com o servidor.",
            onRetry: () => {},
            onNewDocument: () => {},
            onAttachDocument: () => {},
            onResubmitDocument: () => {},
        }),
        { pathname: "/documents" }
    );

    assert.ok(html.includes("Aprovado"));
    assert.ok(html.includes("Ver arquivo (rg.pdf)"));
    assert.ok(html.includes("Em Análise"));
    assert.ok(html.includes("Rejeitado"));
    assert.ok(html.includes("Reenviar"));
    assert.ok(html.includes("Pendente de Envio"));
    assert.ok(html.includes("Anexar Arquivo"));
    assert.match(html, /role="alert"/);
    assert.ok(html.includes("Tentar novamente"));
});

test("NewDocumentPage pre-selects query param type and keeps placeholder when blank", () => {
    const preselectedHtml = renderWithNavigation(React.createElement(NewDocumentPage), {
        pathname: "/documents/new",
        searchParams: "type=DECLARACAO_DA_INSTITUICAO",
    });

    assert.match(preselectedHtml, /<h1[^>]*>Anexar Documento<\/h1>/);
    assert.match(preselectedHtml, /<option[^>]*value="DECLARACAO_DA_INSTITUICAO"[^>]*selected=""/);
    assert.ok(preselectedHtml.includes("PDF, PNG ou JPG (Max. 5MB)"));
    assert.ok(preselectedHtml.includes("Enviar Documento"));

    const blankHtml = renderWithNavigation(React.createElement(NewDocumentPage), {
        pathname: "/documents/new",
    });
    assert.match(blankHtml, /<option[^>]*value=""[^>]*selected=""[^>]*>Selecione o documento\.\.\.<\/option>/);
});

test("EditDocumentPage handles valid id loading and invalid id recovery cards", () => {
    const loadingHtml = renderWithNavigation(React.createElement(EditDocumentPage), {
        pathname: "/documents/7/edit",
        params: { id: "7" },
    });
    assert.match(loadingHtml, /role="status"/);

    for (const invalidId of ["abc", "0"]) {
        const errorHtml = renderWithNavigation(React.createElement(EditDocumentPage), {
            pathname: `/documents/${invalidId}/edit`,
            params: { id: invalidId },
        });
        assert.match(errorHtml, /<h1[^>]*>Erro ao abrir documento<\/h1>/);
        assert.ok(errorHtml.includes("O identificador do documento é inválido."));
        assert.ok(errorHtml.includes("Voltar para Meus Documentos"));
        assert.ok(!errorHtml.includes("Tentar novamente"));
    }
});

test("DocumentForm edit mode displays resubmission copy and current file name", () => {
    const html = renderWithNavigation(
        React.createElement(DocumentForm, {
            document: {
                id: 7,
                userId: 1,
                type: "RG",
                fileName: "rg-antigo.pdf",
                filePath: "https://drive.google.com/rg-antigo",
                status: "REJEITADO",
            },
        }),
        { pathname: "/documents/7/edit", params: { id: "7" } }
    );

    assert.match(html, /<h1[^>]*>Reenviar Documento<\/h1>/);
    assert.ok(html.includes("Arquivo atual: rg-antigo.pdf"));
    assert.ok(html.includes("Enviar Novo Arquivo"));
});

test("rejectDocument omits body when reason is omitted or blank and trims/caps non-empty reason", async () => {
    const calls = [];
    const origPut = api.put;
    api.put = async (url, data) => {
        calls.push({ url, data });
        return {
            data: {
                id: 12,
                userId: 1,
                fileName: "rg.pdf",
                filePath: "/rg.pdf",
                status: "REJEITADO",
                type: "RG",
            },
        };
    };

    try {
        await rejectDocument(12);
        await rejectDocument(12, "   ");
        await rejectDocument(12, "  Documento ilegível  ");
        await rejectDocument(12, "x".repeat(MAX_REJECTION_REASON_LENGTH + 40));

        assert.equal(calls.length, 4);
        assert.deepEqual(calls[0], { url: "/documents/12/reject", data: undefined });
        assert.deepEqual(calls[1], { url: "/documents/12/reject", data: undefined });
        assert.deepEqual(calls[2], {
            url: "/documents/12/reject",
            data: { rejectionReason: "Documento ilegível" },
        });
        assert.equal(calls[3].url, "/documents/12/reject");
        assert.equal(calls[3].data.rejectionReason.length, MAX_REJECTION_REASON_LENGTH);
    } finally {
        api.put = origPut;
    }
});

test("formatDocumentTimestamp formats valid ISO timestamps and rejects invalid or impossible dates", () => {
    assert.equal(formatDocumentTimestamp("2026-12-29T10:05:00"), "29/12/2026 10:05");
    assert.equal(formatDocumentTimestamp("2026-12-29T14:30:45.123"), "29/12/2026 14:30");
    assert.equal(formatDocumentTimestamp(null), null);
    assert.equal(formatDocumentTimestamp(""), null);
    assert.equal(formatDocumentTimestamp("invalid"), null);
    assert.equal(formatDocumentTimestamp("2026-02-31T10:00:00"), null);
});

test("mergeDocumentsWithGhosts prefers newer uploadedAt over id, falls back to id, trims rejectionReason, and preserves metadata", () => {
    const merged = mergeDocumentsWithGhosts([
        {
            id: 50,
            userId: 1,
            type: "RG",
            fileName: "rg-older-higher-id.pdf",
            filePath: "/rg-old.pdf",
            status: "REJEITADO",
            storageProvider: "LOCAL",
            rejectionReason: "   ",
            uploadedAt: "2026-12-28T09:00:00",
            reviewedAt: "2026-12-28T10:00:00",
        },
        {
            id: 12,
            userId: 1,
            type: "RG",
            fileName: "rg-newer-lower-id.pdf",
            filePath: "/rg-new.pdf",
            status: "REPROVADO",
            storageProvider: "GOOGLE_DRIVE",
            rejectionReason: "  Documento ilegível  ",
            uploadedAt: "2026-12-29T10:05:00",
            reviewedAt: "2026-12-29T11:20:00",
        },
        {
            id: 20,
            userId: 1,
            type: "COMPROVANTE_RESIDENCIA",
            fileName: "comp-1.pdf",
            filePath: "/comp-1.pdf",
            status: "PENDENTE",
        },
        {
            id: 25,
            userId: 1,
            type: "COMPROVANTE_RESIDENCIA",
            fileName: "comp-2.pdf",
            filePath: "/comp-2.pdf",
            status: "APROVADO",
            storageProvider: "EXTERNAL_URL",
            rejectionReason: "   ",
        },
    ]);

    const rgCard = merged.find((item) => item.code === "RG");
    assert.ok(rgCard);
    assert.equal(rgCard.id, 12);
    assert.equal(rgCard.fileName, "rg-newer-lower-id.pdf");
    assert.equal(rgCard.status, "REJEITADO");
    assert.equal(rgCard.storageProvider, "GOOGLE_DRIVE");
    assert.equal(rgCard.rejectionReason, "Documento ilegível");
    assert.equal(rgCard.uploadedAt, "2026-12-29T10:05:00");
    assert.equal(rgCard.reviewedAt, "2026-12-29T11:20:00");

    const compCard = merged.find((item) => item.code === "COMPROVANTE_RESIDENCIA");
    assert.ok(compCard);
    assert.equal(compCard.id, 25);
    assert.equal(compCard.storageProvider, "EXTERNAL_URL");
    assert.equal(compCard.rejectionReason, null);
});

test("isMandatoryDocumentCode and normalizeDocumentDisplayStatus classify codes and statuses", () => {
    assert.equal(isMandatoryDocumentCode("RG"), true);
    assert.equal(isMandatoryDocumentCode("COMPROVANTE_RESIDENCIA"), true);
    assert.equal(isMandatoryDocumentCode("DECLARACAO_DA_INSTITUICAO"), true);
    assert.equal(isMandatoryDocumentCode("OUTROS"), false);
    assert.equal(isMandatoryDocumentCode("INVALIDO"), false);
    assert.equal(isMandatoryDocumentCode(null), false);

    assert.equal(normalizeDocumentDisplayStatus("REPROVADO"), "REJEITADO");
    assert.equal(normalizeDocumentDisplayStatus("APROVADO"), "APROVADO");
    assert.equal(normalizeDocumentDisplayStatus("PENDENTE"), "PENDENTE");
});

test("mapDocumentApiFieldErrors maps type, documentType, and file into FormErrors", () => {
    assert.deepEqual(
        mapDocumentApiFieldErrors({
            type: "Tipo inválido.",
            file: "Arquivo corrompido.",
        }),
        {
            type: "Tipo inválido.",
            file: "Arquivo corrompido.",
        }
    );

    assert.deepEqual(
        mapDocumentApiFieldErrors({
            documentType: "Selecione um tipo válido.",
        }),
        {
            type: "Selecione um tipo válido.",
        }
    );
});

test("DocumentsPageView renders rejection callout with WCAG AA contrast and timestamps when available", () => {
    const docs = mergeDocumentsWithGhosts([
        {
            id: 1,
            userId: 1,
            type: "RG",
            fileName: "rg.pdf",
            filePath: "/rg.pdf",
            status: "REJEITADO",
            rejectionReason: "Documento ilegível",
            uploadedAt: "2026-12-29T10:05:00",
            reviewedAt: "2026-12-29T11:20:00",
        },
        {
            id: 2,
            userId: 1,
            type: "COMPROVANTE_RESIDENCIA",
            fileName: "residencia.pdf",
            filePath: "/residencia.pdf",
            status: "APROVADO",
            rejectionReason: "Não deve aparecer",
        },
        {
            id: 3,
            userId: 1,
            type: "OUTROS",
            fileName: "outros.pdf",
            filePath: "/outros.pdf",
            status: "REJEITADO",
            rejectionReason: "   ",
        },
    ]);

    const html = renderWithNavigation(
        React.createElement(DocumentsPageView, {
            documents: docs,
            isLoading: false,
            fetchError: null,
            onRetry: () => {},
            onNewDocument: () => {},
            onAttachDocument: () => {},
            onResubmitDocument: () => {},
        }),
        { pathname: "/documents" }
    );

    assert.ok(html.includes("Motivo da rejeição:"));
    assert.ok(html.includes("Documento ilegível"));
    assert.ok(!html.includes("Não deve aparecer"));
    assert.ok(html.includes("dark:text-red-300"));
    assert.ok(!html.includes("dark:text-status-rejected"));
    assert.ok(html.includes("Enviado em 29/12/2026 10:05"));
    assert.ok(html.includes("Analisado em 29/12/2026 11:20"));
});

test("DocumentForm renders role=alert rejection banner and role=status suspension warning only for mandatory approved docs", () => {
    const rejectedHtml = renderWithNavigation(
        React.createElement(DocumentForm, {
            document: {
                id: 7,
                userId: 1,
                type: "RG",
                fileName: "rg.pdf",
                filePath: "/rg.pdf",
                status: "REJEITADO",
                rejectionReason: "Foto cortada",
            },
        }),
        { pathname: "/documents/7/edit", params: { id: "7" } }
    );
    assert.match(rejectedHtml, /role="alert"/);
    assert.ok(rejectedHtml.includes("Motivo da rejeição:"));
    assert.ok(rejectedHtml.includes("Foto cortada"));

    const approvedMandatoryHtml = renderWithNavigation(
        React.createElement(DocumentForm, {
            document: {
                id: 8,
                userId: 1,
                type: "RG",
                fileName: "rg.pdf",
                filePath: "/rg.pdf",
                status: "APROVADO",
            },
        }),
        { pathname: "/documents/8/edit", params: { id: "8" } }
    );
    assert.match(approvedMandatoryHtml, /role="status"/);
    assert.ok(approvedMandatoryHtml.includes("Em Análise"));

    const approvedOutrosHtml = renderWithNavigation(
        React.createElement(DocumentForm, {
            document: {
                id: 9,
                userId: 1,
                type: "OUTROS",
                fileName: "outros.pdf",
                filePath: "/outros.pdf",
                status: "APROVADO",
            },
        }),
        { pathname: "/documents/9/edit", params: { id: "9" } }
    );
    assert.doesNotMatch(approvedOutrosHtml, /role="status"/);
});

test("components/DocumentForm.tsx satisfies API error, typing, and terminology contracts", () => {
    const source = fs.readFileSync(
        path.resolve(process.cwd(), "components/DocumentForm.tsx"),
        "utf8"
    );

    assert.ok(source.includes("parseApiError"));
    assert.ok(source.includes("mapDocumentApiFieldErrors"));
    assert.ok(source.includes("React.SubmitEvent<HTMLFormElement>"));
    assert.ok(!source.includes("FormEvent"));
    assert.doesNotMatch(source, /\bany\b/);
    assert.doesNotMatch(source, /universit[áa]ri|faculdade/i);
});

test("stripFormDataContentType deletes Content-Type headers for FormData and preserves them for JSON", () => {
    const formData = new FormData();
    formData.append("type", "RG");

    const plainConfig = stripFormDataContentType({
        data: formData,
        headers: {
            "Content-Type": "application/json",
            "content-type": "application/json",
            Authorization: "Bearer sample",
        },
    });
    assert.equal(plainConfig.headers["Content-Type"], undefined);
    assert.equal(plainConfig.headers["content-type"], undefined);
    assert.equal(plainConfig.headers.Authorization, "Bearer sample");

    const deletedKeys = [];
    const axiosLikeHeaders = {
        delete(key) {
            deletedKeys.push(key);
        },
    };
    stripFormDataContentType({
        data: formData,
        headers: axiosLikeHeaders,
    });
    assert.deepEqual(deletedKeys, ["Content-Type", "content-type"]);

    const jsonConfig = stripFormDataContentType({
        data: { type: "RG" },
        headers: {
            "Content-Type": "application/json",
        },
    });
    assert.equal(jsonConfig.headers["Content-Type"], "application/json");
    assert.equal(typeof API_BASE_URL, "string");
});

test("getPendingDocuments calls GET /documents/pending and returns DocumentResponse[]", async () => {
    const origGet = api.get;
    const calls = [];
    const mockPending = [
        {
            id: 5,
            userId: 2,
            fileName: "rg.pdf",
            filePath: "/documents/5/file",
            status: "PENDENTE",
            type: "RG",
        },
    ];
    api.get = async (url) => {
        calls.push(url);
        return { data: mockPending };
    };

    try {
        const result = await getPendingDocuments();
        assert.deepEqual(calls, ["/documents/pending"]);
        assert.deepEqual(result, mockPending);
    } finally {
        api.get = origGet;
    }
});

test("resolveDocumentFileUrl resolves relative paths, preserves http/https, and rejects unsafe schemes", () => {
    assert.equal(
        resolveDocumentFileUrl("/documents/7/file", "http://localhost:8080"),
        "http://localhost:8080/documents/7/file"
    );
    assert.equal(
        resolveDocumentFileUrl("https://drive.google.com/rg"),
        "https://drive.google.com/rg"
    );
    assert.equal(resolveDocumentFileUrl(""), null);
    assert.equal(resolveDocumentFileUrl("javascript:alert(1)"), null);
    assert.equal(resolveDocumentFileUrl("//evil.example/x"), null);
    assert.equal(resolveDocumentFileUrl("data:text/html,<script>alert(1)</script>"), null);
});

test("DocumentsPageView omits unsafe javascript links and resolves relative file paths", () => {
    const docs = mergeDocumentsWithGhosts([
        {
            id: 1,
            userId: 1,
            type: "RG",
            fileName: "rg.pdf",
            filePath: "/documents/1/file",
            status: "APROVADO",
        },
        {
            id: 2,
            userId: 1,
            type: "COMPROVANTE_RESIDENCIA",
            fileName: "residencia.pdf",
            filePath: "javascript:alert(1)",
            status: "PENDENTE",
        },
    ]);

    const html = renderWithNavigation(
        React.createElement(DocumentsPageView, {
            documents: docs,
            isLoading: false,
            fetchError: null,
            onRetry: () => {},
            onNewDocument: () => {},
            onAttachDocument: () => {},
            onResubmitDocument: () => {},
        }),
        { pathname: "/documents" }
    );

    assert.ok(html.includes('href="http://localhost:8080/documents/1/file"'));
    assert.ok(!html.includes('href="javascript:'));
    assert.ok(html.includes("residencia.pdf"));
});
