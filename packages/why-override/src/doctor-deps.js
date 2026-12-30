import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { findDependentsInLockfile } from "./doctor-lockfiles.js";
import { matchesParent, normalizeParentNames } from "./doctor-scope.js";
import { isSatisfied } from "./doctor-semver.js";

export { findDependentsInLockfile, isSatisfied };

export function findDependentsInNodeModules(
  workspaceRoot,
  targetPackageName,
  parentSegments = [],
) {
  const nodeModulesDir = resolve(workspaceRoot, "node_modules");
  if (!existsSync(nodeModulesDir)) return [];

  const parentNames = normalizeParentNames(parentSegments);
  const dependents = [];
  const visited = new Set();

  const scan = (dir, chain) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      if (entry.name === ".pnpm") {
        const pnpmDir = resolve(dir, ".pnpm");
        try {
          for (const pnpmEntry of readdirSync(pnpmDir, {
            withFileTypes: true,
          })) {
            if (pnpmEntry.isDirectory()) {
              scan(resolve(pnpmDir, pnpmEntry.name, "node_modules"), chain);
            }
          }
        } catch {}
        continue;
      }
      if (entry.name.startsWith(".")) continue;
      if (entry.name.startsWith("@")) {
        const scopedDir = resolve(dir, entry.name);
        try {
          for (const scopedEntry of readdirSync(scopedDir, {
            withFileTypes: true,
          })) {
            if (scopedEntry.isDirectory() || scopedEntry.isSymbolicLink()) {
              checkPkg(
                resolve(scopedDir, scopedEntry.name),
                `${entry.name}/${scopedEntry.name}`,
                chain,
              );
            }
          }
        } catch {}
        continue;
      }
      checkPkg(resolve(dir, entry.name), entry.name, chain);
    }
  };

  const checkPkg = (pkgDir, pkgName, chain) => {
    let realDir = pkgDir;
    try {
      realDir = realpathSync(pkgDir);
    } catch {}
    const visitKey = `${realDir}\0${chain.join("/")}`;
    if (visited.has(visitKey)) return;
    visited.add(visitKey);

    try {
      const manifestPath = resolve(pkgDir, "package.json");
      if (existsSync(manifestPath)) {
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
        const deps = {
          ...manifest.dependencies,
          ...manifest.peerDependencies,
        };
        const spec = deps[targetPackageName];
        const fullChain = [...chain, pkgName];
        const pkgPath = `node_modules/${fullChain.join("/node_modules/")}`;
        if (
          pkgName !== targetPackageName &&
          typeof spec === "string" &&
          matchesParent(pkgName, pkgPath, parentNames)
        ) {
          dependents.push({ name: pkgName, path: pkgPath, spec });
        }
      }
    } catch {}

    const nestedDir = resolve(pkgDir, "node_modules");
    if (existsSync(nestedDir)) {
      scan(nestedDir, [...chain, pkgName]);
    }
  };

  scan(nodeModulesDir, []);
  return dependents;
}
