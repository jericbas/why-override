import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createFixture,
  parseJSON,
  repositoryRoot,
  runEnforcer,
} from "./helpers.ts";

const cliPath = join(repositoryRoot, "packages/why-override/dist/cli.js");

async function runCli(cwd: string, args: string[]) {
  const child = Bun.spawn(["node", cliPath, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { stdout, stderr, output: `${stdout}\n${stderr}`, exitCode };
}

test("--help and -h work before reading a malformed package.json", async () => {
  const fixtureRoot = await createFixture();
  try {
    await writeFile(join(fixtureRoot, "package.json"), "{ invalid json");
    for (const flag of ["--help", "-h"]) {
      const result = await runEnforcer(fixtureRoot, [flag]);
      expect(result.exitCode).toBe(0);
      expect(result.output).toContain("why-override - Document");
      expect(result.output).toContain("Usage:");
    }
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test("--version and -v work outside any project directory", async () => {
  const emptyDir = await mkdtemp(join(tmpdir(), "why-override-empty-"));
  try {
    const pkg = parseJSON(
      await readFile(
        join(repositoryRoot, "packages/why-override/package.json"),
        "utf8",
      ),
    );
    for (const flag of ["--version", "-v"]) {
      const result = await runCli(emptyDir, [flag]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout.trim()).toBe(pkg.version);
    }
    const help = await runCli(emptyDir, ["--help"]);
    expect(help.exitCode).toBe(0);
    expect(help.output).toContain("Usage:");
  } finally {
    await rm(emptyDir, { recursive: true, force: true });
  }
});
