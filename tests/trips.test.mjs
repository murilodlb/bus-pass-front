import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTestJiti, renderWithNavigation } from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const TripsPageModule = await jiti.import("../app/trips/page.tsx");
const TripsPage = TripsPageModule.default ?? TripsPageModule;
const TripPageModule = await jiti.import("../app/trips/[id]/page.tsx");
const TripPage = TripPageModule.default ?? TripPageModule;
const TripsGridModule = await jiti.import("../components/TripsGrid.tsx");
const TripsGrid = TripsGridModule.default ?? TripsGridModule;
const TripDetailsModule = await jiti.import("../components/TripDetails.tsx");
const TripDetails = TripDetailsModule.default ?? TripDetailsModule;
const SearchInputModule = await jiti.import("../components/SearchInput.tsx");
const SearchInput = SearchInputModule.default ?? SearchInputModule;
const { normalizeSearchQuery } = SearchInputModule;
const apiModule = await jiti.import("../services/api.ts");
const api = apiModule.default ?? apiModule;
const {
    createTrip,
    readTrips,
    updateTrip,
    deleteTrip,
    getTripById,
} = await jiti.import("../services/trips.ts");

const sampleTrip = {
    id: 10,
    origin: "Natal",
    destination: "Parnamirim",
    departureTime: "2026-06-15T07:30:00",
    type: "PREFEITURA",
    details: "Saída em frente à praça central.",
};

test("TripsPage renders passenger heading, SearchInput, and omits admin controls", () => {
    const html = renderWithNavigation(React.createElement(TripsPage), {
        pathname: "/trips",
    });

    assert.match(html, /<h1[^>]*>Viagens<\/h1>/);
    assert.match(html, /placeholder="Pesquisar viagens"/);
    assert.ok(!html.includes("Nova Viagem"));
    assert.ok(!html.includes("Editar"));
    assert.ok(!html.includes("Excluir"));
});

test("TripsGrid renders passenger links without admin buttons and admin links with hideCreateButton support", () => {
    const passengerHtml = renderWithNavigation(
        React.createElement(TripsGrid, { isAdmin: false, initialTrips: [sampleTrip] }),
        { pathname: "/trips" }
    );

    assert.match(passengerHtml, /href="\/trips\/10"/);
    assert.ok(passengerHtml.includes("Natal - Parnamirim"));
    assert.ok(!passengerHtml.includes("Nova Viagem"));
    assert.ok(!passengerHtml.includes("Editar"));
    assert.ok(!passengerHtml.includes("Excluir"));

    const adminHtml = renderWithNavigation(
        React.createElement(TripsGrid, { isAdmin: true, initialTrips: [sampleTrip] }),
        { pathname: "/admin/trips" }
    );

    assert.match(adminHtml, /href="\/admin\/trips\/10"/);
    assert.ok(adminHtml.includes("Nova Viagem"));
    assert.ok(adminHtml.includes("Editar"));
    assert.ok(adminHtml.includes("Excluir"));

    const adminHiddenCreateHtml = renderWithNavigation(
        React.createElement(TripsGrid, {
            isAdmin: true,
            hideCreateButton: true,
            initialTrips: [sampleTrip],
        }),
        { pathname: "/admin/trips" }
    );
    assert.ok(!adminHiddenCreateHtml.includes("Nova Viagem"));
});

test("TripPage renders Detalhes da Viagem heading and TripDetails fields", () => {
    const html = renderWithNavigation(React.createElement(TripPage), {
        pathname: "/trips/10",
        params: { id: "10" },
    });

    assert.match(html, /<h1[^>]*>Detalhes da Viagem<\/h1>/);
    assert.ok(html.includes("Origem:"));
    assert.ok(html.includes("Destino:"));
    assert.ok(html.includes("Hora de Saída:"));
    assert.ok(html.includes("Tipo:"));
});

test("TripDetails renders initialTrip origin, destination, type, and details", () => {
    const html = renderWithNavigation(
        React.createElement(TripDetails, { initialTrip: sampleTrip }),
        { pathname: "/trips/10", params: { id: "10" } }
    );

    assert.ok(html.includes("Origem: Natal"));
    assert.ok(html.includes("Destino: Parnamirim"));
    assert.ok(html.includes("Tipo: PREFEITURA"));
    assert.ok(html.includes("Saída em frente à praça central."));
});

test("services/trips CRUD methods call expected Axios endpoints, return data, and rethrow errors", async () => {
    const calls = [];
    const origPost = api.post;
    const origGet = api.get;
    const origPut = api.put;
    const origDelete = api.delete;
    const origConsoleError = console.error;

    api.post = async (url, data) => {
        calls.push({ method: "POST", url, data });
        return { data: sampleTrip };
    };
    api.get = async (url) => {
        calls.push({ method: "GET", url });
        return { data: url === "/trips" ? [sampleTrip] : sampleTrip };
    };
    api.put = async (url, data) => {
        calls.push({ method: "PUT", url, data });
        return { data: { ...sampleTrip, destination: "Macaíba" } };
    };
    api.delete = async (url) => {
        calls.push({ method: "DELETE", url });
        return { data: undefined };
    };

    try {
        const created = await createTrip(sampleTrip);
        const listed = await readTrips();
        const fetched = await getTripById(10);
        const updated = await updateTrip(10, { ...sampleTrip, destination: "Macaíba" });
        await deleteTrip(10);

        assert.deepEqual(created, sampleTrip);
        assert.deepEqual(listed, [sampleTrip]);
        assert.deepEqual(fetched, sampleTrip);
        assert.equal(updated.destination, "Macaíba");

        assert.deepEqual(calls, [
            { method: "POST", url: "/trips", data: sampleTrip },
            { method: "GET", url: "/trips" },
            { method: "GET", url: "/trips/10" },
            { method: "PUT", url: "/trips/10", data: { ...sampleTrip, destination: "Macaíba" } },
            { method: "DELETE", url: "/trips/10" },
        ]);

        const boom = new Error("network down");
        console.error = () => {};
        api.post = async () => {
            throw boom;
        };
        api.get = async () => {
            throw boom;
        };
        api.put = async () => {
            throw boom;
        };
        api.delete = async () => {
            throw boom;
        };

        await assert.rejects(() => createTrip(sampleTrip), boom);
        await assert.rejects(() => readTrips(), boom);
        await assert.rejects(() => getTripById(10), boom);
        await assert.rejects(() => updateTrip(10, sampleTrip), boom);
        await assert.rejects(() => deleteTrip(10), boom);
    } finally {
        api.post = origPost;
        api.get = origGet;
        api.put = origPut;
        api.delete = origDelete;
        console.error = origConsoleError;
    }
});

test("normalizeSearchQuery trims outer whitespace and handles empty queries", () => {
    assert.equal(normalizeSearchQuery("  Natal  "), "Natal");
    assert.equal(normalizeSearchQuery("   "), "");
    assert.equal(normalizeSearchQuery("Parnamirim"), "Parnamirim");
});

test("SearchInput renders semantic form with submit button, no required attribute, and Enter-to-search contracts", () => {
    const html = renderToStaticMarkup(
        React.createElement(SearchInput, {
            type: "viagens",
            onSearch: () => {},
        })
    );

    assert.match(html, /<form[^>]*noValidate=""/i);
    assert.match(
        html,
        /<input[^>]*type="search"[^>]*id="search"[^>]*placeholder="Pesquisar viagens"[^>]*value=""/
    );
    assert.match(html, /<input[^>]*id="search"[^>]*class="[^"]*\bpe-24\b/);
    assert.doesNotMatch(html, /\brequired=""/);
    assert.match(html, /<button[^>]*type="submit"[^>]*>Pesquisar<\/button>/);
    assert.doesNotMatch(html, /type="button"/);

    const source = fs.readFileSync("components/SearchInput.tsx", "utf8");
    assert.match(source, /React\.SubmitEvent<HTMLFormElement>/);
    assert.doesNotMatch(source, /FormEvent/);
    assert.match(source, /event\.preventDefault\(\)/);
    assert.match(source, /onSearch\(normalizeSearchQuery\(text\)\)/);
    assert.doesNotMatch(source, /\brequired\b/);
    assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/);

    const onChangeIndex = source.indexOf("onChange=");
    assert.ok(onChangeIndex !== -1);
    const onChangeSnippet = source.slice(onChangeIndex, onChangeIndex + 120);
    assert.doesNotMatch(onChangeSnippet, /onSearch\(/);
});
