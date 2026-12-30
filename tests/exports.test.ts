import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const pkgRoot = resolve(import.meta.dir, "../packages/why-override");

test("package.json exposes ESM, CommonJS, and TypeScript declaration entry points", () => {
  const pkg = JSON.parse(
    readFileSync(resolve(pkgRoot, "package.json"), "utf8"),
  );
  expect(pkg.main).toBe("./dist/index.cjs");
  expect(pkg.module).toBe("./dist/index.js");
  expect(pkg.types).toBe("./dist/index.d.ts");
  expect(pkg.exports["."].import).toEqual({
    types: "./dist/index.d.ts",
    default: "./dist/index.js",
  });
  expect(pkg.exports["."].require).toEqual({
    types: "./dist/index.d.cts",
    default: "./dist/index.cjs",
  });
  expect(pkg.exports["./package.json"]).toBe("./package.json");
});

test("built ESM and TypeScript declaration artifacts exist", () => {
  for (const file of [
    "dist/cli.js",
    "dist/index.js",
    "dist/index.cjs",
    "dist/index.d.ts",
    "dist/index.d.cts",
  ]) {
    expect(existsSync(resolve(pkgRoot, file))).toBe(true);
  }

  const dts = readFileSync(resolve(pkgRoot, "dist/index.d.ts"), "utf8");
  expect(dts).toContain("export function runCheck(");
  expect(dts).toContain("export function runDoctor(");
  expect(dts).toContain("export function runPrune(");
  expect(dts).toContain("export function collectAllManifestSelectors(");
});

test("ESM entry point exports programmatic helpers", async () => {
  const mod = await import(resolve(pkgRoot, "dist/index.js"));
  expect(typeof mod.runCheck).toBe("function");
  expect(typeof mod.runDoctor).toBe("function");
  expect(typeof mod.runPrune).toBe("function");
  expect(mod.formatSelector(["a", "b"])).toBe('"a" > "b"');
});

test("CommonJS entry point loads via Node require()", async () => {
  const entry = resolve(pkgRoot, "dist/index.cjs");
  const proc = Bun.spawn(
    [
      "node",
      "-e",
      `const m = require(${JSON.stringify(entry)}); if (typeof m.runCheck !== 'function' || m.formatSelector(['a','b']) !== '"a" > "b"') process.exit(1);`,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  expect(await proc.exited).toBe(0);
});
