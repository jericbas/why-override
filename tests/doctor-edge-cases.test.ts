import { expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isSatisfied } from "../packages/why-override/src/doctor-deps.js";
import { createFixture, runEnforcer } from "./helpers.ts";

const documented = (selector: string[]) => ({
  version: 1,
  reasons: [
    {
      selector,
      reason: "Rationale.",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
});

test("isSatisfied supports caret zero ranges and union ranges", () => {
  expect(isSatisfied("^0.2.0", "0.2.3")).toBe(true);
  expect(isSatisfied("^0.2.0", "0.3.0")).toBe(false);
  expect(isSatisfied("^0.0.3", "0.0.3")).toBe(true);
  expect(isSatisfied("^0.0.3", "0.0.4")).toBe(false);
  expect(isSatisfied("1.0.0 || 2.0.0", "2.0.0")).toBe(true);
  expect(isSatisfied("^1.0.0 || ^2.0.0", "2.4.0")).toBe(true);
  expect(isSatisfied("^1.0.0 || ^2.0.0", "3.0.0")).toBe(false);
  expect(isSatisfied(">=1.0.0 <2.0.0", "1.5.0")).toBe(true);
  expect(isSatisfied(">=1.0.0 <2.0.0", "2.0.0")).toBe(false);
});

test("doctor filters dot selectors before resolving package name", async () => {
  const fixtureRoot = await createFixture();
  try {
    await writeFile(
      join(fixtureRoot, "package.json"),
      JSON.stringify(
        {
          name: "dot-selector-fixture",
          overrides: { parent: { ".": "2.0.0" } },
        },
        null,
        2,
      ),
    );
    await writeFile(
      join(fixtureRoot, ".override-reasons.json"),
      JSON.stringify(documented(["parent", "."]), null, 2),
    );
    await writeFile(
      join(fixtureRoot, "package-lock.json"),
      JSON.stringify(
        {
          lockfileVersion: 3,
          packages: {
            "node_modules/consumer": {
              name: "consumer",
              dependencies: { parent: "^1.0.0" },
            },
          },
        },
        null,
        2,
      ),
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain('"parent" > "."');
    expect(result.output).toContain("Still Needed");
    expect(result.output).toContain('consumer requests "^1.0.0"');
    expect(result.output).not.toContain('requesting "."');
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("doctor reads bun.lock and scopes nested selectors to parent", async () => {
  const fixtureRoot = await createFixture();
  try {
    await writeFile(
      join(fixtureRoot, "package.json"),
      JSON.stringify(
        {
          name: "bun-lock-fixture",
          overrides: { "is-odd": { "is-number": "0.2.3" } },
        },
        null,
        2,
      ),
    );
    await writeFile(
      join(fixtureRoot, ".override-reasons.json"),
      JSON.stringify(documented(["is-odd", "is-number"]), null, 2),
    );
    await writeFile(
      join(fixtureRoot, "bun.lock"),
      JSON.stringify(
        {
          lockfileVersion: 1,
          packages: {
            "is-odd": [
              "is-odd@3.0.1",
              "",
              { dependencies: { "is-number": "^0.2.0" } },
            ],
            other: [
              "other@1.0.0",
              "",
              { dependencies: { "is-number": "^6.0.0" } },
            ],
          },
        },
        null,
        2,
      ),
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("Safe to Remove");
    expect(result.output).toContain('is-odd requests "^0.2.0"');
    expect(result.output).not.toContain("other requests");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("doctor finds nested node_modules and pnpm store dependents", async () => {
  const fixtureRoot = await createFixture();
  try {
    await writeFile(
      join(fixtureRoot, "package.json"),
      JSON.stringify(
        { name: "nested-fixture", overrides: { "is-number": "7.0.0" } },
        null,
        2,
      ),
    );
    await writeFile(
      join(fixtureRoot, ".override-reasons.json"),
      JSON.stringify(documented(["is-number"]), null, 2),
    );
    const pnpmPkg = join(
      fixtureRoot,
      "node_modules/.pnpm/is-odd@3.0.1/node_modules/is-odd",
    );
    await mkdir(pnpmPkg, { recursive: true });
    await writeFile(
      join(pnpmPkg, "package.json"),
      JSON.stringify({
        name: "is-odd",
        dependencies: { "is-number": "^6.0.0" },
      }),
    );
    const nestedPkg = join(
      fixtureRoot,
      "node_modules/wrapper/node_modules/deep",
    );
    await mkdir(nestedPkg, { recursive: true });
    await writeFile(
      join(nestedPkg, "package.json"),
      JSON.stringify({
        name: "deep",
        dependencies: { "is-number": "^5.0.0" },
      }),
    );

    const result = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("Still Needed");
    expect(result.output).toContain('is-odd requests "^6.0.0"');
    expect(result.output).toContain('deep requests "^5.0.0"');
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
