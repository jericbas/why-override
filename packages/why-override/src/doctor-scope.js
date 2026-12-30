import { packageNameFromSegment } from "./selectors.js";

export function normalizeParentNames(parentSegments = []) {
  return parentSegments
    .filter((segment) => segment !== ".")
    .map((segment) => packageNameFromSegment(segment))
    .filter(Boolean);
}

export function packageNameFromKey(rawKey) {
  const key = String(rawKey)
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/\(.*$/, "");
  if (key.startsWith("/")) {
    const parts = key.slice(1).split("/");
    if (parts.length > 1 && /^\d/.test(parts.at(-1))) {
      return parts.slice(0, -1).join("/");
    }
    return parts[0];
  }
  const at = key.indexOf("@", key.startsWith("@") ? 1 : 0);
  return at > 0 ? key.slice(0, at) : key;
}

export function packageChainFromPath(path) {
  if (typeof path !== "string") return [];
  return path
    .split("node_modules/")
    .slice(1)
    .map((part) => part.replace(/\/$/, ""))
    .filter(Boolean);
}

export function matchesParent(name, path, parentNames) {
  if (parentNames.length === 0) return true;
  if (packageNameFromSegment(name) !== parentNames.at(-1)) return false;
  if (parentNames.length === 1) return true;
  const chain = packageChainFromPath(path);
  if (chain.length < parentNames.length) return true;
  return parentNames.every(
    (parent, index) =>
      chain[chain.length - parentNames.length + index] === parent,
  );
}
