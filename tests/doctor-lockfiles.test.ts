import { expect, test } from "bun:test";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createFixture, runEnforcer } from "./helpers.ts";

function fixtureFiles(overrides: Record<string, unknown>, selector: string[]) {
  return {
    manifest: JSON.stringify({ name: "lockfile-fixture", overrides }, null, 2),
    store: JSON.stringify(
      {
        version: 1,
        reasons: [
          {
            selector,
            reason: "Rationale.",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
      null,
      2,
    ),
  };
}

test("doctor reads pnpm-lock.yaml snapshots and scopes nested selectors", async () => {
  const fixtureRoot = await createFixture();
  try {
    const { manifest, store } = fixtureFiles(
      { "is-odd": { "is-number": "7.0.0" } },
      ["is-odd", "is-number"],
    );
    await writeFile(join(fixtureRoot, "package.json"), manifest);
    await writeFile(join(fixtureRoot, ".override-reasons.json"), store);
    await writeFile(
      join(fixtureRoot, "pnpm-lock.yaml"),
      `lockfileVersion: '9.0'
packages:
  is-odd@3.0.1:
    resolution: {integrity: abc}
  other@1.0.0:
    resolution: {integrity: def}
snapshots:
  is-odd@3.0.1:
    dependencies:
      is-number: 0.2.3
  other@1.0.0:
    dependencies:
      is-number: 6.0.0
`,
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("Still Needed");
    expect(result.output).toContain('is-odd requests "0.2.3"');
    expect(result.output).not.toContain("other requests");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("doctor reads yarn.lock entry dependencies", async () => {
  const fixtureRoot = await createFixture();
  try {
    const { manifest, store } = fixtureFiles({ "is-number": "7.0.0" }, [
      "is-number",
    ]);
    await writeFile(join(fixtureRoot, "package.json"), manifest);
    await writeFile(join(fixtureRoot, ".override-reasons.json"), store);
    await writeFile(
      join(fixtureRoot, "yarn.lock"),
      `# yarn lockfile v1

is-odd@^3.0.1:
  version "3.0.1"
  dependencies:
    is-number "^6.0.0"
`,
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("Still Needed");
    expect(result.output).toContain('is-odd requests "^6.0.0"');
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("doctor reads yarn berry dependency map", async () => {
  const fixtureRoot = await createFixture();
  try {
    const { manifest, store } = fixtureFiles({ "is-number": "7.0.0" }, [
      "is-number",
    ]);
    await writeFile(join(fixtureRoot, "package.json"), manifest);
    await writeFile(join(fixtureRoot, ".override-reasons.json"), store);
    await writeFile(
      join(fixtureRoot, "yarn.lock"),
      `__metadata:
  version: 8

"is-odd@npm:^3.0.1":
  version: 3.0.1
  dependencies:
    is-number: "npm:^0.2.0"
`,
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("Still Needed");
    expect(result.output).toContain('is-odd requests "^0.2.0"');
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
