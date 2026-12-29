import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const PAGE_TO_TEST_MAP = {
    "app/page.tsx": "tests/landing.test.mjs",
    "app/about/page.tsx": "tests/about.test.mjs",
    "app/home/page.tsx": "tests/home.test.mjs",
    "app/login/page.tsx": "tests/user.test.mjs",
    "app/user/sign-up/page.tsx": "tests/user.test.mjs",
    "app/user/page.tsx": "tests/user.test.mjs",
    "app/documents/page.tsx": "tests/documents.test.mjs",
    "app/documents/new/page.tsx": "tests/documents.test.mjs",
    "app/documents/[id]/edit/page.tsx": "tests/documents.test.mjs",
    "app/trips/page.tsx": "tests/trips.test.mjs",
    "app/trips/[id]/page.tsx": "tests/trips.test.mjs",
    "app/admin/page.tsx": "tests/admin.test.mjs",
    "app/admin/trips/page.tsx": "tests/admin.test.mjs",
    "app/admin/trips/new/page.tsx": "tests/admin.test.mjs",
    "app/admin/trips/[id]/page.tsx": "tests/admin.test.mjs",
    "app/admin/trips/[id]/edit/page.tsx": "tests/admin.test.mjs",
    "app/verify/[token]/page.tsx": "tests/credentials.test.mjs",
};

function collectFiles(dir, predicate, results = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectFiles(fullPath, predicate, results);
        } else if (entry.isFile() && predicate(fullPath)) {
            results.push(fullPath.split(path.sep).join("/"));
        }
    }
    return results.sort();
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("100% of app/**/page.tsx files on disk have a direct jiti.import in a mapped test file", () => {
    const actualPages = collectFiles("app", (filePath) => path.basename(filePath) === "page.tsx");
    const mappedPages = Object.keys(PAGE_TO_TEST_MAP).sort();

    assert.deepEqual(
        actualPages,
        mappedPages,
        "PAGE_TO_TEST_MAP must stay in sync with every app/**/page.tsx file on disk"
    );

    for (const [pagePath, testPath] of Object.entries(PAGE_TO_TEST_MAP)) {
        assert.equal(fs.existsSync(testPath), true, `Missing mapped test file: ${testPath}`);
        const source = fs.readFileSync(testPath, "utf8");
        const directImportPattern = new RegExp(
            `jiti\\.import\\(\\s*["']\\.\\.\\/${escapeRegExp(pagePath)}["']\\s*\\)`
        );
        assert.match(
            source,
            directImportPattern,
            `${testPath} must directly import ../${pagePath} via jiti.import`
        );
    }
});

const SECRET_VAR_PATTERN =
    /\b(?:const|let|var)\s+(?:(?:\w*_)?(?:secret|token|api_?key|private_?key|access_?token)|(?:[a-z]+(?:Secret|Token|ApiKey|PrivateKey|AccessToken)))\b/;
const SECRET_EXACT_CASE_INSENSITIVE =
    /\b(?:const|let|var)\s+(?:secret|token|apikey|privatekey|accesstoken)\b/i;
const FLAGGED_LITERAL_PATTERN = /S3nhaSuperSecreta|secretPassword/;
const PASSWORD_LITERAL_PATTERN = /\bpassword\s*[:=]\s*["']([^"']{12,})["']/gi;

function isHighEntropyPasswordLiteral(value) {
    const hasUpper = /[A-Z]/.test(value);
    const hasLower = /[a-z]/.test(value);
    const hasDigit = /\d/.test(value);
    const hasSymbol = /[^A-Za-z0-9]/.test(value);
    return hasUpper && hasLower && hasDigit && hasSymbol;
}

function findFixtureViolations(source) {
    const violations = [];
    if (SECRET_VAR_PATTERN.test(source) || SECRET_EXACT_CASE_INSENSITIVE.test(source)) {
        violations.push("secret-like variable name");
    }
    if (FLAGGED_LITERAL_PATTERN.test(source)) {
        violations.push("flagged dummy password literal");
    }
    for (const match of source.matchAll(PASSWORD_LITERAL_PATTERN)) {
        if (isHighEntropyPasswordLiteral(match[1])) {
            violations.push(`high-entropy password literal (${match[1]})`);
        }
    }
    return violations;
}

test("findFixtureViolations catches token/prefixed secret vars and high-entropy password literals while allowing safe demo fixtures", () => {
    assert.ok(findFixtureViolations('const token = "abc";').length > 0);
    assert.ok(findFixtureViolations('const authToken = "abc";').length > 0);
    assert.ok(findFixtureViolations('const demoSecret = "abc";').length > 0);
    assert.ok(findFixtureViolations('const password = "X9z!qW2#mN4$";').length > 0);
    assert.deepEqual(findFixtureViolations('const demoPassword = "senha-teste-demo";'), []);
    assert.deepEqual(findFixtureViolations('const data = { password: "senha-quota-demo" };'), []);
    assert.deepEqual(findFixtureViolations('const withoutClassTokens = "";'), []);
});

test("tests/**/*.mjs contain no secret-like variable names or flagged dummy password literals", () => {
    const testFiles = collectFiles(
        "tests",
        (filePath) => filePath.endsWith(".mjs") && !filePath.endsWith("page-coverage.test.mjs")
    );

    for (const filePath of testFiles) {
        const source = fs.readFileSync(filePath, "utf8");
        const violations = findFixtureViolations(source);
        assert.deepEqual(violations, [], `${filePath} contains disallowed test fixtures: ${violations.join(", ")}`);
    }
});

test("user fallback-store tests reset module state in finally blocks", () => {
    const source = fs.readFileSync("tests/user.test.mjs", "utf8");
    const finallyResetCount = (source.match(/finally\s*\{\s*resetFallbackUserStore\(\);\s*\}/g) ?? []).length;
    assert.equal(
        finallyResetCount,
        2,
        "Expected both fallback-store tests in tests/user.test.mjs to call resetFallbackUserStore() inside finally"
    );
});
