import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTestJiti, renderWithNavigation } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    INITIAL_ADMIN_DOCUMENTS,
    INSTITUTION_SHIFT_DEMAND,
    ADMIN_DOCUMENT_STATUS_LABELS,
    ADMIN_DOCUMENT_FILTER_OPTIONS,
    normalizeSearchText,
    computeAdminKpis,
    countDocumentsByStatus,
    filterAdminDocuments,
    applyDocumentDecision,
    computeDemandSummary,
    isSafeFileUrl,
    mapPendingDocumentToAdminItem,
} = await jiti.import("../lib/admin.ts");

function stripHtmlTags(html) {
    return html.replace(/<[^>]+>/g, " ");
}

test("INITIAL_ADMIN_DOCUMENTS defines 6 demo items covering all required types and statuses", () => {
    assert.equal(INITIAL_ADMIN_DOCUMENTS.length, 6);
    assert.ok(INITIAL_ADMIN_DOCUMENTS.every((item) => item.source === "demo"));

    const counts = countDocumentsByStatus(INITIAL_ADMIN_DOCUMENTS);
    assert.deepEqual(counts, {
        PENDENTE: 3,
        APROVADO: 2,
        REJEITADO: 1,
        ALL: 6,
    });

    const types = new Set(INITIAL_ADMIN_DOCUMENTS.map((item) => item.documentTypeLabel));
    assert.ok(types.has("RG ou CPF"));
    assert.ok(types.has("Comprovante de residência"));
    assert.ok(types.has("Declaração de vínculo"));
});

test("computeAdminKpis counts pending, rejected, and unique active students, updating on decision", () => {
    const baseItems = [
        {
            id: 1,
            studentId: 101,
            studentName: "Ana Paula",
            institution: "ETEC",
            shift: "Noite",
            documentTypeLabel: "Declaração de vínculo",
            submittedAt: "2026-05-10",
            fileName: "declaracao.pdf",
            filePath: "https://example.com/1.pdf",
            status: "PENDENTE",
            otherRequiredDocsApproved: true,
            source: "demo",
        },
        {
            id: 2,
            studentId: 102,
            studentName: "Bruno Silva",
            institution: "ETEC",
            shift: "Manhã",
            documentTypeLabel: "RG ou CPF",
            submittedAt: "2026-05-09",
            fileName: "rg.pdf",
            filePath: "https://example.com/2.pdf",
            status: "APROVADO",
            otherRequiredDocsApproved: true,
            source: "demo",
        },
        {
            id: 3,
            studentId: 102,
            studentName: "Bruno Silva",
            institution: "ETEC",
            shift: "Manhã",
            documentTypeLabel: "Comprovante de residência",
            submittedAt: "2026-05-09",
            fileName: "comp.pdf",
            filePath: "https://example.com/3.pdf",
            status: "APROVADO",
            otherRequiredDocsApproved: true,
            source: "demo",
        },
        {
            id: 4,
            studentId: 103,
            studentName: "Carla Dias",
            institution: "E.E. Central",
            shift: "Tarde",
            documentTypeLabel: "Comprovante de residência",
            submittedAt: "2026-05-08",
            fileName: "residencia.jpg",
            filePath: "https://example.com/4.jpg",
            status: "REJEITADO",
            otherRequiredDocsApproved: false,
            source: "demo",
        },
    ];

    assert.deepEqual(computeAdminKpis(baseItems), {
        pendingDocuments: 1,
        activeStudentPasses: 1,
        rejectedDocuments: 1,
    });

    const afterApprove = applyDocumentDecision(baseItems, 1, "APROVADO");
    assert.deepEqual(computeAdminKpis(afterApprove), {
        pendingDocuments: 0,
        activeStudentPasses: 2,
        rejectedDocuments: 1,
    });

    const afterReject = applyDocumentDecision(baseItems, 1, "REJEITADO");
    assert.deepEqual(computeAdminKpis(afterReject), {
        pendingDocuments: 0,
        activeStudentPasses: 1,
        rejectedDocuments: 2,
    });
});

test("filterAdminDocuments combines status filter and accent-insensitive Portuguese search", () => {
    assert.equal(normalizeSearchText("Declaração de Vínculo"), "declaracao de vinculo");

    const byDeclaration = filterAdminDocuments(INITIAL_ADMIN_DOCUMENTS, "ALL", "declaracao");
    assert.ok(byDeclaration.length >= 1);
    assert.ok(
        byDeclaration.every((item) =>
            normalizeSearchText(item.documentTypeLabel).includes("declaracao")
        )
    );

    const byResidence = filterAdminDocuments(INITIAL_ADMIN_DOCUMENTS, "ALL", "residencia");
    assert.ok(byResidence.length >= 1);
    assert.ok(
        byResidence.every((item) =>
            normalizeSearchText(item.documentTypeLabel).includes("residencia")
        )
    );

    const pendingOnly = filterAdminDocuments(INITIAL_ADMIN_DOCUMENTS, "PENDENTE", "");
    assert.equal(pendingOnly.length, 3);
    assert.ok(pendingOnly.every((item) => item.status === "PENDENTE"));

    const byFileName = filterAdminDocuments(INITIAL_ADMIN_DOCUMENTS, "ALL", "ana-ferreira");
    assert.equal(byFileName.length, 1);
    assert.equal(byFileName[0].id, 501);

    const byStudentId = filterAdminDocuments(INITIAL_ADMIN_DOCUMENTS, "ALL", "12");
    assert.ok(byStudentId.some((item) => item.studentId === 12));
});

test("mapPendingDocumentToAdminItem maps backend DocumentResponse into AdminDocumentReviewItem", () => {
    const mapped = mapPendingDocumentToAdminItem({
        id: 9,
        userId: 4,
        type: "RG",
        fileName: "rg.pdf",
        filePath: "/documents/9/file",
        status: "PENDENTE",
        uploadedAt: "2026-12-29T10:05:00",
    });

    assert.equal(mapped.id, 9);
    assert.equal(mapped.source, "api");
    assert.equal(mapped.studentId, 4);
    assert.equal(mapped.studentName, "Estudante #4");
    assert.equal(mapped.documentTypeLabel, "RG ou CPF");
    assert.equal(mapped.fileName, "rg.pdf");
    assert.equal(mapped.submittedAt, "29/12/2026 10:05");
    assert.equal(mapped.filePath, "http://localhost:8080/documents/9/file");
    assert.equal(mapped.status, "PENDENTE");
});

test("computeDemandSummary computes row totals, proportional widths, footer sums, and handles empty array", () => {
    const empty = computeDemandSummary([]);
    assert.deepEqual(empty, {
        rows: [],
        totals: { morning: 0, afternoon: 0, evening: 0, total: 0 },
        maxRowTotal: 0,
    });

    const sample = [
        { id: "a", institution: "Escola A", educationLevel: "Ensino Médio", morning: 20, afternoon: 10, evening: 20 },
        { id: "b", institution: "Instituto B", educationLevel: "Técnico", morning: 50, afternoon: 25, evening: 25 },
    ];
    const summary = computeDemandSummary(sample);
    assert.equal(summary.maxRowTotal, 100);
    assert.equal(summary.rows[0].total, 50);
    assert.equal(summary.rows[0].widthPercent, 50);
    assert.equal(summary.rows[1].total, 100);
    assert.equal(summary.rows[1].widthPercent, 100);
    assert.deepEqual(summary.totals, { morning: 70, afternoon: 35, evening: 45, total: 150 });
});

test("isSafeFileUrl allows http/https/relative paths and rejects dangerous or empty URLs", () => {
    assert.equal(isSafeFileUrl("https://drive.google.com/file/d/abc/view"), true);
    assert.equal(isSafeFileUrl("http://localhost:8080/files/doc.pdf"), true);
    assert.equal(isSafeFileUrl("/documents/sample.pdf"), true);
    assert.equal(isSafeFileUrl("javascript:alert(1)"), false);
    assert.equal(isSafeFileUrl("data:text/html,<script>alert(1)</script>"), false);
    assert.equal(isSafeFileUrl(""), false);
    assert.equal(isSafeFileUrl("   "), false);
    assert.equal(isSafeFileUrl(null), false);
    assert.equal(isSafeFileUrl(undefined), false);
});

test("admin datasets and labels avoid restricted terminology and technical jargon", () => {
    const visibleValues = [
        ...INITIAL_ADMIN_DOCUMENTS.flatMap((d) => [
            d.studentName,
            d.institution,
            d.shift,
            d.documentTypeLabel,
            d.fileName,
        ]),
        ...INSTITUTION_SHIFT_DEMAND.flatMap((r) => [r.institution, r.educationLevel]),
        ...Object.values(ADMIN_DOCUMENT_STATUS_LABELS),
        ...ADMIN_DOCUMENT_FILTER_OPTIONS.map((o) => o.label),
    ].join(" ");

    assert.doesNotMatch(visibleValues, /universit|faculdade/i);
    assert.doesNotMatch(visibleValues, /\b(crud|payload|status|dashboard)\b/i);
});

test("stripHtmlTags helper removes tags cleanly for jargon checks", () => {
    assert.equal(stripHtmlTags('<div role="status" class="bg-status-approved">Situação</div>').trim(), "Situação");
});

const ConfirmActionModalModule = await jiti.import("../components/ConfirmActionModal.tsx");
const ConfirmActionModal = ConfirmActionModalModule.default ?? ConfirmActionModalModule;

test("ConfirmActionModal renders empty string when closed", () => {
    const html = renderToStaticMarkup(
        React.createElement(ConfirmActionModal, {
            isOpen: false,
            title: "Confirmar rejeição do documento",
            description: "O estudante verá o documento como rejeitado.",
            confirmLabel: "Confirmar Rejeição",
            onConfirm: () => {},
            onCancel: () => {},
        })
    );
    assert.equal(html, "");
});

test("ConfirmActionModal renders accessible dialog with danger styling, labels, and scroll safety", () => {
    const html = renderToStaticMarkup(
        React.createElement(ConfirmActionModal, {
            isOpen: true,
            title: "Confirmar rejeição do documento",
            description: "O estudante verá o documento como rejeitado e precisará enviar um novo arquivo.",
            detailText: "Ana Beatriz Ferreira — Declaração de vínculo",
            confirmLabel: "Confirmar Rejeição",
            cancelLabel: "Cancelar",
            tone: "danger",
            onConfirm: () => {},
            onCancel: () => {},
        })
    );

    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);

    const labelledBy = /aria-labelledby="([^"]+)"/.exec(html);
    assert.ok(labelledBy, "Expected aria-labelledby on ConfirmActionModal");
    assert.match(
        html,
        new RegExp(`id="${labelledBy[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>Confirmar rejeição do documento<`)
    );

    const describedBy = /aria-describedby="([^"]+)"/.exec(html);
    assert.ok(describedBy, "Expected aria-describedby on ConfirmActionModal");
    assert.match(
        html,
        new RegExp(`id="${describedBy[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`)
    );

    assert.match(html, /z-100/);
    assert.match(html, /overflow-y-auto/);
    assert.match(html, /bg-red-700/);
    assert.match(html, /min-h-11/);
    assert.ok(html.includes("Ana Beatriz Ferreira — Declaração de vínculo"));
    assert.ok(html.includes("Cancelar"));
    assert.ok(html.includes("Confirmar Rejeição"));
});

test("ConfirmActionModal disables buttons and shows processingLabel while processing", () => {
    const html = renderToStaticMarkup(
        React.createElement(ConfirmActionModal, {
            isOpen: true,
            title: "Confirmar rejeição",
            description: "Confirme a ação.",
            confirmLabel: "Confirmar Rejeição",
            processingLabel: "Rejeitando...",
            isProcessing: true,
            onConfirm: () => {},
            onCancel: () => {},
        })
    );

    assert.equal((html.match(/disabled=""/g) ?? []).length, 2);
    assert.ok(html.includes("Rejeitando..."));
});

test("ConfirmActionModal renders optional rejection reason textarea with maxLength and counter", () => {
    const html = renderToStaticMarkup(
        React.createElement(ConfirmActionModal, {
            isOpen: true,
            title: "Confirmar rejeição do documento",
            description: "O estudante verá o documento como rejeitado.",
            confirmLabel: "Confirmar Rejeição",
            reasonLabel: "Motivo da rejeição (opcional)",
            reasonPlaceholder: "Ex.: Foto borrada",
            reasonValue: "Foto borrada",
            reasonMaxLength: 500,
            onReasonChange: () => {},
            onConfirm: () => {},
            onCancel: () => {},
        })
    );

    assert.match(html, /<textarea[^>]*maxLength="500"/);
    assert.ok(html.includes("Motivo da rejeição (opcional)"));
    assert.ok(html.includes("12/500"));
});

test("ConfirmActionModal traps Tab focus and guards Escape/backdrop close while processing", () => {
    const source = fs.readFileSync("components/ConfirmActionModal.tsx", "utf8");
    assert.match(source, /event\.key === "Tab"/);
    assert.match(source, /!isProcessingRef\.current/);
    assert.match(source, /if \(!isProcessing\)/);
    assert.match(source, /isConnected/);
});

const AdminDashboardViewModule = await jiti.import("../components/AdminDashboardView.tsx");
const { AdminDashboardView } = AdminDashboardViewModule;
const AdminPageModule = await jiti.import("../app/admin/page.tsx");
const AdminPage = AdminPageModule.default ?? AdminPageModule;

const makeAdminViewProps = (overrides = {}) => ({
    documents: INITIAL_ADMIN_DOCUMENTS,
    demandRows: INSTITUTION_SHIFT_DEMAND,
    statusFilter: "PENDENTE",
    searchQuery: "",
    tripsCount: 4,
    isTripsLoading: false,
    tripsError: null,
    processingDocumentId: null,
    pendingRejection: null,
    feedback: null,
    onStatusFilterChange: () => {},
    onSearchQueryChange: () => {},
    onClearFilters: () => {},
    onApproveDocument: () => {},
    onRequestReject: () => {},
    onConfirmReject: () => {},
    onCancelReject: () => {},
    onDismissFeedback: () => {},
    onRetryTrips: () => {},
    ...overrides,
});

test("AdminPage initial SSR renders Painel da Secretaria, loading state, safe links, Em breve card, default Pendentes filter, demand footer, and zero jargon", () => {
    const html = renderToStaticMarkup(React.createElement(AdminPage));

    assert.match(html, /<h1[^>]*>Painel da Secretaria<\/h1>/);
    assert.match(html, /role="status"/);
    assert.match(html, /<a[^>]*href="\/admin\/trips\/new"[^>]*>[\s\S]*?Nova Viagem[\s\S]*?<\/a>/);
    assert.doesNotMatch(html, /\+\s*Nova Viagem/);
    assert.doesNotMatch(html, /href="admin\//);
    assert.match(html, /<article[^>]*aria-disabled="true"[^>]*>[\s\S]*?Cadastro de Estudantes[\s\S]*?Em breve[\s\S]*?<\/article>/);
    assert.match(html, /aria-pressed="true"[^>]*>[\s\S]*?Pendentes/);
    assert.match(html, /Demanda por Instituição e Turno/);
    assert.match(html, /<tfoot/);
    assert.doesNotMatch(html, /dark:text-status-rejected|dark:text-status-approved/);
    assert.match(html, /hover:text-brand-accent/);

    const visibleText = stripHtmlTags(html);
    assert.doesNotMatch(visibleText, /universit|faculdade/i);
    assert.doesNotMatch(visibleText, /\b(crud|payload|status|dashboard)\b/i);
});

test("AdminDashboardView renders trips error fallback, empty pending message, reject confirmation modal, unsafe URL guard, and feedback roles", () => {
    const tripsErrorHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                tripsCount: null,
                tripsError: "Não foi possível carregar as viagens.",
            })
        )
    );
    assert.ok(tripsErrorHtml.includes("—"));
    assert.ok(tripsErrorHtml.includes("Tentar novamente"));

    const emptyPendingHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                documents: [],
                statusFilter: "PENDENTE",
            })
        )
    );
    assert.ok(
        emptyPendingHtml.includes("Tudo em dia! Não há documentos aguardando análise no momento.")
    );

    const pendingItem = INITIAL_ADMIN_DOCUMENTS[0];
    const modalOpenHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({ pendingRejection: pendingItem })
        )
    );
    assert.match(modalOpenHtml, /role="dialog"/);
    assert.ok(modalOpenHtml.includes(pendingItem.studentName));
    assert.ok(modalOpenHtml.includes(pendingItem.documentTypeLabel));
    assert.ok(modalOpenHtml.includes("Confirmar Rejeição"));
    assert.ok(modalOpenHtml.includes("Cancelar"));

    const unsafeUrlHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                documents: [{ ...pendingItem, filePath: "javascript:alert(1)" }],
            })
        )
    );
    assert.doesNotMatch(unsafeUrlHtml, /href="javascript:/i);

    const errorBannerHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                feedback: { tone: "error", message: "Não foi possível concluir a ação. Tente novamente." },
            })
        )
    );
    assert.match(errorBannerHtml, /role="alert"/);
    assert.ok(errorBannerHtml.includes("Não foi possível concluir a ação. Tente novamente."));

    const warningBannerHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                feedback: {
                    tone: "warning",
                    message: "Servidor indisponível no momento: alteração aplicada apenas no modo de demonstração.",
                },
            })
        )
    );
    assert.match(warningBannerHtml, /role="status"/);

    const loadingDocsHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                isDocumentsLoading: true,
            })
        )
    );
    assert.match(loadingDocsHtml, /role="status"/);

    const docsErrorHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                documentsError: "Não foi possível carregar os documentos pendentes.",
                onRetryDocuments: () => {},
            })
        )
    );
    assert.match(docsErrorHtml, /role="alert"/);
    assert.ok(docsErrorHtml.includes("Não foi possível carregar os documentos pendentes."));
    assert.ok(docsErrorHtml.includes("Tentar novamente"));

    const liveItem = {
        id: 9,
        studentId: 4,
        studentName: "Estudante #4",
        documentTypeLabel: "RG ou CPF",
        submittedAt: "29/12/2026 10:05",
        fileName: "rg.pdf",
        filePath: "http://localhost:8080/documents/9/file",
        status: "PENDENTE",
        otherRequiredDocsApproved: false,
        source: "api",
    };
    const rejectionReasonModalHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                documents: [liveItem],
                pendingRejection: liveItem,
                rejectionReason: "Documento ilegível",
                onRejectionReasonChange: () => {},
            })
        )
    );
    assert.match(rejectionReasonModalHtml, /role="dialog"/);
    assert.match(rejectionReasonModalHtml, /<textarea[^>]*maxLength="500"/);
    assert.ok(rejectionReasonModalHtml.includes("Documento ilegível"));
    assert.ok(rejectionReasonModalHtml.includes("18/500"));
});

test("app/admin/page.tsx fetches live pending documents, calls approve/reject with rejectionReason, uses parseApiError and processingRef", () => {
    const source = fs.readFileSync("app/admin/page.tsx", "utf8");
    assert.match(source, /readTrips/);
    assert.match(source, /getPendingDocuments/);
    assert.match(source, /approveDocument/);
    assert.match(source, /rejectDocument\(target\.id,\s*rejectionReason\)/);
    assert.match(source, /parseApiError/);
    assert.match(source, /processingRef/);
    assert.match(source, /if \(processingRef\.current\)/);
    assert.doesNotMatch(source, /INITIAL_ADMIN_DOCUMENTS/);
    assert.doesNotMatch(source, /setTimeout/);
    assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/);
    assert.doesNotMatch(source, /universit|faculdade/i);
});

test("AdminDashboardView disables all row action buttons while any document decision is in flight", () => {
    const busyHtml = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                processingDocumentId: INITIAL_ADMIN_DOCUMENTS[0].id,
            })
        )
    );
    // 3 pending rows across desktop + mobile (2x each = 6 Approve + 6 Reject buttons = 12 disabled)
    assert.equal((busyHtml.match(/disabled=""/g) ?? []).length, 12);
    assert.ok(busyHtml.includes("Aprovando..."));
});

test("TripsGrid supports hideCreateButton to prevent duplicate Nova Viagem button", () => {
    const source = fs.readFileSync("components/TripsGrid.tsx", "utf8");
    assert.match(source, /hideCreateButton\?:\s*boolean/);
    assert.match(source, /isAdmin && !hideCreateButton/);
});

test("TripForm fixes error bindings, removes unused router/effect, and supports isSubmitting state", async () => {
    const source = fs.readFileSync("components/TripForm.tsx", "utf8");
    assert.match(source, /isSubmitting\?:\s*boolean/);
    assert.doesNotMatch(source, /useRouter/);
    assert.doesNotMatch(source, /useEffect/);
    assert.match(source, /min-h-11/);
    assert.doesNotMatch(source, /text-danger/);
    assert.match(source, /text-red-700 dark:text-red-300/);
    assert.match(source, /aria-invalid=/);
    assert.match(source, /aria-describedby=/);

    const departureSection = source.slice(
        source.indexOf('htmlFor="departure_time"'),
        source.indexOf('htmlFor="type"')
    );
    assert.match(departureSection, /errors\.departureTime/);
    assert.doesNotMatch(departureSection, /errors\.origin/);

    const typeSection = source.slice(
        source.indexOf('htmlFor="type"'),
        source.indexOf('htmlFor="details"')
    );
    assert.match(typeSection, /errors\.type/);
    assert.doesNotMatch(typeSection, /errors\.origin/);

    const TripFormModule = await jiti.import("../components/TripForm.tsx");
    const TripForm = TripFormModule.default ?? TripFormModule;

    const submittingHtml = renderToStaticMarkup(
        React.createElement(TripForm, { isSubmitting: true })
    );
    assert.match(submittingHtml, /<button[^>]*disabled=""[^>]*>[\s\S]*?Salvando\.\.\./);

    const createHtml = renderToStaticMarkup(React.createElement(TripForm));
    assert.ok(createHtml.includes("Cadastrar Viagem"));

    const editHtml = renderToStaticMarkup(
        React.createElement(TripForm, {
            trip: {
                id: 7,
                origin: "Centro",
                destination: "Campus",
                departureTime: "2026-05-10T07:30",
                type: "PREFEITURA",
                details: "Saída da praça",
            },
        })
    );
    assert.ok(editHtml.includes("Salvar Alterações"));
    assert.match(editHtml, /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Salvar Alterações<\/button>/);
    assert.ok(editHtml.includes("Nenhuma alteração realizada"));
    assert.doesNotMatch(createHtml, /disabled=""/);
    assert.ok(!createHtml.includes("Nenhuma alteração realizada"));

    const { hasTripChanges } = TripFormModule;
    assert.equal(typeof hasTripChanges, "function");
    const baseTrip = {
        id: 7,
        origin: "Centro",
        destination: "Campus",
        departureTime: "2026-05-10T07:30:00",
        type: "PREFEITURA",
        details: undefined,
    };
    assert.equal(
        hasTripChanges(baseTrip, {
            origin: "  Centro  ",
            destination: "Campus",
            departureTime: "2026-05-10T07:30",
            type: "PREFEITURA",
            details: "",
        }),
        false
    );
    assert.equal(
        hasTripChanges(baseTrip, {
            origin: "Centro",
            destination: "Macaíba",
            departureTime: "2026-05-10T07:30",
            type: "PREFEITURA",
            details: "",
        }),
        true
    );

    const editPageSource = fs.readFileSync("app/admin/trips/[id]/edit/page.tsx", "utf8");
    assert.match(editPageSource, /hasTripChanges/);
});

test("all /admin/trips/** pages use breadcrumbs to /admin, avoid duplicate BackButton, and avoid jargon", () => {
    const pages = [
        "app/admin/trips/page.tsx",
        "app/admin/trips/new/page.tsx",
        "app/admin/trips/[id]/page.tsx",
        "app/admin/trips/[id]/edit/page.tsx",
    ];

    for (const file of pages) {
        const source = fs.readFileSync(file, "utf8");
        assert.match(source, /aria-label="Navegação estrutural"/, `${file} missing breadcrumb`);
        assert.match(source, /href="\/admin"/, `${file} missing /admin link`);
        assert.doesNotMatch(source, /BackButton/, `${file} must not duplicate global BackButton`);
        const withoutClassTokens = source
            .replace(/className="[^"]*"/g, "")
            .replace(/className=\{`[^`]*`\}/g, "");
        assert.doesNotMatch(withoutClassTokens, /universit|faculdade/i, `${file} contains restricted term`);
        assert.doesNotMatch(withoutClassTokens, /\b(crud|payload|status|dashboard)\b/i, `${file} contains jargon`);
    }

    const listSource = fs.readFileSync("app/admin/trips/page.tsx", "utf8");
    assert.match(listSource, /hideCreateButton=\{true\}/);
    assert.match(listSource, /href="\/admin\/trips\/new"/);
    assert.doesNotMatch(listSource, /\+\s*Nova Viagem/);

    const newSource = fs.readFileSync("app/admin/trips/new/page.tsx", "utf8");
    assert.match(newSource, /try\s*\{[\s\S]*?createTrip/);
    assert.match(newSource, /catch/);
    assert.match(newSource, /finally/);
    assert.match(newSource, /isSubmitting/);
    assert.match(newSource, /role="alert"/);

    const detailSource = fs.readFileSync("app/admin/trips/[id]/page.tsx", "utf8");
    assert.match(detailSource, /isInvalidId/);
    assert.match(detailSource, /Editar Viagem/);
    assert.match(detailSource, /<svg/);
    assert.match(detailSource, /min-h-11/);

    const editSource = fs.readFileSync("app/admin/trips/[id]/edit/page.tsx", "utf8");
    assert.match(editSource, /isInvalidId/);
    assert.match(editSource, /<LoadingSpinner/);
    assert.match(editSource, /try\s*\{[\s\S]*?updateTrip/);
    assert.match(editSource, /catch/);
    assert.match(editSource, /finally/);
    assert.match(editSource, /isSubmitting/);
    assert.match(editSource, /role="alert"/);
});

const AdminTripsPageModule = await jiti.import("../app/admin/trips/page.tsx");
const AdminTripsPage = AdminTripsPageModule.default ?? AdminTripsPageModule;
const AdminNewTripPageModule = await jiti.import("../app/admin/trips/new/page.tsx");
const AdminNewTripPage = AdminNewTripPageModule.default ?? AdminNewTripPageModule;
const AdminTripDetailPageModule = await jiti.import("../app/admin/trips/[id]/page.tsx");
const AdminTripDetailPage = AdminTripDetailPageModule.default ?? AdminTripDetailPageModule;
const AdminEditTripPageModule = await jiti.import("../app/admin/trips/[id]/edit/page.tsx");
const AdminEditTripPage = AdminEditTripPageModule.default ?? AdminEditTripPageModule;

test("AdminTripsPage renders breadcrumbs, heading, SearchInput, and a single Nova Viagem link", () => {
    const html = renderWithNavigation(React.createElement(AdminTripsPage), {
        pathname: "/admin/trips",
    });

    assert.match(html, /<nav[^>]*aria-label="Navegação estrutural"[^>]*>[\s\S]*?href="\/admin"/);
    assert.match(html, /<h1[^>]*>Gerenciar Viagens<\/h1>/);
    assert.match(html, /placeholder="Pesquisar viagens"/);
    assert.match(html, /<a[^>]*href="\/admin\/trips\/new"[^>]*>[\s\S]*?Nova Viagem[\s\S]*?<\/a>/);
    assert.equal((html.match(/Nova Viagem/g) ?? []).length, 1);
});

test("AdminNewTripPage renders breadcrumbs, heading, all 5 TripForm fields, and Cadastrar Viagem CTA", () => {
    const html = renderWithNavigation(React.createElement(AdminNewTripPage), {
        pathname: "/admin/trips/new",
    });

    assert.match(html, /<nav[^>]*aria-label="Navegação estrutural"[^>]*>[\s\S]*?href="\/admin"[\s\S]*?href="\/admin\/trips"/);
    assert.match(html, /<h1[^>]*>Cadastrar Nova Viagem<\/h1>/);
    assert.ok(html.includes("Origem"));
    assert.ok(html.includes("Destino"));
    assert.ok(html.includes("Horário de saída"));
    assert.ok(html.includes("Tipo"));
    assert.ok(html.includes("Detalhes"));
    assert.ok(html.includes("Cadastrar Viagem"));
});

test("AdminTripDetailPage renders details + Editar Viagem link for valid id and alert card for invalid id", () => {
    const validHtml = renderWithNavigation(React.createElement(AdminTripDetailPage), {
        pathname: "/admin/trips/15",
        params: { id: "15" },
    });

    assert.match(validHtml, /<h1[^>]*>Detalhes da Viagem<\/h1>/);
    assert.match(validHtml, /<a[^>]*href="\/admin\/trips\/15\/edit"[^>]*>[\s\S]*?Editar Viagem[\s\S]*?<\/a>/);
    assert.ok(validHtml.includes("Origem:"));
    assert.ok(validHtml.includes("Destino:"));

    const invalidHtml = renderWithNavigation(React.createElement(AdminTripDetailPage), {
        pathname: "/admin/trips/invalido",
        params: { id: "invalido" },
    });

    assert.match(invalidHtml, /role="alert"/);
    assert.match(invalidHtml, /<h1[^>]*>Viagem inválida<\/h1>/);
    assert.match(invalidHtml, /<a[^>]*href="\/admin\/trips"[^>]*>Voltar para Viagens<\/a>/);
});

test("AdminEditTripPage renders LoadingSpinner for valid id and alert card without retry for invalid id", () => {
    const validHtml = renderWithNavigation(React.createElement(AdminEditTripPage), {
        pathname: "/admin/trips/15/edit",
        params: { id: "15" },
    });

    assert.match(validHtml, /<nav[^>]*aria-label="Navegação estrutural"[^>]*>[\s\S]*?href="\/admin"[\s\S]*?href="\/admin\/trips"/);
    assert.match(validHtml, /role="status"/);

    const invalidHtml = renderWithNavigation(React.createElement(AdminEditTripPage), {
        pathname: "/admin/trips/-3/edit",
        params: { id: "-3" },
    });

    assert.match(invalidHtml, /role="alert"/);
    assert.match(invalidHtml, /<h1[^>]*>Erro ao abrir viagem<\/h1>/);
    assert.ok(invalidHtml.includes("O identificador informado para esta viagem não é válido."));
    assert.match(invalidHtml, /<a[^>]*href="\/admin\/trips"[^>]*>Voltar para Viagens<\/a>/);
    assert.ok(!invalidHtml.includes("Tentar novamente"));
});

test("AdminDashboardView in isLivePendingOnly mode renders em-dash KPIs instead of 0 and hides Aprovados/Rejeitados filters", () => {
    const liveItem = {
        id: 9,
        studentId: 4,
        studentName: "Estudante #4",
        documentTypeLabel: "RG ou CPF",
        submittedAt: "29/12/2026 10:05",
        fileName: "rg.pdf",
        filePath: "http://localhost:8080/documents/9/file",
        status: "PENDENTE",
        otherRequiredDocsApproved: false,
        source: "api",
    };

    const html = renderToStaticMarkup(
        React.createElement(
            AdminDashboardView,
            makeAdminViewProps({
                documents: [liveItem],
                isLivePendingOnly: true,
            })
        )
    );

    assert.match(
        html,
        /Estudantes com Passe Ativo[\s\S]*?<p[^>]*>—<\/p>[\s\S]*?Disponível em breve/
    );
    assert.match(
        html,
        /Aguardando Reenvio[\s\S]*?<p[^>]*>—<\/p>[\s\S]*?Disponível em breve/
    );
    assert.ok(html.includes("Pendentes"));
    assert.ok(html.includes("Todos"));
    assert.ok(!html.includes("Aprovados"));
    assert.ok(!html.includes("Rejeitados"));
});

test("app/admin/page.tsx preserves rejectionReason on failed rejectDocument and passes isLivePendingOnly", () => {
    const source = fs.readFileSync("app/admin/page.tsx", "utf8");
    assert.match(source, /isLivePendingOnly=\{true\}/);

    const catchBlockMatch = source.match(
        /const handleConfirmReject[\s\S]*?catch \(error\) \{([\s\S]*?)\} finally/
    );
    assert.ok(catchBlockMatch, "Expected handleConfirmReject catch block");
    assert.doesNotMatch(catchBlockMatch[1], /setPendingRejection\(null\)/);
    assert.doesNotMatch(catchBlockMatch[1], /setRejectionReason\(""\)/);
});
