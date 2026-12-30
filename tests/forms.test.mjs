import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTestJiti } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    normalizeTrimmedText,
    normalizeCollapsedText,
    normalizeDateTimeMinute,
    getChangedFields,
    hasFormChanges,
} = await jiti.import("../lib/forms.ts");
const SaveChangesButtonModule = await jiti.import("../components/SaveChangesButton.tsx");
const SaveChangesButton = SaveChangesButtonModule.default ?? SaveChangesButtonModule;

test("lib/forms normalizers trim, collapse whitespace, and normalize zero-second datetimes", () => {
    assert.equal(normalizeTrimmedText("  Natal  "), "Natal");
    assert.equal(normalizeTrimmedText(null), "");
    assert.equal(normalizeTrimmedText(undefined), "");

    assert.equal(normalizeCollapsedText("  IFRN   Campus   Central  "), "IFRN Campus Central");
    assert.equal(normalizeCollapsedText(null), "");

    assert.equal(normalizeDateTimeMinute("2026-06-15T07:30:00"), "2026-06-15T07:30");
    assert.equal(normalizeDateTimeMinute("2026-06-15T07:30:00.000"), "2026-06-15T07:30");
    assert.equal(normalizeDateTimeMinute("2026-06-15T07:30"), "2026-06-15T07:30");
    assert.equal(normalizeDateTimeMinute("2026-06-15T07:30:45"), "2026-06-15T07:30:45");
    assert.equal(normalizeDateTimeMinute(undefined), "");
});

test("getChangedFields and hasFormChanges ignore normalized equivalents and report exact changed keys", () => {
    const initial = {
        origin: "Natal",
        destination: "Parnamirim",
        departureTime: "2026-06-15T07:30:00",
        details: undefined,
    };
    const equivalent = {
        origin: "  Natal  ",
        destination: "Parnamirim",
        departureTime: "2026-06-15T07:30",
        details: "",
    };
    const normalizers = {
        origin: normalizeTrimmedText,
        destination: normalizeTrimmedText,
        departureTime: normalizeDateTimeMinute,
        details: normalizeTrimmedText,
    };

    assert.deepEqual(getChangedFields(initial, equivalent, normalizers), []);
    assert.equal(hasFormChanges(initial, equivalent, normalizers), false);

    const modified = {
        ...equivalent,
        destination: "Macaíba",
        details: "Saída da praça",
    };
    assert.deepEqual(getChangedFields(initial, modified, normalizers), ["destination", "details"]);
    assert.equal(hasFormChanges(initial, modified, normalizers), true);
});

test("SaveChangesButton enforces disabled state and accessible hint when clean, and stays enabled when dirty or enforceDirty=false", () => {
    const cleanHtml = renderToStaticMarkup(
        React.createElement(SaveChangesButton, {
            isDirty: false,
            isSubmitting: false,
        })
    );
    assert.match(cleanHtml, /<button[^>]*type="submit"[^>]*disabled=""/);
    const describedByMatch = cleanHtml.match(/aria-describedby="([^"]+)"/);
    assert.ok(describedByMatch);
    assert.ok(cleanHtml.includes(`id="${describedByMatch[1]}"`));
    assert.ok(cleanHtml.includes("Nenhuma alteração realizada"));
    assert.ok(cleanHtml.includes("Salvar alterações"));

    const dirtyHtml = renderToStaticMarkup(
        React.createElement(SaveChangesButton, {
            isDirty: true,
            isSubmitting: false,
        })
    );
    assert.doesNotMatch(dirtyHtml, /disabled=""/);
    assert.doesNotMatch(dirtyHtml, /aria-describedby=/);
    assert.ok(!dirtyHtml.includes("Nenhuma alteração realizada"));

    const createHtml = renderToStaticMarkup(
        React.createElement(SaveChangesButton, {
            isDirty: false,
            isSubmitting: false,
            enforceDirty: false,
            label: "Cadastrar Viagem",
        })
    );
    assert.doesNotMatch(createHtml, /disabled=""/);
    assert.ok(createHtml.includes("Cadastrar Viagem"));
    assert.ok(!createHtml.includes("Nenhuma alteração realizada"));

    const submittingHtml = renderToStaticMarkup(
        React.createElement(SaveChangesButton, {
            isDirty: true,
            isSubmitting: true,
        })
    );
    assert.match(submittingHtml, /<button[^>]*type="submit"[^>]*disabled=""/);
    assert.ok(submittingHtml.includes("Salvando..."));
    assert.ok(!submittingHtml.includes("Nenhuma alteração realizada"));
});
