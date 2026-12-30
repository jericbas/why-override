import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findDependentsInNodeModules } from "../packages/why-override/src/doctor-deps.js";
import { stripJsonc } from "../packages/why-override/src/doctor-jsonc.js";
import { packageNameFromKey } from "../packages/why-override/src/doctor-scope.js";

test("stripJsonc strips trailing commas outside strings without corrupting string literals", () => {
  const input = `{
    // comment
    "note": "keep, } and, ] inside strings",
    "list": [1, 2, ],
  }`;
  const parsed = JSON.parse(stripJsonc(input));
  expect(parsed).toEqual({
    note: "keep, } and, ] inside strings",
    list: [1, 2],
  });
});

test("packageNameFromKey handles Yarn Berry patch descriptors and scoped packages", () => {
  expect(packageNameFromKey("foo@patch:foo@npm%3A1.0.0")).toBe("foo");
  expect(packageNameFromKey("@scope/foo@patch:@scope/foo@npm%3A1.0.0")).toBe(
    "@scope/foo",
  );
  expect(packageNameFromKey("is-odd@3.0.1")).toBe("is-odd");
  expect(packageNameFromKey("@babel/core@7.24.0")).toBe("@babel/core");
});

test("findDependentsInNodeModules tracks visited real paths per parent chain", async () => {
  const root = await mkdtemp(join(tmpdir(), "why-override-chain-"));
  try {
    const storeChild = join(
      root,
      "node_modules",
      ".pnpm",
      "child@1.0.0",
      "node_modules",
      "child",
    );
    await mkdir(storeChild, { recursive: true });
    await writeFile(
      join(storeChild, "package.json"),
      JSON.stringify({
        name: "child",
        version: "1.0.0",
        dependencies: { "is-number": "^6.0.0" },
      }),
    );

    const nestedParent = join(
      root,
      "node_modules",
      "parent",
      "node_modules",
      "child",
    );
    await mkdir(join(root, "node_modules", "parent", "node_modules"), {
      recursive: true,
    });
    await symlink(storeChild, nestedParent, "dir");

    const deps = findDependentsInNodeModules(root, "is-number", [
      "parent",
      "child",
    ]);
    expect(deps).toContainEqual({
      name: "child",
      path: "node_modules/parent/node_modules/child",
      spec: "^6.0.0",
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
