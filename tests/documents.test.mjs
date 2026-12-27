import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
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
