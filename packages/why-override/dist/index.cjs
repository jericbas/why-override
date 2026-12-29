var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toCommonJS = (from) => {
  var entry = (__moduleCache ??= new WeakMap).get(from), desc;
  if (entry)
    return entry;
  entry = __defProp({}, "__esModule", { value: true });
  if (from && typeof from === "object" || typeof from === "function") {
    for (var key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(entry, key))
        __defProp(entry, key, {
          get: __accessProp.bind(from, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
  }
  __moduleCache.set(from, entry);
  return entry;
};
var __moduleCache;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true
    });
};

// packages/why-override/src/index.js
var exports_index = {};
__export(exports_index, {
  collectAllManifestSelectors: () => collectAllManifestSelectors,
  collectOverrideSelectors: () => collectOverrideSelectors,
  findReasonStorePath: () => findReasonStorePath,
  findWorkspaceRoot: () => findWorkspaceRoot,
  formatInstalledAt: () => formatInstalledAt,
  formatSelector: () => formatSelector,
  getExistingReasons: () => getExistingReasons,
  getInstalledInfo: () => getInstalledInfo,
  getOverrideTarget: () => getOverrideTarget,
  getPromptTimeoutSeconds: () => getPromptTimeoutSeconds,
  getRecordSelector: () => getRecordSelector,
  isUtcTimestamp: () => isUtcTimestamp,
  isValidReasonRecord: () => isValidReasonRecord,
  loadReasonStore: () => loadReasonStore,
  packageNameFromSegment: () => packageNameFromSegment,
  parseSelectorSegments: () => parseSelectorSegments,
  printOverrideTable: () => printOverrideTable,
  runCheck: () => runCheck,
  runDoctor: () => runDoctor,
  runPrune: () => runPrune,
  selectorKey: () => selectorKey,
  validateReasons: () => validateReasons,
  wrapText: () => wrapText
});
module.exports = __toCommonJS(exports_index);

// packages/why-override/src/color.js
var useColor = process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb";
var ansi = (code) => (text) => useColor ? `\x1B[${code}m${text}\x1B[0m` : text;
var color = {
  bold: ansi("1"),
  dim: ansi("2"),
  red: ansi("31"),
  cyan: ansi("36;1"),
  green: ansi("32"),
  yellow: ansi("33"),
  magenta: ansi("35;1")
};
function warnDiagnostic(message) {
  console.warn(`\x1B[33;1m[why-override] Warning: ${message}\x1B[0m`);
}

// packages/why-override/src/selectors.js
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
function parseSelectorSegments(key) {
  if (!key.includes("/")) {
    return [key];
  }
  const parts = key.split("/");
  const segments = [];
  for (let i = 0;i < parts.length; i++) {
    if (parts[i].startsWith("@") && i + 1 < parts.length) {
      segments.push(`${parts[i]}/${parts[i + 1]}`);
      i++;
    } else {
      segments.push(parts[i]);
    }
  }
  return segments;
}
function collectOverrideSelectors(overrides, parentPath = []) {
  const selectors = [];
  for (const [key, value] of Object.entries(overrides ?? {})) {
    const segments = parseSelectorSegments(key);
    const selector = [...parentPath, ...segments];
    if (selector.some((segment) => segment.includes("*"))) {
      console.warn(`Warning: unsupported wildcard override selector ${JSON.stringify(selector)}; skipping.`);
      continue;
    }
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      selectors.push(...collectOverrideSelectors(value, selector));
    } else if (typeof value === "string") {
      selectors.push(selector);
    }
  }
  return selectors;
}
function selectorKey(selector) {
  return JSON.stringify(selector);
}
function collectAllManifestSelectors(manifest) {
  const sources = [
    manifest?.overrides,
    manifest?.pnpm?.overrides,
    manifest?.resolutions
  ];
  const seen = new Set;
  const allSelectors = [];
  for (const source of sources) {
    if (source && typeof source === "object" && !Array.isArray(source)) {
      const selectors = collectOverrideSelectors(source);
      for (const selector of selectors) {
        const key = selectorKey(selector);
        if (!seen.has(key)) {
          seen.add(key);
          allSelectors.push(selector);
        }
      }
    }
  }
  return allSelectors;
}
function formatSelector(selector) {
  return selector.map((segment) => JSON.stringify(segment)).join(" > ");
}
function packageNameFromSegment(segment) {
  const versionAt = segment.indexOf("@", segment.startsWith("@") ? 1 : 0);
  return versionAt > 0 ? segment.slice(0, versionAt) : segment;
}
function getInstalledInfo(selector, workspaceRoot) {
  const segments = selector.filter((segment) => segment !== ".");
  const name = packageNameFromSegment(segments.at(-1) ?? "");
  const packageDir = import_node_path.resolve(workspaceRoot, "node_modules", name);
  try {
    const { version } = JSON.parse(import_node_fs.readFileSync(import_node_path.resolve(packageDir, "package.json"), "utf8"));
    return { name, version, installedAt: import_node_fs.statSync(packageDir).mtime };
  } catch {
    return { name };
  }
}
function formatInstalledAt(date) {
  const pad = (value) => String(value).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const elapsedMinutes = Math.max(0, (Date.now() - date.getTime()) / 60000);
  const relative = elapsedMinutes < 1 ? "just now" : elapsedMinutes < 60 ? `${Math.floor(elapsedMinutes)}m ago` : elapsedMinutes < 60 * 24 ? `${Math.floor(elapsedMinutes / 60)}h ago` : `${Math.floor(elapsedMinutes / (60 * 24))}d ago`;
  return `${stamp} (${relative})`;
}
function lookupTargetInObject(obj, selector) {
  if (obj === null || typeof obj !== "object") {
    return;
  }
  let current = obj;
  let found = true;
  for (const segment of selector) {
    if (current !== null && typeof current === "object" && segment in current) {
      current = current[segment];
    } else {
      found = false;
      break;
    }
  }
  if (found && typeof current === "string") {
    return current;
  }
  const joinedKey = selector.join("/");
  if (typeof obj[joinedKey] === "string") {
    return obj[joinedKey];
  }
  return;
}
function getOverrideTarget(manifest, selector) {
  const sources = [
    manifest?.overrides,
    manifest?.pnpm?.overrides,
    manifest?.resolutions
  ];
  for (const source of sources) {
    const target = lookupTargetInObject(source, selector);
    if (target !== undefined) {
      return target;
    }
  }
  return;
}

// packages/why-override/src/store.js
var import_node_fs2 = require("node:fs");
function getRecordSelector(record) {
  if (record === null || typeof record !== "object" || Array.isArray(record)) {
    return;
  }
  if (typeof record.selector === "string" && record.selector.length > 0) {
    return [record.selector];
  }
  if (Array.isArray(record.selector) && record.selector.length > 0 && record.selector.every((segment) => typeof segment === "string" && segment.length > 0)) {
    return record.selector;
  }
  return;
}
function isUtcTimestamp(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;
}
function isValidReasonRecord(record) {
  const selector = getRecordSelector(record);
  if (selector === undefined || typeof record.reason === "string" && record.reason.trim() === "" || typeof record.reason !== "string" || !isUtcTimestamp(record.createdAt) || !isUtcTimestamp(record.updatedAt)) {
    return false;
  }
  if (record.target !== undefined && typeof record.target !== "string") {
    return false;
  }
  if (record.workspaces !== undefined && (!Array.isArray(record.workspaces) || record.workspaces.length === 0 || !record.workspaces.every((workspace) => typeof workspace === "string" && workspace.length > 0))) {
    return false;
  }
  return true;
}
function getPromptTimeoutSeconds(manifest) {
  const defaultTimeout = 10;
  const envTimeout = process.env.OVERRIDE_TIMEOUT;
  const projectTimeout = manifest.config?.["why-override"]?.timeout;
  const configured = envTimeout !== undefined ? envTimeout : projectTimeout;
  if (configured === undefined) {
    return defaultTimeout;
  }
  const timeoutSeconds = Number(configured);
  if ((typeof configured === "string" || typeof configured === "number") && Number.isFinite(timeoutSeconds) && Number.isInteger(timeoutSeconds) && timeoutSeconds > 0) {
    return timeoutSeconds;
  }
  console.warn(`Warning: invalid override prompt timeout ${JSON.stringify(configured)}; using default ${defaultTimeout} seconds.`);
  return defaultTimeout;
}
function getExistingReasons(reasonDocument) {
  const reasons = [];
  const seen = new Set;
  for (const record of reasonDocument?.reasons ?? []) {
    if (isValidReasonRecord(record) && typeof record.reason === "string" && record.reason.trim() !== "") {
      const trimmed = record.reason.trim();
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        reasons.push(trimmed);
      }
    }
  }
  return reasons;
}
function loadReasonStore(reasonStorePath, reasonStoreFilename) {
  let reasonText = "";
  let reasonStoreMissing = false;
  try {
    reasonText = import_node_fs2.readFileSync(reasonStorePath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") {
      reasonStoreMissing = true;
    } else {
      throw error;
    }
  }
  let reasonDocument;
  let reasonStoreWritable = true;
  if (reasonStoreMissing) {
    warnDiagnostic(`${reasonStoreFilename} is missing; it will be created when you save a reason.`);
    reasonDocument = { version: 1, reasons: [] };
    reasonText = `${JSON.stringify(reasonDocument, null, 2)}
`;
  } else {
    try {
      reasonDocument = JSON.parse(reasonText);
    } catch {
      reasonDocument = undefined;
    }
    if (reasonDocument === null || typeof reasonDocument !== "object" || !Array.isArray(reasonDocument?.reasons)) {
      warnDiagnostic(`${reasonStoreFilename} is malformed; saved reasons cannot be read or updated.`);
      reasonDocument = { version: 1, reasons: [] };
      reasonStoreWritable = false;
    }
  }
  return {
    reasonText,
    reasonDocument,
    reasonStoreMissing,
    reasonStoreWritable
  };
}
function validateReasons({
  reasonDocument,
  selectors,
  manifest,
  minimumReviewAgeMs = 30 * 24 * 60 * 60 * 1000,
  warn = true
}) {
  const activeSelectorKeys = new Set(selectors.map(selectorKey));
  const reasonsBySelector = new Map;
  const workspacesBySelector = new Map;
  const warnMsg = (msg) => warn && warnDiagnostic(msg);
  for (const record of reasonDocument.reasons) {
    const selector = getRecordSelector(record);
    const displaySelector = selector ? formatSelector(selector) : "unknown selector";
    if (!isValidReasonRecord(record)) {
      warnMsg(`malformed override reason record for ${displaySelector}; treating it as undocumented and preserving the record.`);
      continue;
    }
    const key = selectorKey(selector);
    if (!activeSelectorKeys.has(key)) {
      warnMsg(`stale override reason for ${displaySelector}; preserving the record.`);
      continue;
    }
    reasonsBySelector.set(key, record.reason);
    if (Array.isArray(record.workspaces) && record.workspaces.length > 0) {
      workspacesBySelector.set(key, ` [workspaces: ${record.workspaces.join(", ")}]`);
    }
    const currentTarget = getOverrideTarget(manifest, selector);
    if (record.target !== undefined && currentTarget !== undefined && record.target !== currentTarget) {
      warnMsg(`override target for ${displaySelector} changed from "${record.target}" to "${currentTarget}".`);
    }
    if (Date.now() - Date.parse(record.updatedAt) >= minimumReviewAgeMs) {
      warnMsg(`Review this override rationale for ${displaySelector}; it was last updated ${record.updatedAt}.`);
    }
  }
  return { reasonsBySelector, workspacesBySelector };
}

// packages/why-override/src/check.js
function runCheck(context) {
  const {
    selectors,
    reasonsBySelector,
    reasonDocument,
    reasonStoreMissing,
    reasonStoreWritable,
    reasonStoreFilename
  } = context;
  let hasError = false;
  if (reasonStoreMissing) {
    console.error(color.red(`Error: Reason store ${reasonStoreFilename} does not exist.`));
    hasError = true;
  } else if (!reasonStoreWritable) {
    console.error(color.red(`Error: Reason store ${reasonStoreFilename} is malformed.`));
    hasError = true;
  }
  const undocumented = [];
  for (const selector of selectors) {
    const key = selectorKey(selector);
    const reason = reasonsBySelector.get(key);
    if (typeof reason !== "string" || reason.trim() === "") {
      undocumented.push(selector);
    }
  }
  if (undocumented.length > 0) {
    hasError = true;
    for (const selector of undocumented) {
      console.error(color.red(`Error: undocumented override ${formatSelector(selector)} (missing reason in ${reasonStoreFilename})`));
    }
  }
  const activeKeys = new Set(selectors.map(selectorKey));
  const orphaned = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        orphaned.push(recordSelector);
      }
    }
  }
  if (orphaned.length > 0) {
    hasError = true;
    for (const selector of orphaned) {
      console.error(color.red(`Error: orphaned override reason for ${formatSelector(selector)} (selector no longer exists in package manifest)`));
    }
  }
  if (hasError) {
    process.exitCode = 1;
    return false;
  }
  if (selectors.length === 0) {
    console.log(color.green("✓ No overrides declared; reason store is clean."));
  } else {
    console.log(color.green(`✓ All ${selectors.length} override ${selectors.length === 1 ? "reason is" : "reasons are"} documented and up to date.`));
  }
  return true;
}
// packages/why-override/src/doctor-deps.js
var import_node_fs3 = require("node:fs");
var import_node_path2 = require("node:path");
function parseSemver(v) {
  const match = String(v).match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match)
    return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3])
  };
}
function compareVersions(a, b) {
  if (a.major !== b.major)
    return a.major - b.major;
  if (a.minor !== b.minor)
    return a.minor - b.minor;
  return a.patch - b.patch;
}
function isSatisfied(requestedSpec, targetVersion) {
  const targetParsed = parseSemver(targetVersion);
  if (!targetParsed)
    return false;
  const trimmed = String(requestedSpec).trim();
  if (trimmed === targetVersion || trimmed === `^${targetVersion}` || trimmed === `~${targetVersion}`) {
    return true;
  }
  const gteMatch = trimmed.match(/^>=?\s*(\d+\.\d+\.\d+)/);
  if (gteMatch) {
    const minParsed = parseSemver(gteMatch[1]);
    if (minParsed && compareVersions(targetParsed, minParsed) >= 0) {
      return true;
    }
  }
  const specMatch = trimmed.match(/^[\^~]?\s*(\d+)\.(\d+)\.(\d+)/);
  if (specMatch) {
    const specParsed = {
      major: Number(specMatch[1]),
      minor: Number(specMatch[2]),
      patch: Number(specMatch[3])
    };
    if (trimmed.startsWith("^")) {
      if (specParsed.major > 0 && targetParsed.major === specParsed.major) {
        return compareVersions(targetParsed, specParsed) >= 0;
      }
      return false;
    }
    if (trimmed.startsWith("~")) {
      if (targetParsed.major === specParsed.major && targetParsed.minor === specParsed.minor) {
        return compareVersions(targetParsed, specParsed) >= 0;
      }
      return false;
    }
  }
  return false;
}
function findDependentsInLockfile(workspaceRoot, targetPackageName) {
  const lockfilePath = import_node_path2.resolve(workspaceRoot, "package-lock.json");
  if (!import_node_fs3.existsSync(lockfilePath))
    return null;
  try {
    const lockfile = JSON.parse(import_node_fs3.readFileSync(lockfilePath, "utf8"));
    const dependents = [];
    if (lockfile.packages && typeof lockfile.packages === "object") {
      for (const [pkgPath, pkgInfo] of Object.entries(lockfile.packages)) {
        if (!pkgPath || pkgPath === "")
          continue;
        const deps = {
          ...pkgInfo.dependencies,
          ...pkgInfo.peerDependencies
        };
        if (deps[targetPackageName]) {
          const spec = deps[targetPackageName];
          const name = pkgInfo.name ?? pkgPath.replace(/^.*node_modules\//, "");
          dependents.push({ name, path: pkgPath, spec });
        }
      }
      return dependents;
    }
    if (lockfile.dependencies) {
      const scanV1Deps = (depsObj, parentName = "") => {
        for (const [name, info] of Object.entries(depsObj ?? {})) {
          if (info.requires?.[targetPackageName]) {
            dependents.push({
              name: parentName || name,
              path: `node_modules/${name}`,
              spec: info.requires[targetPackageName]
            });
          }
          if (info.dependencies) {
            scanV1Deps(info.dependencies, name);
          }
        }
      };
      scanV1Deps(lockfile.dependencies);
      return dependents;
    }
  } catch {
    return null;
  }
  return null;
}
function findDependentsInNodeModules(workspaceRoot, targetPackageName) {
  const nodeModulesDir = import_node_path2.resolve(workspaceRoot, "node_modules");
  if (!import_node_fs3.existsSync(nodeModulesDir))
    return [];
  const dependents = [];
  const checkPkg = (pkgDir, pkgName) => {
    try {
      const manifestPath = import_node_path2.resolve(pkgDir, "package.json");
      if (import_node_fs3.existsSync(manifestPath)) {
        const pkgManifest = JSON.parse(import_node_fs3.readFileSync(manifestPath, "utf8"));
        const deps = {
          ...pkgManifest.dependencies,
          ...pkgManifest.peerDependencies
        };
        if (deps[targetPackageName]) {
          dependents.push({
            name: pkgName,
            path: `node_modules/${pkgName}`,
            spec: deps[targetPackageName]
          });
        }
      }
    } catch {}
  };
  try {
    const entries = import_node_fs3.readdirSync(nodeModulesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (entry.name.startsWith("@")) {
          const scopedDir = import_node_path2.resolve(nodeModulesDir, entry.name);
          try {
            const scopedEntries = import_node_fs3.readdirSync(scopedDir, {
              withFileTypes: true
            });
            for (const scopedEntry of scopedEntries) {
              if (scopedEntry.isDirectory()) {
                checkPkg(import_node_path2.resolve(scopedDir, scopedEntry.name), `${entry.name}/${scopedEntry.name}`);
              }
            }
          } catch {}
        } else if (entry.name !== targetPackageName && !entry.name.startsWith(".")) {
          checkPkg(import_node_path2.resolve(nodeModulesDir, entry.name), entry.name);
        }
      }
    }
  } catch {}
  return dependents;
}

// packages/why-override/src/doctor.js
function runDoctor(context) {
  const {
    workspaceRoot,
    manifest,
    selectors,
    reasonsBySelector,
    reasonDocument,
    reasonStoreFilename,
    reasonStoreMissing,
    reasonStoreWritable
  } = context;
  console.log(color.bold(`=== why-override Doctor ===
`));
  if (reasonStoreMissing) {
    console.log(`Reason Store: ${color.red("MISSING")} (${reasonStoreFilename})`);
  } else if (!reasonStoreWritable) {
    console.log(`Reason Store: ${color.red("MALFORMED")} (${reasonStoreFilename})`);
  } else {
    console.log(`Reason Store: ${color.green("HEALTHY")} (${reasonStoreFilename})`);
  }
  const activeKeys = new Set(selectors.map(selectorKey));
  console.log(`Total Overrides: ${selectors.length}`);
  console.log(`Total Stored Reasons: ${reasonDocument?.reasons?.length ?? 0}`);
  const orphaned = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        orphaned.push(recordSelector);
      }
    }
  }
  if (orphaned.length > 0) {
    console.log(`
${color.yellow(`Orphaned Records (${orphaned.length}):`)}`);
    for (const s of orphaned) {
      console.log(`  - ${formatSelector(s)} (run 'why-override prune' to remove)`);
    }
  }
  if (selectors.length > 0) {
    console.log(color.bold(`
Override Analysis:`));
  }
  for (const selector of selectors) {
    const key = selectorKey(selector);
    const displaySelector = formatSelector(selector);
    const reason = reasonsBySelector.get(key);
    const currentTarget = getOverrideTarget(manifest, selector);
    const pkgName = packageNameFromSegment(selector.at(-1) ?? "");
    console.log(`
${color.bold(displaySelector)}`);
    if (currentTarget) {
      console.log(`  Target: ${currentTarget}`);
    }
    if (reason) {
      console.log(`  Reason: ${reason}`);
    } else {
      console.log(`  Reason: ${color.red("UNDOCUMENTED")}`);
    }
    const lockfileDeps = findDependentsInLockfile(workspaceRoot, pkgName);
    const dependents = lockfileDeps !== null ? lockfileDeps : findDependentsInNodeModules(workspaceRoot, pkgName);
    if (dependents.length === 0) {
      console.log(`  Status: ${color.cyan("Safe to Remove")} (no parent packages found requesting "${pkgName}")`);
    } else {
      const unmet = [];
      for (const dep of dependents) {
        if (currentTarget && !isSatisfied(dep.spec, currentTarget)) {
          unmet.push(dep);
        }
      }
      if (unmet.length === 0 && currentTarget) {
        console.log(`  Status: ${color.green("Safe to Remove")} (all parent packages natively satisfy "${currentTarget}")`);
        console.log("  Dependents:");
        for (const dep of dependents) {
          console.log(`    - ${dep.name} requests "${dep.spec}"`);
        }
      } else {
        console.log(`  Status: ${color.yellow("Still Needed")}`);
        console.log("  Dependents requiring override:");
        for (const dep of unmet.length > 0 ? unmet : dependents) {
          console.log(`    - ${dep.name} requests "${dep.spec}"`);
        }
      }
    }
  }
  console.log(`
===========================`);
}
// packages/why-override/src/prune.js
var import_node_fs4 = require("node:fs");
function runPrune(context) {
  const {
    selectors,
    reasonDocument,
    reasonStorePath,
    reasonStoreFilename,
    reasonStoreMissing,
    reasonStoreWritable
  } = context;
  if (reasonStoreMissing) {
    console.log(`Reason store ${reasonStoreFilename} does not exist; nothing to prune.`);
    return;
  }
  if (!reasonStoreWritable) {
    console.error(color.red(`Error: Cannot prune because ${reasonStoreFilename} is malformed.`));
    process.exitCode = 1;
    return;
  }
  const activeKeys = new Set(selectors.map(selectorKey));
  const remainingReasons = [];
  const pruned = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        pruned.push(recordSelector);
        continue;
      }
    }
    remainingReasons.push(record);
  }
  if (pruned.length === 0) {
    console.log("No orphaned override reasons to prune.");
    return;
  }
  reasonDocument.reasons = remainingReasons;
  context.reasonText = `${JSON.stringify(reasonDocument, null, 2)}
`;
  import_node_fs4.writeFileSync(reasonStorePath, context.reasonText);
  for (const selector of pruned) {
    console.log(`Pruned orphaned reason for ${formatSelector(selector)}.`);
  }
  console.log(`Successfully pruned ${pruned.length} orphaned override ${pruned.length === 1 ? "record" : "records"} from ${reasonStoreFilename}.`);
}
// packages/why-override/src/table.js
function wrapText(text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let remaining = word;
    while (remaining.length > width) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(remaining.slice(0, width));
      remaining = remaining.slice(width);
    }
    if (!line) {
      line = remaining;
    } else if (line.length + 1 + remaining.length <= width) {
      line += ` ${remaining}`;
    } else {
      lines.push(line);
      line = remaining;
    }
  }
  if (line || lines.length === 0) {
    lines.push(line);
  }
  return lines;
}
function printOverrideTable(entries, workspaceRoot, manifest) {
  if (entries.length === 0) {
    return;
  }
  const headers = [
    "Package",
    "Override",
    "Installed",
    "Last installed",
    "Reason"
  ];
  const rows = entries.map(({ selector, reason }) => {
    const target = getOverrideTarget(manifest, selector) ?? "";
    const installed = getInstalledInfo(selector, workspaceRoot);
    const versionStyle = installed.version === undefined ? color.dim : installed.version === target ? color.green : color.yellow;
    return [
      { text: formatSelector(selector), style: color.bold },
      { text: target, style: color.magenta },
      { text: installed.version ?? "not installed", style: versionStyle },
      {
        text: installed.installedAt ? formatInstalledAt(installed.installedAt) : "-",
        style: color.dim
      },
      { text: reason.trim(), style: (text) => text }
    ];
  });
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => column === 4 ? 0 : row[column].text.length)));
  const fixedWidth = widths.slice(0, 4).reduce((sum, width) => sum + width + 3, 0) + 4;
  const longestReason = Math.max(headers[4].length, ...rows.map((row) => row[4].text.length));
  widths[4] = process.stdout.isTTY && process.stdout.columns ? Math.max(20, Math.min(longestReason, process.stdout.columns - fixedWidth)) : longestReason;
  const border = (left, middle, right) => color.dim(`${left}${widths.map((width) => "─".repeat(width + 2)).join(middle)}${right}`);
  const bar = color.dim("│");
  const renderLine = (cells) => `${bar}${cells.map(({ text, style }, column) => ` ${style(text)}${" ".repeat(widths[column] - text.length)} `).join(bar)}${bar}`;
  const output = [
    border("┌", "┬", "┐"),
    renderLine(headers.map((text) => ({ text, style: color.cyan }))),
    border("├", "┼", "┤")
  ];
  rows.forEach((row, rowIndex) => {
    if (rowIndex > 0) {
      output.push(border("├", "┼", "┤"));
    }
    const reasonLines = wrapText(row[4].text, widths[4]);
    reasonLines.forEach((reasonLine, index) => {
      output.push(renderLine(row.map((cell, column) => column === 4 ? { text: reasonLine, style: cell.style } : index === 0 ? cell : { text: "", style: cell.style })));
    });
  });
  output.push(border("└", "┴", "┘"));
  console.log(output.join(`
`));
  for (const entry of entries) {
    if (entry.workspacesText) {
      console.log(`Override ${formatSelector(entry.selector)}${entry.workspacesText}: ${entry.reason}`);
    }
  }
}
// packages/why-override/src/workspace.js
var import_node_fs5 = require("node:fs");
var import_node_path3 = require("node:path");
var import_node_url = require("node:url");
function findWorkspaceRoot() {
  let currentDir = import_node_path3.resolve(process.cwd());
  let nearestManifestDir;
  let workspaceRootDir;
  while (true) {
    const manifestPath = import_node_path3.resolve(currentDir, "package.json");
    if (import_node_fs5.existsSync(manifestPath)) {
      nearestManifestDir ??= currentDir;
      try {
        const parsed = JSON.parse(import_node_fs5.readFileSync(manifestPath, "utf8"));
        if (parsed?.workspaces !== undefined) {
          workspaceRootDir = currentDir;
        }
      } catch {}
    }
    if (import_node_fs5.existsSync(import_node_path3.resolve(currentDir, "pnpm-workspace.yaml"))) {
      workspaceRootDir = currentDir;
    }
    const parentDir = import_node_path3.dirname(currentDir);
    if (parentDir === currentDir) {
      break;
    }
    currentDir = parentDir;
  }
  return workspaceRootDir ?? nearestManifestDir ?? import_node_path3.resolve(import_node_path3.dirname(import_node_url.fileURLToPath("file:///home/je/projects/worktrees/56/packages/why-override/src/workspace.js")), "../../..");
}
function findReasonStorePath(root) {
  const candidates = [
    import_node_path3.resolve(root, ".override-reasons.json"),
    import_node_path3.resolve(root, ".override-reasons.jsonc"),
    import_node_path3.resolve(root, "override-reasons.json"),
    import_node_path3.resolve(root, "override-reasons.jsonc")
  ];
  for (const candidate of candidates) {
    if (import_node_fs5.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = { collectAllManifestSelectors: null, collectOverrideSelectors: null, findReasonStorePath: null, findWorkspaceRoot: null, formatInstalledAt: null, formatSelector: null, getExistingReasons: null, getInstalledInfo: null, getOverrideTarget: null, getPromptTimeoutSeconds: null, getRecordSelector: null, isUtcTimestamp: null, isValidReasonRecord: null, loadReasonStore: null, packageNameFromSegment: null, parseSelectorSegments: null, printOverrideTable: null, runCheck: null, runDoctor: null, runPrune: null, selectorKey: null, validateReasons: null, wrapText: null });
