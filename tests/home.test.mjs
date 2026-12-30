import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createJiti } from "jiti";

globalThis.React = React;

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const {
    HOME_STUDENT_PROFILE,
    MUNICIPAL_NOTICES,
    SHIFT_LABELS,
    SHIFT_FILTER_OPTIONS,
    computePassEligibility,
    getTripShift,
    selectMunicipalTrips,
    filterTripsByShift,
    formatTripDeparture,
    generateQrMatrix,
} = await jiti.import("../lib/home.ts");

const makeDoc = (id, type, status) => ({
    id,
    userId: 1,
    type,
    fileName: `${type.toLowerCase()}.pdf`,
    filePath: `https://example.com/${id}.pdf`,
    status,
});

const makeTrip = (id, type, departureTime) => ({
    id,
    origin: "Centro",
    destination: "Campus",
    departureTime,
    type,
    details: "Saída em frente à praça",
});

test("computePassEligibility reports MISSING when no documents are uploaded", () => {
    const result = computePassEligibility([]);
    assert.equal(result.state, "MISSING");
    assert.equal(result.tone, "pending");
    assert.equal(result.totalRequired, 3);
    assert.equal(result.approvedCount, 0);
    assert.equal(result.pendingCount, 0);
    assert.equal(result.rejectedCount, 0);
    assert.equal(result.missingCount, 3);
    assert.equal(result.progressPercent, 0);
    assert.equal(result.badgeLabel, "Cadastro em Andamento");
    assert.equal(result.ctaLabel, "Gerenciar Documentos");
    assert.equal(result.quickActionBadge, "3 pendentes");
});

test("computePassEligibility reports MISSING when mix of uploaded and missing documents exist", () => {
    const result = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "PENDENTE"),
    ]);
    assert.equal(result.state, "MISSING");
    assert.equal(result.tone, "pending");
    assert.equal(result.approvedCount, 1);
    assert.equal(result.pendingCount, 1);
    assert.equal(result.missingCount, 1);
    assert.equal(result.progressPercent, 33);
    assert.equal(result.badgeLabel, "Cadastro em Andamento");
    assert.equal(result.quickActionBadge, "1 pendente de envio");
});

test("computePassEligibility reports PENDING_REVIEW when all 3 required documents are uploaded with at least one PENDENTE", () => {
    const result = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "PENDENTE"),
    ]);
    assert.equal(result.state, "PENDING_REVIEW");
    assert.equal(result.tone, "pending");
    assert.equal(result.approvedCount, 2);
    assert.equal(result.pendingCount, 1);
    assert.equal(result.missingCount, 0);
    assert.equal(result.progressPercent, 67);
    assert.equal(result.badgeLabel, "Documentos em Análise");
    assert.equal(result.ctaLabel, "Gerenciar Documentos");
    assert.equal(result.quickActionBadge, "1 em análise");
});

test("computePassEligibility reports REJECTED when any required document is REJEITADO or REPROVADO", () => {
    const result = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "REPROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "PENDENTE"),
    ]);
    assert.equal(result.state, "REJECTED");
    assert.equal(result.tone, "rejected");
    assert.equal(result.rejectedCount, 1);
    assert.equal(result.badgeLabel, "Ação Necessária");
    assert.equal(result.ctaLabel, "Corrigir Documentos");
    assert.equal(result.quickActionBadge, "1 rejeitado");
});

test("computePassEligibility reports APPROVED when all 3 required documents are APROVADO", () => {
    const result = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "APROVADO"),
    ]);
    assert.equal(result.state, "APPROVED");
    assert.equal(result.tone, "approved");
    assert.equal(result.approvedCount, 3);
    assert.equal(result.progressPercent, 100);
    assert.equal(result.badgeLabel, "Carteirinha Estudantil Liberada");
    assert.equal(result.ctaLabel, "Ver Carteirinha Digital");
    assert.equal(result.quickActionBadge, "3/3 aprovados");
});

test("computePassEligibility isolates OUTROS documents from required pass eligibility", () => {
    const pendingWithApprovedOther = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "PENDENTE"),
        makeDoc(4, "OUTROS", "APROVADO"),
    ]);
    assert.equal(pendingWithApprovedOther.approvedCount, 2);
    assert.equal(pendingWithApprovedOther.state, "PENDING_REVIEW");

    const approvedWithRejectedOther = computePassEligibility([
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "APROVADO"),
        makeDoc(4, "OUTROS", "REJEITADO"),
    ]);
    assert.equal(approvedWithRejectedOther.state, "APPROVED");
    assert.equal(approvedWithRejectedOther.rejectedCount, 0);
});

test("getTripShift parses local hour directly without timezone drift", () => {
    assert.equal(getTripShift("2026-05-10T06:30:00"), "MORNING");
    assert.equal(getTripShift("2026-05-10T10:59:59"), "MORNING");
    assert.equal(getTripShift("2026-05-10T11:00:00"), "AFTERNOON");
    assert.equal(getTripShift("2026-05-10T16:45:00"), "AFTERNOON");
    assert.equal(getTripShift("2026-05-10T17:00:00"), "EVENING");
    assert.equal(getTripShift("2026-05-10T22:15:00"), "EVENING");
    assert.equal(getTripShift("2026-05-10T25:00:00"), null);
    assert.equal(getTripShift("invalid"), null);
});

test("selectMunicipalTrips prioritizes PREFEITURA and excludes EMPRESA from fallback", () => {
    const mixed = [
        makeTrip(1, "prefeitura", "2026-05-10T07:00:00"),
        makeTrip(2, "EMPRESA", "2026-05-10T09:00:00"),
        makeTrip(3, "PREFEITURA", "2026-05-10T18:30:00"),
        makeTrip(4, "", "2026-05-10T13:00:00"),
    ];
    assert.deepEqual(
        selectMunicipalTrips(mixed).map((t) => t.id),
        [1, 3]
    );

    const untypedAndCommercial = [
        makeTrip(10, "EMPRESA", "2026-05-10T08:00:00"),
        makeTrip(11, "", "2026-05-10T14:00:00"),
    ];
    assert.deepEqual(
        selectMunicipalTrips(untypedAndCommercial).map((t) => t.id),
        [11]
    );

    const commercialOnly = [
        makeTrip(20, "EMPRESA", "2026-05-10T08:00:00"),
        makeTrip(21, "empresa", "2026-05-10T19:00:00"),
    ];
    assert.deepEqual(selectMunicipalTrips(commercialOnly), []);
});

test("filterTripsByShift filters accurately by ALL, MORNING, AFTERNOON, and EVENING", () => {
    const trips = [
        makeTrip(1, "PREFEITURA", "2026-05-10T07:00:00"),
        makeTrip(2, "PREFEITURA", "2026-05-10T13:30:00"),
        makeTrip(3, "PREFEITURA", "2026-05-10T19:00:00"),
    ];
    assert.deepEqual(filterTripsByShift(trips, "ALL").map((t) => t.id), [1, 2, 3]);
    assert.deepEqual(filterTripsByShift(trips, "MORNING").map((t) => t.id), [1]);
    assert.deepEqual(filterTripsByShift(trips, "AFTERNOON").map((t) => t.id), [2]);
    assert.deepEqual(filterTripsByShift(trips, "EVENING").map((t) => t.id), [3]);
    assert.deepEqual(
        SHIFT_FILTER_OPTIONS.map((o) => o.label),
        ["Todos", "Manhã", "Tarde", "Noite"]
    );
    assert.equal(SHIFT_LABELS.MORNING, "Manhã");
    assert.equal(SHIFT_LABELS.AFTERNOON, "Tarde");
    assert.equal(SHIFT_LABELS.EVENING, "Noite");
});

test("formatTripDeparture formats valid local date/time and rejects impossible dates", () => {
    const formatted = formatTripDeparture("2026-05-10T07:30:00");
    assert.match(formatted, /10\/05\/2026/);
    assert.match(formatted, /07:30/);
    assert.equal(formatTripDeparture("2026-02-31T07:30:00"), "Horário a confirmar");
    assert.equal(formatTripDeparture("invalid"), "Horário a confirmar");
});

test("generateQrMatrix produces deterministic 21x21 matrix with intact 7x7 finder corners", () => {
    const a = generateQrMatrix("BP-2026-0001-OK");
    const b = generateQrMatrix("BP-2026-0001-OK");
    const c = generateQrMatrix("BP-2026-9999-ZZ");

    assert.equal(a.length, 21);
    for (const row of a) {
        assert.equal(row.length, 21);
        for (const cell of row) {
            assert.equal(typeof cell, "boolean");
        }
    }
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);

    const checkFinder = (startRow, startCol) => {
        for (let dr = 0; dr < 7; dr++) {
            for (let dc = 0; dc < 7; dc++) {
                const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                const isInnerCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                const expected = isOuter || isInnerCenter;
                assert.equal(
                    a[startRow + dr][startCol + dc],
                    expected,
                    `Finder mismatch at (${startRow + dr}, ${startCol + dc})`
                );
            }
        }
    };

    checkFinder(0, 0);
    checkFinder(0, 14);
    checkFinder(14, 0);
});

test("HOME_STUDENT_PROFILE and MUNICIPAL_NOTICES contain no restricted terminology", () => {
    const serialized = JSON.stringify({ HOME_STUDENT_PROFILE, MUNICIPAL_NOTICES });
    assert.doesNotMatch(serialized, /universit|faculdade/i);
    assert.equal(MUNICIPAL_NOTICES.length, 3);
});

const DigitalPassModalModule = await jiti.import("../components/DigitalPassModal.tsx");
const DigitalPassModal = DigitalPassModalModule.default ?? DigitalPassModalModule;

test("DigitalPassModal renders empty string when closed", () => {
    const html = renderToStaticMarkup(
        React.createElement(DigitalPassModal, {
            isOpen: false,
            onClose: () => {},
            profile: HOME_STUDENT_PROFILE,
        })
    );
    assert.equal(html, "");
});

test("DigitalPassModal renders accessible dialog, metadata, white-quiet-zone QR SVG, and boarding note", () => {
    const html = renderToStaticMarkup(
        React.createElement(DigitalPassModal, {
            isOpen: true,
            onClose: () => {},
            profile: HOME_STUDENT_PROFILE,
        })
    );

    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);

    const labelledByMatch = /aria-labelledby="([^"]+)"/.exec(html);
    assert.ok(labelledByMatch, "Expected aria-labelledby attribute on dialog");
    const headingId = labelledByMatch[1];
    assert.match(
        html,
        new RegExp(`<h2[^>]*id="${headingId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>Carteirinha Estudantil Digital<\\/h2>`)
    );

    assert.match(html, /Ativa/);
    assert.match(html, /text-heading/);
    assert.doesNotMatch(html, /dark:text-status-approved/);
    assert.match(html, /z-100/);
    assert.match(html, /overflow-y-auto/);
    assert.match(html, /QR Code ilustrativo \(modo demonstração\)/);
    assert.match(html, /aria-label="Fechar carteirinha digital"/);

    assert.ok(html.includes(HOME_STUDENT_PROFILE.name));
    assert.ok(html.includes(HOME_STUDENT_PROFILE.institution));
    assert.ok(html.includes(HOME_STUDENT_PROFILE.shift));
    assert.ok(html.includes(HOME_STUDENT_PROFILE.validity));
    assert.ok(html.includes(HOME_STUDENT_PROFILE.registrationCode));
    assert.ok(html.includes(HOME_STUDENT_PROFILE.verificationCode));

    assert.match(html, /bg-white[^>]*>[\s\S]*?<svg[^>]*viewBox="0 0 21 21"/);
    assert.match(html, /fill="#0F172A"/);
    assert.match(html, /Não há reserva de assento/);
    assert.doesNotMatch(html, /universit|faculdade/i);
});

const HomePageModule = await jiti.import("../app/home/page.tsx");
const HomePage = HomePageModule.default ?? HomePageModule;
const { HomeDashboardView } = HomePageModule;

const makeDashboardProps = (overrides = {}) => ({
    documents: [],
    isDocsLoading: false,
    docsError: null,
    trips: [],
    isTripsLoading: false,
    tripsError: null,
    selectedShift: "ALL",
    isPassModalOpen: false,
    onSelectShift: () => {},
    onOpenPassModal: () => {},
    onClosePassModal: () => {},
    onRetryDocuments: () => {},
    onRetryTrips: () => {},
    ...overrides,
});

test("HomePage initial SSR renders greeting, quick links, shift filters, notices, and loading spinners", () => {
    const html = renderToStaticMarkup(React.createElement(HomePage));

    assert.match(html, /<h1[\s>]/);
    assert.ok(html.includes(`Olá, ${HOME_STUDENT_PROFILE.name}`));
    assert.match(html, /href="\/documents"/);
    assert.match(html, /href="\/trips"/);
    assert.match(html, /href="\/user"/);
    assert.match(html, /aria-pressed="true"[^>]*>Todos</);
    assert.match(html, /aria-pressed="false"[^>]*>Manhã</);
    assert.match(html, /aria-pressed="false"[^>]*>Tarde</);
    assert.match(html, /aria-pressed="false"[^>]*>Noite</);
    assert.match(html, /Avisos da Secretaria/);
    assert.match(html, /role="status"/);

    for (const notice of MUNICIPAL_NOTICES) {
        assert.ok(html.includes(notice.title), `Missing notice title: ${notice.title}`);
    }
    assert.doesNotMatch(html, /universit|faculdade/i);
});

test("HomeDashboardView renders APPROVED pass card, modal trigger, and open DigitalPassModal", () => {
    const approvedDocs = [
        makeDoc(1, "RG", "APROVADO"),
        makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
        makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "APROVADO"),
    ];
    const closedHtml = renderToStaticMarkup(
        React.createElement(HomeDashboardView, makeDashboardProps({ documents: approvedDocs }))
    );

    assert.match(closedHtml, /Carteirinha Estudantil Liberada/);
    assert.match(closedHtml, /role="progressbar"/);
    assert.match(closedHtml, /aria-valuenow="3"/);
    assert.match(closedHtml, /<button[^>]*>Ver Carteirinha Digital<\/button>/);
    assert.match(closedHtml, /3\/3 aprovados/);
    assert.doesNotMatch(closedHtml, /role="dialog"/);

    const openHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ documents: approvedDocs, isPassModalOpen: true })
        )
    );
    assert.match(openHtml, /role="dialog"/);
});

test("HomeDashboardView renders REJECTED and MISSING/PENDING_REVIEW actions pointing to /documents", () => {
    const rejectedHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({
                documents: [makeDoc(1, "RG", "REJEITADO")],
            })
        )
    );
    assert.match(rejectedHtml, /Ação Necessária/);
    assert.match(rejectedHtml, /<a[^>]*href="\/documents"[^>]*>Corrigir Documentos<\/a>/);
    assert.match(rejectedHtml, /1 rejeitado/);

    const missingHtml = renderToStaticMarkup(
        React.createElement(HomeDashboardView, makeDashboardProps({ documents: [] }))
    );
    assert.match(missingHtml, /Cadastro em Andamento/);
    assert.match(missingHtml, /<a[^>]*href="\/documents"[^>]*>Gerenciar Documentos<\/a>/);

    const pendingHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({
                documents: [
                    makeDoc(1, "RG", "APROVADO"),
                    makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
                    makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "PENDENTE"),
                ],
            })
        )
    );
    assert.match(pendingHtml, /Documentos em Análise/);
    assert.match(pendingHtml, /<a[^>]*href="\/documents"[^>]*>Gerenciar Documentos<\/a>/);
});

test("HomeDashboardView handles partial API failures independently without hiding healthy sections", () => {
    const sampleTrips = [makeTrip(10, "PREFEITURA", "2026-05-10T07:30:00")];
    const docsFailedHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({
                docsError: "Não foi possível carregar seus documentos.",
                trips: sampleTrips,
            })
        )
    );
    assert.match(docsFailedHtml, /Não foi possível carregar seus documentos\./);
    assert.match(docsFailedHtml, /Tentar novamente/);
    assert.match(docsFailedHtml, /href="\/trips\/10"/);

    const tripsFailedHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({
                documents: [
                    makeDoc(1, "RG", "APROVADO"),
                    makeDoc(2, "COMPROVANTE_RESIDENCIA", "APROVADO"),
                    makeDoc(3, "DECLARACAO_DA_INSTITUICAO", "APROVADO"),
                ],
                tripsError: "Não foi possível carregar as viagens.",
            })
        )
    );
    assert.match(tripsFailedHtml, /Carteirinha Estudantil Liberada/);
    assert.match(tripsFailedHtml, /Não foi possível carregar as viagens\./);
    assert.match(tripsFailedHtml, /Tentar novamente/);
});

test("HomeDashboardView limits municipal trips to 4, guards undefined IDs, filters by shift, and shows empty state", () => {
    const trips = [
        makeTrip(1, "PREFEITURA", "2026-05-10T07:00:00"),
        makeTrip(2, "PREFEITURA", "2026-05-10T08:00:00"),
        makeTrip(undefined, "PREFEITURA", "2026-05-10T09:00:00"),
        makeTrip(4, "PREFEITURA", "2026-05-10T10:00:00"),
        makeTrip(5, "PREFEITURA", "2026-05-10T11:00:00"),
    ];

    const allHtml = renderToStaticMarkup(
        React.createElement(HomeDashboardView, makeDashboardProps({ trips, selectedShift: "ALL" }))
    );
    assert.match(allHtml, /href="\/trips\/1"/);
    assert.match(allHtml, /href="\/trips\/2"/);
    assert.match(allHtml, /href="\/trips\/4"/);
    assert.doesNotMatch(allHtml, /href="\/trips\/5"/);
    assert.doesNotMatch(allHtml, /href="\/trips\/undefined"/);

    const eveningEmptyHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ trips, selectedShift: "EVENING" })
        )
    );
    assert.match(eveningEmptyHtml, /Nenhuma viagem encontrada para este turno/);
    assert.match(eveningEmptyHtml, /Mostrar todos os turnos/);
});

test("app/home/page.tsx satisfies resilience, typing, and terminology contracts", () => {
    const source = fs.readFileSync("app/home/page.tsx", "utf8");
    assert.match(source, /Promise\.allSettled/);
    assert.match(source, /readDocuments/);
    assert.match(source, /getCurrentUserId/);
    assert.match(source, /readTrips/);
    assert.match(source, /Tentar novamente/);
    assert.match(source, /<DigitalPassModal/);
    assert.match(source, /SHIFT_FILTER_OPTIONS/);
    assert.match(source, /Avisos da Secretaria/);
    assert.match(source, /trip\.id !== undefined/);
    assert.match(source, /hover:text-brand-accent/);
    assert.doesNotMatch(source, /hover:text-brand-strong/);
    assert.doesNotMatch(source, /dark:text-status-rejected|dark:text-status-approved/);
    assert.doesNotMatch(source, /setTimeout/);
    assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/);
    assert.doesNotMatch(source, /universit|faculdade/i);

    const modalSource = fs.readFileSync("components/DigitalPassModal.tsx", "utf8");
    assert.match(modalSource, /event\.key === "Tab"/);
});

test("selectMunicipalTrips sorts chronologically with invalid timestamps last", () => {
    const unsorted = [
        makeTrip(1, "PREFEITURA", "2026-05-10T19:00:00"),
        makeTrip(2, "PREFEITURA", "invalid-date"),
        makeTrip(3, "PREFEITURA", "2026-05-10T07:00:00"),
        makeTrip(4, "PREFEITURA", "2026-05-10T12:30:00"),
    ];
    assert.deepEqual(
        selectMunicipalTrips(unsorted).map((t) => t.id),
        [3, 4, 1, 2]
    );
});

test("DigitalPassModal renders live QRCodeSVG, courseName, formatted validUntil, pulse indicator, and verification link when ATIVA", () => {
    const sampleCode = "qr-demo-123";
    const activeCredential = {
        id: 10,
        userId: 1,
        qrCodeToken: sampleCode,
        status: "ATIVA",
        issuedAt: "2026-01-10T08:00:00Z",
        validUntil: "2026-12-31T23:59:59Z",
    };

    const html = renderToStaticMarkup(
        React.createElement(DigitalPassModal, {
            isOpen: true,
            onClose: () => {},
            profile: {
                ...HOME_STUDENT_PROFILE,
                courseName: "Técnico em Informática",
            },
            credential: activeCredential,
        })
    );

    assert.match(html, /bg-white[^>]*>[\s\S]*?<svg/);
    assert.ok(html.includes("Técnico em Informática"));
    assert.ok(html.includes("31/12/2026"));
    assert.match(html, /animate-pulse/);
    assert.match(html, /Ativa/);
    assert.match(html, /<a[^>]*href="\/verify\/qr-demo-123"[^>]*>Testar validação<\/a>/);
    assert.doesNotMatch(html, /QR Code ilustrativo/);
});

test("DigitalPassModal renders Revogada badge, revocationReason, and omits QR SVG and verification link when REVOGADA", () => {
    const revokedCredential = {
        id: 11,
        userId: 1,
        qrCodeToken: "qr-revoked-456",
        status: "REVOGADA",
        issuedAt: "2026-01-10T08:00:00Z",
        validUntil: "2026-12-31T23:59:59Z",
        revocationReason: "Matrícula trancada junto à instituição.",
    };

    const html = renderToStaticMarkup(
        React.createElement(DigitalPassModal, {
            isOpen: true,
            onClose: () => {},
            profile: {
                ...HOME_STUDENT_PROFILE,
                courseName: "Técnico em Informática",
            },
            credential: revokedCredential,
        })
    );

    assert.match(html, /Revogada/);
    assert.ok(html.includes("Matrícula trancada junto à instituição."));
    assert.doesNotMatch(html, /<div[^>]*bg-white[^>]*>[\s\S]*?<svg/);
    assert.doesNotMatch(html, /Testar validação/);
    assert.doesNotMatch(html, /\/verify\/qr-revoked-456/);
});

test("HomeDashboardView renders Eligibility Checklist when credentialStatus is ineligible", () => {
    const ineligibleStatus = {
        userId: 1,
        eligible: false,
        profileCompleted: false,
        documentRequirements: [
            { type: "RG", status: "APROVADO" },
            {
                type: "COMPROVANTE_RESIDENCIA",
                status: "REJEITADO",
                rejectionReason: "Documento ilegível, envie nova foto.",
            },
            { type: "DECLARACAO_DA_INSTITUICAO", status: "NAO_ENVIADO" },
        ],
        missingRequirements: ["PROFILE", "COMPROVANTE_RESIDENCIA", "DECLARACAO_DA_INSTITUICAO"],
        credential: null,
    };

    const html = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ credentialStatus: ineligibleStatus })
        )
    );

    assert.match(html, /href="\/user"/);
    assert.ok(html.includes("RG ou CPF"));
    assert.ok(html.includes("Comprovante de residência"));
    assert.ok(html.includes("Declaração de vínculo"));
    assert.ok(html.includes("Aprovado"));
    assert.ok(html.includes("Rejeitado"));
    assert.ok(html.includes("Pendente de Envio"));
    assert.ok(html.includes("Documento ilegível, envie nova foto."));
    assert.match(html, /href="\/documents\/new\?type=DECLARACAO_DA_INSTITUICAO"/);
    assert.match(html, /href="\/documents"/);
    assert.doesNotMatch(html, /Ver Carteirinha Digital/);
});

test("HomeDashboardView renders active credential card, modal button, and Testar validação link when ATIVA", () => {
    const qrCodeId = "qr-active-789";
    const activeStatus = {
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
            id: 21,
            userId: 1,
            qrCodeToken: qrCodeId,
            status: "ATIVA",
            issuedAt: "2026-01-10T08:00:00Z",
            validUntil: "2026-12-31T23:59:59Z",
        },
    };

    const html = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ credentialStatus: activeStatus })
        )
    );

    assert.match(html, /Carteirinha Estudantil Liberada/);
    assert.match(html, /<button[^>]*>Ver Carteirinha Digital<\/button>/);
    assert.match(html, /<a[^>]*href="\/verify\/qr-active-789"[^>]*>Testar validação<\/a>/);
});

test("HomeDashboardView renders Carteirinha Revogada, revocationReason, omits active CTA, and links to /documents", () => {
    const revokedStatus = {
        userId: 1,
        eligible: false,
        profileCompleted: true,
        documentRequirements: [
            { type: "RG", status: "APROVADO" },
            { type: "COMPROVANTE_RESIDENCIA", status: "APROVADO" },
            { type: "DECLARACAO_DA_INSTITUICAO", status: "APROVADO" },
        ],
        missingRequirements: [],
        credential: {
            id: 22,
            userId: 1,
            qrCodeToken: "qr-revoked-999",
            status: "REVOGADA",
            issuedAt: "2026-01-10T08:00:00Z",
            validUntil: "2026-12-31T23:59:59Z",
            revocationReason: "Documentação suspensa pela secretaria.",
        },
    };

    const html = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ credentialStatus: revokedStatus })
        )
    );

    assert.match(html, /Carteirinha Revogada/);
    assert.ok(html.includes("Documentação suspensa pela secretaria."));
    assert.doesNotMatch(html, /Ver Carteirinha Digital/);
    assert.doesNotMatch(html, /Testar validação/);
    assert.match(html, /href="\/documents"/);
});

test("app/home/page.tsx satisfies live credential fetching and focus/visibilitychange refresh contracts", () => {
    const source = fs.readFileSync("app/home/page.tsx", "utf8");
    assert.match(source, /getStudentCredentialStatus/);
    assert.match(source, /addEventListener\(\s*["']focus["']/);
    assert.match(source, /removeEventListener\(\s*["']focus["']/);
    assert.match(source, /addEventListener\(\s*["']visibilitychange["']/);
    assert.match(source, /removeEventListener\(\s*["']visibilitychange["']/);
    assert.match(source, /allowDemoFallback=\{!credentialStatus\}/);
    assert.match(source, /credentialResult\.value\.credential === null[\s\S]*?setIsPassModalOpen\(false\)/);
    assert.doesNotMatch(source, /FormEvent/);
    assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/);
    assert.doesNotMatch(source, /universit|faculdade/i);
});

test("DigitalPassModal omits demo fallback and Ativa badge when credential is null and allowDemoFallback is false", () => {
    const html = renderToStaticMarkup(
        React.createElement(DigitalPassModal, {
            isOpen: true,
            onClose: () => {},
            profile: HOME_STUDENT_PROFILE,
            credential: null,
            allowDemoFallback: false,
        })
    );

    assert.ok(!html.includes("QR Code ilustrativo (modo demonstração)"));
    assert.doesNotMatch(html, />Ativa</);
    assert.ok(html.includes("Carteirinha digital indisponível"));
});

test("HomeDashboardView renders Carteirinha revogada or Carteirinha expirada quick badge instead of 3/3 aprovados when REVOGADA or EXPIRADA", () => {
    const baseDocs = [
        { type: "RG", status: "APROVADO" },
        { type: "COMPROVANTE_RESIDENCIA", status: "APROVADO" },
        { type: "DECLARACAO_DA_INSTITUICAO", status: "APROVADO" },
    ];

    const revokedStatus = {
        userId: 1,
        eligible: false,
        profileCompleted: true,
        documentRequirements: baseDocs,
        missingRequirements: [],
        credential: {
            id: 22,
            userId: 1,
            qrCodeToken: "qr-revoked-999",
            status: "REVOGADA",
            issuedAt: "2026-01-10T08:00:00Z",
            validUntil: "2026-12-31T23:59:59Z",
            revocationReason: "Documentação suspensa pela secretaria.",
        },
    };

    const revokedHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ credentialStatus: revokedStatus })
        )
    );

    assert.ok(revokedHtml.includes("Carteirinha revogada"));
    assert.ok(!revokedHtml.includes("3/3 aprovados"));

    const expiredStatus = {
        ...revokedStatus,
        credential: {
            ...revokedStatus.credential,
            status: "EXPIRADA",
            revocationReason: undefined,
        },
    };

    const expiredHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ credentialStatus: expiredStatus })
        )
    );

    assert.ok(expiredHtml.includes("Carteirinha expirada"));
    assert.ok(!expiredHtml.includes("3/3 aprovados"));
});

test("HomeDashboardView renders non-blocking 404 user notice linking to /user and app/home/page.tsx uses getUserById", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ userNotFoundId: 1 })
        )
    );

    assert.ok(html.includes("Usuário #1 não encontrado"));
    assert.doesNotMatch(html, /Olá, Estudante/);
    assert.match(html, /href="\/user"/);
    assert.ok(html.includes("Ir para Meu Perfil"));

    const errorHtml = renderToStaticMarkup(
        React.createElement(
            HomeDashboardView,
            makeDashboardProps({ userError: "Não foi possível carregar os dados da sua conta." })
        )
    );
    assert.match(
        errorHtml,
        /role="alert"[^>]*>[\s\S]*?Não foi possível carregar os dados da sua conta\.[\s\S]*?Tentar novamente/
    );
    assert.doesNotMatch(errorHtml, /Olá, Estudante/);

    const homeSource = fs.readFileSync("app/home/page.tsx", "utf8");
    assert.match(homeSource, /getUserById/);
    assert.match(homeSource, /mergeUserProfile/);
    assert.match(homeSource, /userRequestIdRef/);
    assert.doesNotMatch(homeSource, /\bgetUserProfile\b/);
});
