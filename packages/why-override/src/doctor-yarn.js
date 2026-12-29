import { packageNameFromKey } from "./doctor-scope.js";

function parseYarnDependencyLine(line) {
  let rest = line.trim();
  let name;
  if (rest.startsWith('"') || rest.startsWith("'")) {
    const quote = rest[0];
    const end = rest.indexOf(quote, 1);
    if (end < 0) return null;
    name = rest.slice(1, end);
    rest = rest.slice(end + 1).trim();
  } else {
    const colon = rest.indexOf(":");
    const space = rest.search(/\s/);
    if (colon >= 0 && (space < 0 || colon < space)) {
      name = rest.slice(0, colon).trim();
      rest = rest.slice(colon + 1).trim();
    } else if (space >= 0) {
      name = rest.slice(0, space).trim();
      rest = rest.slice(space + 1).trim();
    } else {
      return null;
    }
  }
  if (rest.startsWith(":")) rest = rest.slice(1).trim();
  const spec = rest
    .replace(/^['"]|['"]$/g, "")
    .replace(/^npm:/, "")
    .trim();
  return name && spec ? { name, spec } : null;
}

export function parseYarnLockfile(text, targetPackageName) {
  const dependents = [];
  let pkgName = null;
  let inDeps = false;
  let depsIndent = -1;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      pkgName = null;
      inDeps = false;
      if (!trimmed.endsWith(":") || trimmed === "__metadata:") continue;
      const descriptorList = trimmed.slice(0, -1);
      const first = descriptorList
        .split(",")[0]
        .trim()
        .replace(/^['"]|['"]$/g, "");
      if (first) pkgName = packageNameFromKey(first);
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
      const dep = parseYarnDependencyLine(trimmed);
      if (dep?.name === targetPackageName) {
        dependents.push({
          name: pkgName,
          path: `node_modules/${pkgName}`,
          spec: dep.spec,
        });
      }
    }
  }
  return dependents;
}
