import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { stripJsonc } from "./doctor-jsonc.js";
import {
  matchesParent,
  normalizeParentNames,
  packageNameFromKey,
} from "./doctor-scope.js";
import { parseYarnLockfile } from "./doctor-yarn.js";

function pushUnmetDeps(dependents, name, path, info, targetPackageName) {
  const deps = {
    ...info?.dependencies,
    ...info?.peerDependencies,
  };
  if (typeof deps[targetPackageName] === "string") {
    dependents.push({ name, path, spec: deps[targetPackageName] });
  }
}

function parseNpmLockfile(text, targetPackageName) {
  const lockfile = JSON.parse(text);
  const dependents = [];
  if (lockfile.packages && typeof lockfile.packages === "object") {
    for (const [pkgPath, pkgInfo] of Object.entries(lockfile.packages)) {
      if (!pkgPath) continue;
      const name = pkgInfo.name ?? pkgPath.replace(/^.*node_modules\//, "");
      pushUnmetDeps(dependents, name, pkgPath, pkgInfo, targetPackageName);
    }
    return dependents;
  }
  if (lockfile.dependencies) {
    const scan = (depsObj, parentName = "") => {
      for (const [name, info] of Object.entries(depsObj ?? {})) {
        if (typeof info?.requires?.[targetPackageName] === "string") {
          dependents.push({
            name: parentName || name,
            path: `node_modules/${name}`,
            spec: info.requires[targetPackageName],
          });
        }
        if (info?.dependencies) scan(info.dependencies, name);
      }
    };
    scan(lockfile.dependencies);
    return dependents;
  }
  return dependents;
}

function parseBunLockfile(text, targetPackageName) {
  const lockfile = JSON.parse(stripJsonc(text));
  const dependents = [];
  for (const [key, value] of Object.entries(lockfile.packages ?? {})) {
    const info = Array.isArray(value) ? value[2] : value;
    if (!info || typeof info !== "object") continue;
    const ident = Array.isArray(value) ? value[0] : key;
    const name = info.name ?? packageNameFromKey(ident ?? key);
    pushUnmetDeps(
      dependents,
      name,
      `node_modules/${name}`,
      info,
      targetPackageName,
    );
  }
  return dependents;
}

function parsePnpmLockfile(text, targetPackageName) {
  const dependents = [];
  const seen = new Set();
  let section = null;
  let pkgName = null;
  let inDeps = false;
  let depsIndent = -1;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      section =
        trimmed === "packages:"
          ? "packages"
          : trimmed === "snapshots:"
            ? "snapshots"
            : null;
      pkgName = null;
      inDeps = false;
      continue;
    }
    if (!section) continue;
    if (indent === 2 && trimmed.endsWith(":")) {
      pkgName = packageNameFromKey(trimmed.slice(0, -1));
      inDeps = false;
      continue;
    }
    if (!pkgName) continue;
    if (
      /^(dependencies|optionalDependencies|peerDependencies):$/.test(trimmed)
    ) {
      inDeps = true;
      depsIndent = indent;
      continue;
    }
    if (inDeps) {
      if (indent <= depsIndent) {
        inDeps = false;
        continue;
      }
      const entry = trimmed.match(/^(['"]?)([^'":]+)\1:\s*(.*)$/);
      if (!entry) continue;
      const depName = entry[2].trim();
      if (depName !== targetPackageName) continue;
      const spec = entry[3]
        .trim()
        .replace(/^['"]|['"]$/g, "")
        .replace(/\(.*$/, "");
      if (!spec) continue;
      const dedupeKey = `${pkgName}\0${spec}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      dependents.push({
        name: pkgName,
        path: `node_modules/${pkgName}`,
        spec,
      });
    }
  }
  return dependents;
}

const LOCKFILE_PARSERS = [
  ["package-lock.json", parseNpmLockfile],
  ["pnpm-lock.yaml", parsePnpmLockfile],
  ["yarn.lock", parseYarnLockfile],
  ["bun.lock", parseBunLockfile],
];

export function findDependentsInLockfile(
  workspaceRoot,
  targetPackageName,
  parentSegments = [],
) {
  const parentNames = normalizeParentNames(parentSegments);
  for (const [filename, parser] of LOCKFILE_PARSERS) {
    const lockfilePath = resolve(workspaceRoot, filename);
    if (!existsSync(lockfilePath)) continue;
    try {
      const dependents = parser(
        readFileSync(lockfilePath, "utf8"),
        targetPackageName,
      );
      return dependents.filter((dep) =>
        matchesParent(dep.name, dep.path, parentNames),
      );
    } catch {
      return null;
    }
  }
  return null;
}
