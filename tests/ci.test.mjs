import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("package.json defines typecheck, lint, test, and build scripts for CI", () => {
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));

    assert.equal(pkg.scripts?.typecheck, "tsc --noEmit");
    assert.equal(pkg.scripts?.lint, "eslint");
    assert.equal(pkg.scripts?.test, "node --test tests/*.test.mjs");
    assert.equal(pkg.scripts?.build, "next build");
});

test(".github/workflows/ci.yml defines least-privilege triggers, concurrency, Node 20 setup, and ordered CI gates", () => {
    assert.equal(fs.existsSync(".github/workflows/ci.yml"), true, "Expected .github/workflows/ci.yml to exist");

    const workflow = fs.readFileSync(".github/workflows/ci.yml", "utf8");

    assert.match(workflow, /^name:\s*CI\b/m);
    assert.match(workflow, /\bpush:\s*\n\s+branches:\s*\n\s+-\s*main\b/);
    assert.match(workflow, /\bpull_request:\s*\n\s+branches:\s*\n\s+-\s*main\b/);
    assert.match(workflow, /\bworkflow_dispatch:\s*$/m);

    assert.match(workflow, /^permissions:\s*\n\s+contents:\s*read\b/m);
    assert.match(workflow, /^concurrency:\s*\n\s+group:\s*ci-\$\{\{\s*github\.workflow\s*\}\}-\$\{\{\s*github\.ref\s*\}\}\s*\n\s+cancel-in-progress:\s*true\b/m);

    assert.match(workflow, /\n\s+verify:\s*\n/);
    assert.match(workflow, /\bruns-on:\s*ubuntu-latest\b/);
    assert.match(workflow, /\btimeout-minutes:\s*15\b/);
    assert.match(workflow, /\bNEXT_TELEMETRY_DISABLED:\s*["']1["']/);

    assert.match(workflow, /\buses:\s*actions\/checkout@v4\b/);
    assert.match(workflow, /\buses:\s*actions\/setup-node@v4\b/);
    assert.match(workflow, /\bnode-version:\s*20\b/);
    assert.match(workflow, /\bcache:\s*["']npm["']/);

    assert.doesNotMatch(workflow, /continue-on-error:\s*true/);
    assert.doesNotMatch(workflow, /\bsecrets\./);
    assert.doesNotMatch(workflow, /NEXT_PUBLIC_/);

    const expectedSteps = [
        { name: "Install dependencies", run: "npm ci" },
        { name: "Typecheck", run: "npm run typecheck" },
        { name: "Lint", run: "npm run lint" },
        { name: "Run unit tests", run: "npm test" },
        { name: "Build production bundle", run: "npm run build" },
    ];

    let lastIndex = -1;
    for (const step of expectedSteps) {
        const pattern = new RegExp(
            `-\\s*name:\\s*${step.name}\\s*\\n\\s+run:\\s*${step.run}\\b`
        );
        const match = pattern.exec(workflow);
        assert.ok(match, `Missing or malformed step "${step.name}" (${step.run})`);
        assert.ok(match.index > lastIndex, `Step "${step.name}" is out of order`);
        lastIndex = match.index;
    }
});
