import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { createTestJiti, renderWithNavigation } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    MAX_DOCUMENT_FILE_SIZE_BYTES,
    normalizeDocumentCode,
    validateDocumentFile,
    validateDocumentSubmission,
    mergeDocumentsWithGhosts,
} = await jiti.import("../lib/documents.ts");
const { getCurrentUserId } = await jiti.import("../lib/session.ts");
const apiModule = await jiti.import("../services/api.ts");
const api = apiModule.default ?? apiModule;
const { uploadDocument, updateDocument } = await jiti.import("../services/documents.ts");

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
