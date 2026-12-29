import { expect, test } from "bun:test";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  createFixture,
  documentedReason,
  parseJSONC,
  runEnforcer,
  runInteractiveEnforcer,
  runInteractiveRefreshSelection,
} from "./helpers.ts";

const malformed = '{ "version": 1, "reasons": [\n';

test("refresh flows refuse to overwrite a malformed reason store", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" });
  try {
    const storePath = join(fixtureRoot, ".override-reasons.json");
    await writeFile(storePath, malformed);

    for (const args of [
      ["refresh", '["is-number"]'],
      ["refresh", "--all"],
      ["refresh", '[["is-number"]]'],
    ]) {
      const result = await runInteractiveEnforcer(
        fixtureRoot,
        args,
        "Should not save.",
      );
      expect(result.exitCode).toBe(1);
      expect(result.prompted).toBe(false);
      expect(result.output).toContain("malformed");
      expect(await readFile(storePath, "utf8")).toBe(malformed);
    }

    const interactive = await runInteractiveRefreshSelection(
      fixtureRoot,
      "1",
      "Should not save.",
    );
    expect(interactive.exitCode).toBe(1);
    expect(interactive.selectionPrompted).toBe(false);
    expect(interactive.output).toContain("malformed");
    expect(await readFile(storePath, "utf8")).toBe(malformed);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("jsonc reason stores support comments and trailing commas", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" });
  try {
    const jsonStore = join(fixtureRoot, ".override-reasons.json");
    const jsoncStore = join(fixtureRoot, ".override-reasons.jsonc");
    await rm(jsonStore);
    await writeFile(
      jsoncStore,
      `{
  // Leading line comment
  "version": 1,
  "reasons": [
    {
      "selector": ["is-number"],
      "reason": "Keep // slashes and /* tokens */ in the text.",
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z",
    },
  ],
}
`,
    );

    const check = await runEnforcer(fixtureRoot, ["--check"]);
    expect(check.exitCode).toBe(0);
    const doctor = await runEnforcer(fixtureRoot, ["doctor"]);
    expect(doctor.exitCode).toBe(0);
    expect(doctor.output).toContain("Keep // slashes");
    expect(doctor.output).toContain("/* tokens */");

    const refreshed = await runInteractiveEnforcer(
      fixtureRoot,
      ["refresh", '["is-number"]'],
      "Refreshed jsonc rationale.",
    );
    expect(refreshed.exitCode).toBe(0);
    expect(refreshed.prompted).toBe(true);
    const updated = parseJSONC(await readFile(jsoncStore, "utf8"));
    expect(updated.reasons[0].reason).toBe("Refreshed jsonc rationale.");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("malformed jsonc reason store still refuses refresh", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" });
  try {
    const jsonStore = join(fixtureRoot, ".override-reasons.json");
    const jsoncStore = join(fixtureRoot, ".override-reasons.jsonc");
    await rm(jsonStore);
    const broken = '{ // comment\n  "version": 1,\n  "reasons": [\n';
    await writeFile(jsoncStore, broken);

    const result = await runInteractiveEnforcer(
      fixtureRoot,
      ["refresh", '["is-number"]'],
      "Should not save.",
    );
    expect(result.exitCode).toBe(1);
    expect(result.output).toContain("malformed");
    expect(await readFile(jsoncStore, "utf8")).toBe(broken);

    const check = await runEnforcer(fixtureRoot, ["--check"]);
    expect(check.exitCode).toBe(1);
    expect(check.output).toContain("malformed");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("commented json reason store stays strict json", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" });
  try {
    const storePath = join(fixtureRoot, ".override-reasons.json");
    const commented = `{
  // Comments are only valid in jsonc files.
  "version": 1,
  "reasons": [
    {
      "selector": ["is-number"],
      "reason": "${documentedReason}",
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z",
    },
  ],
}
`;
    await writeFile(storePath, commented);
    const check = await runEnforcer(fixtureRoot, ["--check"]);
    expect(check.exitCode).toBe(1);
    expect(check.output).toContain("malformed");
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
