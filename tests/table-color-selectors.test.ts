import { expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  collectAllManifestSelectors,
  getOverrideTarget,
} from "../packages/why-override/src/selectors.js";
import { createFixture, runEnforcer, spawnInteractive } from "./helpers.ts";

function runPty(
  fixtureRoot: string,
  args: string[],
  env: Record<string, string> = {},
) {
  return spawnInteractive(
    ["node", "packages/why-override/dist/cli.js", ...args],
    fixtureRoot,
    () => {},
    env,
    5000,
  );
}

async function setupTableFixture(
  manifest: Record<string, unknown>,
  installedVersion: string,
) {
  const fixtureRoot = await createFixture();
  await writeFile(
    join(fixtureRoot, "package.json"),
    JSON.stringify(manifest, null, 2),
  );
  await writeFile(
    join(fixtureRoot, ".override-reasons.json"),
    JSON.stringify(
      {
        version: 1,
        reasons: [
          {
            selector: ["is-number"],
            reason: "Pinned rationale.",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
      null,
      2,
    ),
  );
  const pkgDir = join(fixtureRoot, "node_modules/is-number");
  await mkdir(pkgDir, { recursive: true });
  await writeFile(
    join(pkgDir, "package.json"),
    JSON.stringify({ name: "is-number", version: installedVersion }),
  );
  return fixtureRoot;
}

test("table colors installed versions using range satisfaction", async () => {
  const fixtureRoot = await setupTableFixture(
    { name: "range-fixture", overrides: { "is-number": "^7.0.0" } },
    "7.0.2",
  );
  try {
    const result = await runPty(fixtureRoot, []);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("\u001b[32m7.0.2");
    expect(result.output).not.toContain("\u001b[33m7.0.2");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("table resolves $pkg targets from root dependencies", async () => {
  const fixtureRoot = await setupTableFixture(
    {
      name: "ref-fixture",
      dependencies: { "is-number": "^7.0.0" },
      overrides: { "is-number": "$is-number" },
    },
    "7.0.2",
  );
  try {
    const result = await runPty(fixtureRoot, []);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("\u001b[32m7.0.2");
    expect(result.output).not.toContain("\u001b[33m7.0.2");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("table colors out-of-range installed versions yellow", async () => {
  const fixtureRoot = await setupTableFixture(
    { name: "mismatch-fixture", overrides: { "is-number": "^7.0.0" } },
    "6.0.0",
  );
  try {
    const result = await runPty(fixtureRoot, []);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("\u001b[33m6.0.0");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("warnDiagnostic respects TTY, NO_COLOR, and TERM=dumb", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" });
  try {
    const storePath = join(fixtureRoot, ".override-reasons.json");
    await writeFile(storePath, '{ "version": 1, "reasons": [\n');

    const pipe = await runEnforcer(fixtureRoot, ["--check"]);
    expect(pipe.exitCode).toBe(1);
    expect(pipe.output).toContain("[why-override] Warning:");
    expect(pipe.output).not.toContain("\u001b[33;1m");

    const pty = await runPty(fixtureRoot, ["--check"]);
    expect(pty.exitCode).toBe(1);
    expect(pty.output).toContain("\u001b[33;1m[why-override] Warning:");

    for (const env of [{ NO_COLOR: "1" }, { TERM: "dumb" }]) {
      const plain = await runPty(fixtureRoot, ["--check"], env);
      expect(plain.exitCode).toBe(1);
      expect(plain.output).toContain("[why-override] Warning:");
      expect(plain.output).not.toContain("\u001b[33;1m");
    }
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("getOverrideTarget resolves mixed nested and slash selector keys", async () => {
  const manifest = {
    overrides: {
      parent: { "child/grandchild": "1.0.0" },
      "other/child": { "grandchild/deep": "2.0.0" },
      plain: { nested: "3.0.0" },
    },
  };
  expect(collectAllManifestSelectors(manifest)).toContainEqual([
    "parent",
    "child",
    "grandchild",
  ]);
  expect(getOverrideTarget(manifest, ["parent", "child", "grandchild"])).toBe(
    "1.0.0",
  );
  expect(
    getOverrideTarget(manifest, ["other", "child", "grandchild", "deep"]),
  ).toBe("2.0.0");
  expect(getOverrideTarget(manifest, ["plain", "nested"])).toBe("3.0.0");

  const fixtureRoot = await createFixture();
  try {
    await writeFile(
      join(fixtureRoot, "package.json"),
      JSON.stringify(
        {
          name: "mixed-selector-fixture",
          overrides: { parent: { "child/grandchild": "1.0.0" } },
        },
        null,
        2,
      ),
    );
    await writeFile(
      join(fixtureRoot, ".override-reasons.json"),
      JSON.stringify(
        {
          version: 1,
          reasons: [
            {
              selector: ["parent", "child", "grandchild"],
              reason: "Nested slash rationale.",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
        null,
        2,
      ),
    );
    const doctor = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(doctor.exitCode).toBe(0);
    expect(doctor.output).toContain("Target: 1.0.0");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
