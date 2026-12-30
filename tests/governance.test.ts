import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  DEFAULT_REVIEW_DAYS,
  getReviewDays,
  isExpiredRecord,
} from "../packages/why-override/src/metadata.js";
import { isValidReasonRecord } from "../packages/why-override/src/store.js";

const cliPath = resolve(
  import.meta.dir,
  "../packages/why-override/dist/cli.js",
);

async function runCli(cwd: string, args: string[]) {
  const proc = Bun.spawn(["node", cliPath, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

test("getReviewDays supports valid positive integer and falls back to default", () => {
  expect(getReviewDays({})).toBe(DEFAULT_REVIEW_DAYS);
  expect(
    getReviewDays({ config: { "why-override": { reviewDays: 14 } } }),
  ).toBe(14);
  expect(getReviewDays({ config: { "why-override": { reviewDays: 0 } } })).toBe(
    DEFAULT_REVIEW_DAYS,
  );
});

test("isValidReasonRecord validates optional expiresAt, ticket, and cve fields", () => {
  const base = {
    selector: ["chalk"],
    reason: "Compatibility lock.",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  expect(
    isValidReasonRecord({
      ...base,
      expiresAt: "2027-01-01",
      ticket: "JIRA-123",
      cve: "CVE-2026-0001",
    }),
  ).toBe(true);
  expect(
    isValidReasonRecord({
      ...base,
      expiresAt: "2027-01-01T00:00:00Z",
    }),
  ).toBe(true);
  expect(
    isValidReasonRecord({
      ...base,
      expiresAt: "2027-01-01T00:00:00.000Z",
    }),
  ).toBe(true);
  expect(isValidReasonRecord({ ...base, expiresAt: "2026-02-30" })).toBe(false);
  expect(isValidReasonRecord({ ...base, expiresAt: "not-a-date" })).toBe(false);
  expect(isValidReasonRecord({ ...base, ticket: "   " })).toBe(false);
  expect(isValidReasonRecord({ ...base, cve: 123 })).toBe(false);
  expect(
    isExpiredRecord(
      { ...base, expiresAt: "2020-01-01T00:00:00.000Z" },
      Date.parse("2026-01-01T00:00:00.000Z"),
    ),
  ).toBe(true);
});

test("check fails on expired expiresAt and emits json/markdown reports", async () => {
  const dir = await mkdtemp(join(tmpdir(), "why-override-gov-"));
  try {
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "fixture",
        overrides: { chalk: "1.0.0" },
      }),
    );
    await writeFile(
      join(dir, ".override-reasons.json"),
      JSON.stringify({
        version: 1,
        reasons: [
          {
            selector: ["chalk"],
            reason: "Temporary patch.",
            ticket: "ENG-42",
            expiresAt: "2020-01-01T00:00:00.000Z",
            createdAt: "2019-12-01T00:00:00.000Z",
            updatedAt: "2019-12-01T00:00:00.000Z",
          },
        ],
      }),
    );

    const jsonRes = await runCli(dir, ["check", "--json"]);
    expect(jsonRes.exitCode).toBe(1);
    const parsed = JSON.parse(jsonRes.stdout);
    expect(parsed.ok).toBe(false);
    expect(parsed.expired).toHaveLength(1);
    expect(parsed.expired[0].displaySelector).toBe('"chalk"');

    const mdRes = await runCli(dir, ["check", "--markdown"]);
    expect(mdRes.exitCode).toBe(1);
    expect(mdRes.stdout).toContain("### why-override check");
    expect(mdRes.stdout).toContain("**Expired:**");

    const listJson = await runCli(dir, ["--json"]);
    expect(listJson.exitCode).toBe(0);
    expect(JSON.parse(listJson.stdout).overrides[0].displaySelector).toBe(
      '"chalk"',
    );

    const listMd = await runCli(dir, ["--markdown"]);
    expect(listMd.exitCode).toBe(0);
    expect(listMd.stdout).toContain("| Package | Override | Installed |");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("doctor supports --json, --markdown, and --check", async () => {
  const dir = await mkdtemp(join(tmpdir(), "why-override-doc-"));
  try {
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "fixture",
        overrides: { chalk: "1.0.0" },
      }),
    );
    await writeFile(
      join(dir, ".override-reasons.json"),
      JSON.stringify({ version: 1, reasons: [] }),
    );

    const res = await runCli(dir, ["doctor", "--json", "--check"]);
    expect(res.exitCode).toBe(1);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.totalOverrides).toBe(1);
    expect(parsed.overrides[0].status).toBe("Safe to Remove");
    expect(parsed.overrides[0].reason).toBeNull();

    const mdRes = await runCli(dir, ["doctor", "--markdown"]);
    expect(mdRes.exitCode).toBe(0);
    expect(mdRes.stdout).toContain("### why-override doctor");
    expect(mdRes.stdout).toContain("| Package | Target | Reason | Status |");

    const flagRes = await runCli(dir, ["--doctor", "--check", "--json"]);
    expect(flagRes.exitCode).toBe(1);
    const flagParsed = JSON.parse(flagRes.stdout);
    expect(flagParsed.overrides[0].status).toBe("Safe to Remove");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("init configures preinstall idempotently and initializes reason store", async () => {
  const dir = await mkdtemp(join(tmpdir(), "why-override-init-"));
  try {
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({ name: "fixture", scripts: { preinstall: "echo hi" } }),
    );

    const first = await runCli(dir, ["init"]);
    expect(first.exitCode).toBe(0);
    expect(first.stderr).not.toContain("is missing");
    const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
    expect(pkg.scripts.preinstall).toBe("echo hi && why-override");
    const store = JSON.parse(
      await readFile(join(dir, ".override-reasons.json"), "utf8"),
    );
    expect(store).toEqual({ version: 1, reasons: [] });

    const second = await runCli(dir, ["init"]);
    expect(second.exitCode).toBe(0);
    expect(second.stdout).toContain("already includes why-override");
    const pkgAfter = JSON.parse(
      await readFile(join(dir, "package.json"), "utf8"),
    );
    expect(pkgAfter.scripts.preinstall).toBe("echo hi && why-override");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
