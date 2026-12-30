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
  const text = `[why-override] Warning: ${message}`;
  const useWarnColor = Boolean(process.stderr.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb";
  console.warn(useWarnColor ? `\x1B[33;1m${text}\x1B[0m` : text);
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
function findTargetInObject(obj, selector, index) {
  if (index >= selector.length || obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return;
  }
  let key = "";
  for (let end = index + 1;end <= selector.length; end++) {
    key = end === index + 1 ? selector[index] : `${key}/${selector[end - 1]}`;
    if (!Object.hasOwn(obj, key))
      continue;
    const value = obj[key];
    if (end === selector.length) {
      if (typeof value === "string")
        return value;
      continue;
    }
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      const nested = findTargetInObject(value, selector, end);
      if (nested !== undefined)
        return nested;
    }
  }
  return;
}
function lookupTargetInObject(obj, selector) {
  return findTargetInObject(obj, selector, 0);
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

// packages/why-override/src/format.js
function escapeMarkdownCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
}
function formatCheckReport(report, format) {
  if (format === "json") {
    return JSON.stringify(report, null, 2);
  }
  const lines = [
    "### why-override check",
    "",
    `- **Status:** ${report.ok ? "PASS" : "FAIL"}`,
    `- **Reason store:** ${report.reasonStoreStatus} (\`${report.reasonStoreFilename}\`)`,
    `- **Total overrides:** ${report.totalOverrides}`
  ];
  if (report.undocumented.length > 0) {
    lines.push("", "**Undocumented:**");
    for (const item of report.undocumented) {
      lines.push(`- ${item.displaySelector}`);
    }
  }
  if (report.orphaned.length > 0) {
    lines.push("", "**Orphaned:**");
    for (const item of report.orphaned) {
      lines.push(`- ${item.displaySelector}`);
    }
  }
  if (report.expired.length > 0) {
    lines.push("", "**Expired:**");
    for (const item of report.expired) {
      lines.push(`- ${item.displaySelector} (expired ${item.expiresAt})`);
    }
  }
  return lines.join(`
`);
}
function formatDoctorReport(report, format) {
  if (format === "json") {
    return JSON.stringify(report, null, 2);
  }
  const lines = [
    "### why-override doctor",
    "",
    `- **Reason store:** ${report.reasonStoreStatus} (\`${report.reasonStoreFilename}\`)`,
    `- **Total overrides:** ${report.totalOverrides}`,
    `- **Total stored reasons:** ${report.totalStoredReasons}`
  ];
  if (report.orphaned.length > 0) {
    lines.push("", "**Orphaned records:**");
    for (const item of report.orphaned) {
      lines.push(`- ${item.displaySelector}`);
    }
  }
  if (report.overrides.length > 0) {
    lines.push("", "| Package | Target | Reason | Status |", "| --- | --- | --- | --- |");
    for (const item of report.overrides) {
      lines.push(`| ${escapeMarkdownCell(item.displaySelector)} | ${escapeMarkdownCell(item.target ?? "-")} | ${escapeMarkdownCell(item.reason ?? "UNDOCUMENTED")} | ${escapeMarkdownCell(item.status)} |`);
    }
  }
  return lines.join(`
`);
}

// packages/why-override/src/metadata.js
function isValidIsoExpiry(value) {
  if (typeof value !== "string") {
    return false;
  }
  const isoPattern = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/;
  if (!isoPattern.test(value)) {
    return false;
  }
  const parsedMs = Date.parse(value);
  if (Number.isNaN(parsedMs)) {
    return false;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(parsedMs).toISOString().slice(0, 10) === value;
  }
  return true;
}
function isValidRecordMetadata(record) {
  if (record.expiresAt !== undefined && !isValidIsoExpiry(record.expiresAt)) {
    return false;
  }
  if (record.ticket !== undefined && (typeof record.ticket !== "string" || record.ticket.trim() === "")) {
    return false;
  }
  if (record.cve !== undefined && (typeof record.cve !== "string" || record.cve.trim() === "")) {
    return false;
  }
  return true;
}
function isExpiredRecord(record, nowMs = Date.now()) {
  if (typeof record?.expiresAt !== "string") {
    return false;
  }
  const value = record.expiresAt;
  const expiryMs = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T23:59:59.999Z`) : Date.parse(value);
  return Number.isFinite(expiryMs) && expiryMs <= nowMs;
}

// packages/why-override/src/store.js
var import_node_fs2 = require("node:fs");

// packages/why-override/src/jsonc.js
function stripJsonc(text) {
  let uncommented = "";
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0;i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inLineComment) {
      if (ch === `
`) {
        inLineComment = false;
        uncommented += ch;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      uncommented += ch;
      if (escaped)
        escaped = false;
      else if (ch === "\\")
        escaped = true;
      else if (ch === '"')
        inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      uncommented += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    uncommented += ch;
  }
  let cleaned = "";
  inString = false;
  escaped = false;
  for (let i = 0;i < uncommented.length; i++) {
    const ch = uncommented[i];
    if (inString) {
      cleaned += ch;
      if (escaped)
        escaped = false;
      else if (ch === "\\")
        escaped = true;
      else if (ch === '"')
        inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ",") {
      let lookahead = i + 1;
      while (lookahead < uncommented.length && /\s/.test(uncommented[lookahead])) {
        lookahead++;
      }
      if (uncommented[lookahead] === "}" || uncommented[lookahead] === "]") {
        continue;
      }
    }
    cleaned += ch;
  }
  return cleaned;
}
function parseJsonc(text) {
  return JSON.parse(stripJsonc(text));
}

// packages/why-override/src/store.js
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
  if (selector === undefined || typeof record.reason !== "string" || record.reason.trim() === "" || !isUtcTimestamp(record.createdAt) || !isUtcTimestamp(record.updatedAt)) {
    return false;
  }
  if (record.target !== undefined && typeof record.target !== "string") {
    return false;
  }
  if (record.workspaces !== undefined && (!Array.isArray(record.workspaces) || record.workspaces.length === 0 || record.workspaces.some((w) => typeof w !== "string" || w.length === 0))) {
    return false;
  }
  return isValidRecordMetadata(record);
}
function getPromptTimeoutSeconds(manifest) {
  const defaultTimeout = 20;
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
    const isJsonc = String(reasonStoreFilename ?? reasonStorePath).endsWith(".jsonc");
    try {
      reasonDocument = isJsonc ? parseJsonc(reasonText) : JSON.parse(reasonText);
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
function runCheck(context, { format = "text" } = {}) {
  const {
    selectors,
    reasonsBySelector,
    reasonDocument,
    reasonStoreMissing,
    reasonStoreWritable,
    reasonStoreFilename
  } = context;
  let hasError = false;
  const reasonStoreStatus = reasonStoreMissing ? "MISSING" : !reasonStoreWritable ? "MALFORMED" : "HEALTHY";
  if (reasonStoreMissing) {
    if (format === "text") {
      console.error(color.red(`Error: Reason store ${reasonStoreFilename} does not exist.`));
    }
    hasError = true;
  } else if (!reasonStoreWritable) {
    if (format === "text") {
      console.error(color.red(`Error: Reason store ${reasonStoreFilename} is malformed.`));
    }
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
    if (format === "text") {
      for (const selector of undocumented) {
        console.error(color.red(`Error: undocumented override ${formatSelector(selector)} (missing reason in ${reasonStoreFilename})`));
      }
    }
  }
  const activeKeys = new Set(selectors.map(selectorKey));
  const orphaned = [];
  const expired = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        orphaned.push(recordSelector);
      } else if (isExpiredRecord(record)) {
        expired.push({
          selector: recordSelector,
          expiresAt: record.expiresAt
        });
      }
    }
  }
  if (orphaned.length > 0) {
    hasError = true;
    if (format === "text") {
      for (const selector of orphaned) {
        console.error(color.red(`Error: orphaned override reason for ${formatSelector(selector)} (selector no longer exists in package manifest)`));
      }
    }
  }
  if (expired.length > 0) {
    hasError = true;
    if (format === "text") {
      for (const item of expired) {
        console.error(color.red(`Error: override reason for ${formatSelector(item.selector)} expired on ${item.expiresAt}`));
      }
    }
  }
  if (format !== "text") {
    console.log(formatCheckReport({
      ok: !hasError,
      reasonStoreStatus,
      reasonStoreFilename,
      totalOverrides: selectors.length,
      undocumented: undocumented.map((selector) => ({
        selector,
        displaySelector: formatSelector(selector)
      })),
      orphaned: orphaned.map((selector) => ({
        selector,
        displaySelector: formatSelector(selector)
      })),
      expired: expired.map((item) => ({
        selector: item.selector,
        displaySelector: formatSelector(item.selector),
        expiresAt: item.expiresAt
      }))
    }, format));
  }
  if (hasError) {
    process.exitCode = 1;
    return false;
  }
  if (format === "text") {
    if (selectors.length === 0) {
      console.log(color.green("✓ No overrides declared; reason store is clean."));
    } else {
      console.log(color.green(`✓ All ${selectors.length} override ${selectors.length === 1 ? "reason is" : "reasons are"} documented and up to date.`));
    }
  }
  return true;
}
// packages/why-override/src/doctor-deps.js
var import_node_fs4 = require("node:fs");
var import_node_path3 = require("node:path");

// packages/why-override/src/doctor-lockfiles.js
var import_node_fs3 = require("node:fs");
var import_node_path2 = require("node:path");

// packages/why-override/src/doctor-jsonc.js
function stripJsonc2(text) {
  let output = "";
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0;i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inLineComment) {
      if (ch === `
`) {
        inLineComment = false;
        output += ch;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      output += ch;
      if (escaped)
        escaped = false;
      else if (ch === "\\")
        escaped = true;
      else if (ch === '"')
        inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      output += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    output += ch;
  }
  return stripTrailingCommas(output);
}
function stripTrailingCommas(text) {
  let output = "";
  let inString = false;
  let escaped = false;
  for (let i = 0;i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      output += ch;
      if (escaped)
        escaped = false;
      else if (ch === "\\")
        escaped = true;
      else if (ch === '"')
        inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      output += ch;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j]))
        j++;
      if (text[j] === "}" || text[j] === "]") {
        continue;
      }
    }
    output += ch;
  }
  return output;
}

// packages/why-override/src/doctor-scope.js
function normalizeParentNames(parentSegments = []) {
  return parentSegments.filter((segment) => segment !== ".").map((segment) => packageNameFromSegment(segment)).filter(Boolean);
}
function packageNameFromKey(rawKey) {
  const key = String(rawKey).trim().replace(/^['"]|['"]$/g, "").replace(/\(.*$/, "");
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
function packageChainFromPath(path) {
  if (typeof path !== "string")
    return [];
  return path.split("node_modules/").slice(1).map((part) => part.replace(/\/$/, "")).filter(Boolean);
}
function matchesParent(name, path, parentNames) {
  if (parentNames.length === 0)
    return true;
  if (packageNameFromSegment(name) !== parentNames.at(-1))
    return false;
  if (parentNames.length === 1)
    return true;
  const chain = packageChainFromPath(path);
  if (chain.length < parentNames.length)
    return true;
  return parentNames.every((parent, index) => chain[chain.length - parentNames.length + index] === parent);
}

// packages/why-override/src/doctor-yarn.js
function parseYarnDependencyLine(line) {
  let rest = line.trim();
  let name;
  if (rest.startsWith('"') || rest.startsWith("'")) {
    const quote = rest[0];
    const end = rest.indexOf(quote, 1);
    if (end < 0)
      return null;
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
  if (rest.startsWith(":"))
    rest = rest.slice(1).trim();
  const spec = rest.replace(/^['"]|['"]$/g, "").replace(/^npm:/, "").trim();
  return name && spec ? { name, spec } : null;
}
function parseYarnLockfile(text, targetPackageName) {
  const dependents = [];
  let pkgName = null;
  let inDeps = false;
  let depsIndent = -1;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#"))
      continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      pkgName = null;
      inDeps = false;
      if (!trimmed.endsWith(":") || trimmed === "__metadata:")
        continue;
      const descriptorList = trimmed.slice(0, -1);
      const first = descriptorList.split(",")[0].trim().replace(/^['"]|['"]$/g, "");
      if (first)
        pkgName = packageNameFromKey(first);
      continue;
    }
    if (!pkgName)
      continue;
    if (/^(dependencies|optionalDependencies|peerDependencies):$/.test(trimmed)) {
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
          spec: dep.spec
        });
      }
    }
  }
  return dependents;
}

// packages/why-override/src/doctor-lockfiles.js
function pushUnmetDeps(dependents, name, path, info, targetPackageName) {
  const deps = {
    ...info?.dependencies,
    ...info?.peerDependencies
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
      if (!pkgPath)
        continue;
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
            spec: info.requires[targetPackageName]
          });
        }
        if (info?.dependencies)
          scan(info.dependencies, name);
      }
    };
    scan(lockfile.dependencies);
    return dependents;
  }
  return dependents;
}
function parseBunLockfile(text, targetPackageName) {
  const lockfile = JSON.parse(stripJsonc2(text));
  const dependents = [];
  for (const [key, value] of Object.entries(lockfile.packages ?? {})) {
    const info = Array.isArray(value) ? value[2] : value;
    if (!info || typeof info !== "object")
      continue;
    const ident = Array.isArray(value) ? value[0] : key;
    const name = info.name ?? packageNameFromKey(ident ?? key);
    pushUnmetDeps(dependents, name, `node_modules/${name}`, info, targetPackageName);
  }
  return dependents;
}
function parsePnpmLockfile(text, targetPackageName) {
  const dependents = [];
  const seen = new Set;
  let section = null;
  let pkgName = null;
  let inDeps = false;
  let depsIndent = -1;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#"))
      continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      section = trimmed === "packages:" ? "packages" : trimmed === "snapshots:" ? "snapshots" : null;
      pkgName = null;
      inDeps = false;
      continue;
    }
    if (!section)
      continue;
    if (indent === 2 && trimmed.endsWith(":")) {
      pkgName = packageNameFromKey(trimmed.slice(0, -1));
      inDeps = false;
      continue;
    }
    if (!pkgName)
      continue;
    if (/^(dependencies|optionalDependencies|peerDependencies):$/.test(trimmed)) {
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
      if (!entry)
        continue;
      const depName = entry[2].trim();
      if (depName !== targetPackageName)
        continue;
      const spec = entry[3].trim().replace(/^['"]|['"]$/g, "").replace(/\(.*$/, "");
      if (!spec)
        continue;
      const dedupeKey = `${pkgName}\x00${spec}`;
      if (seen.has(dedupeKey))
        continue;
      seen.add(dedupeKey);
      dependents.push({
        name: pkgName,
        path: `node_modules/${pkgName}`,
        spec
      });
    }
  }
  return dependents;
}
var LOCKFILE_PARSERS = [
  ["package-lock.json", parseNpmLockfile],
  ["pnpm-lock.yaml", parsePnpmLockfile],
  ["yarn.lock", parseYarnLockfile],
  ["bun.lock", parseBunLockfile]
];
function findDependentsInLockfile(workspaceRoot, targetPackageName, parentSegments = []) {
  const parentNames = normalizeParentNames(parentSegments);
  for (const [filename, parser] of LOCKFILE_PARSERS) {
    const lockfilePath = import_node_path2.resolve(workspaceRoot, filename);
    if (!import_node_fs3.existsSync(lockfilePath))
      continue;
    try {
      const dependents = parser(import_node_fs3.readFileSync(lockfilePath, "utf8"), targetPackageName);
      return dependents.filter((dep) => matchesParent(dep.name, dep.path, parentNames));
    } catch {
      return null;
    }
  }
  return null;
}

// packages/why-override/src/doctor-semver.js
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
function satisfiesCaret(spec, target) {
  if (compareVersions(target, spec) < 0)
    return false;
  if (spec.major > 0)
    return target.major === spec.major;
  if (spec.minor > 0) {
    return target.major === 0 && target.minor === spec.minor;
  }
  return target.major === 0 && target.minor === 0 && target.patch === spec.patch;
}
function satisfiesTilde(spec, target) {
  return target.major === spec.major && target.minor === spec.minor && compareVersions(target, spec) >= 0;
}
function satisfiesComparator(comparator, target) {
  const token = comparator.trim();
  if (!token)
    return false;
  const lowered = token.toLowerCase();
  if (lowered === "*" || lowered === "x" || lowered === "latest") {
    return true;
  }
  if (token.startsWith("^")) {
    const spec = parseSemver(token.slice(1));
    return spec ? satisfiesCaret(spec, target) : false;
  }
  if (token.startsWith("~")) {
    const spec = parseSemver(token.slice(1));
    return spec ? satisfiesTilde(spec, target) : false;
  }
  const match = token.match(/^(>=|<=|>|<|=)?(.*)$/);
  const operator = match[1] ?? "=";
  const spec = parseSemver(match[2]);
  if (!spec)
    return false;
  const comparison = compareVersions(target, spec);
  if (operator === ">=")
    return comparison >= 0;
  if (operator === "<=")
    return comparison <= 0;
  if (operator === ">")
    return comparison > 0;
  if (operator === "<")
    return comparison < 0;
  return comparison === 0;
}
function satisfiesBranch(branch, target) {
  const trimmed = branch.trim();
  if (!trimmed)
    return false;
  const hyphen = trimmed.match(/^(\S+)\s+-\s+(\S+)$/);
  if (hyphen) {
    const min = parseSemver(hyphen[1]);
    const max = parseSemver(hyphen[2]);
    if (!min || !max)
      return false;
    return compareVersions(target, min) >= 0 && compareVersions(target, max) <= 0;
  }
  const normalized = trimmed.replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1");
  return normalized.split(/\s+/).filter(Boolean).every((part) => satisfiesComparator(part, target));
}
function isSatisfied(requestedSpec, targetVersion) {
  const target = parseSemver(targetVersion);
  if (!target)
    return false;
  const spec = String(requestedSpec).trim();
  if (!spec)
    return false;
  return spec.split("||").some((branch) => satisfiesBranch(branch, target));
}

// packages/why-override/src/doctor-deps.js
function findDependentsInNodeModules(workspaceRoot, targetPackageName, parentSegments = []) {
  const nodeModulesDir = import_node_path3.resolve(workspaceRoot, "node_modules");
  if (!import_node_fs4.existsSync(nodeModulesDir))
    return [];
  const parentNames = normalizeParentNames(parentSegments);
  const dependents = [];
  const visited = new Set;
  const scan = (dir, chain) => {
    let entries;
    try {
      entries = import_node_fs4.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink())
        continue;
      if (entry.name === ".pnpm") {
        const pnpmDir = import_node_path3.resolve(dir, ".pnpm");
        try {
          for (const pnpmEntry of import_node_fs4.readdirSync(pnpmDir, {
            withFileTypes: true
          })) {
            if (pnpmEntry.isDirectory()) {
              scan(import_node_path3.resolve(pnpmDir, pnpmEntry.name, "node_modules"), chain);
            }
          }
        } catch {}
        continue;
      }
      if (entry.name.startsWith("."))
        continue;
      if (entry.name.startsWith("@")) {
        const scopedDir = import_node_path3.resolve(dir, entry.name);
        try {
          for (const scopedEntry of import_node_fs4.readdirSync(scopedDir, {
            withFileTypes: true
          })) {
            if (scopedEntry.isDirectory() || scopedEntry.isSymbolicLink()) {
              checkPkg(import_node_path3.resolve(scopedDir, scopedEntry.name), `${entry.name}/${scopedEntry.name}`, chain);
            }
          }
        } catch {}
        continue;
      }
      checkPkg(import_node_path3.resolve(dir, entry.name), entry.name, chain);
    }
  };
  const checkPkg = (pkgDir, pkgName, chain) => {
    let realDir = pkgDir;
    try {
      realDir = import_node_fs4.realpathSync(pkgDir);
    } catch {}
    const visitKey = `${realDir}\x00${chain.join("/")}`;
    if (visited.has(visitKey))
      return;
    visited.add(visitKey);
    try {
      const manifestPath = import_node_path3.resolve(pkgDir, "package.json");
      if (import_node_fs4.existsSync(manifestPath)) {
        const manifest = JSON.parse(import_node_fs4.readFileSync(manifestPath, "utf8"));
        const deps = {
          ...manifest.dependencies,
          ...manifest.peerDependencies
        };
        const spec = deps[targetPackageName];
        const fullChain = [...chain, pkgName];
        const pkgPath = `node_modules/${fullChain.join("/node_modules/")}`;
        if (pkgName !== targetPackageName && typeof spec === "string" && matchesParent(pkgName, pkgPath, parentNames)) {
          dependents.push({ name: pkgName, path: pkgPath, spec });
        }
      }
    } catch {}
    const nestedDir = import_node_path3.resolve(pkgDir, "node_modules");
    if (import_node_fs4.existsSync(nestedDir)) {
      scan(nestedDir, [...chain, pkgName]);
    }
  };
  scan(nodeModulesDir, []);
  return dependents;
}

// packages/why-override/src/doctor.js
function analyzeDoctor(context) {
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
  const reasonStoreStatus = reasonStoreMissing ? "MISSING" : !reasonStoreWritable ? "MALFORMED" : "HEALTHY";
  const activeKeys = new Set(selectors.map(selectorKey));
  const orphaned = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        orphaned.push({
          selector: recordSelector,
          displaySelector: formatSelector(recordSelector)
        });
      }
    }
  }
  const overrides = selectors.map((selector) => {
    const key = selectorKey(selector);
    const displaySelector = formatSelector(selector);
    const reason = reasonsBySelector.get(key) ?? null;
    const target = getOverrideTarget(manifest, selector) ?? null;
    const normalizedSelector = selector.filter((segment) => segment !== ".");
    const pkgName = packageNameFromSegment(normalizedSelector.at(-1) ?? "");
    const parentSegments = normalizedSelector.slice(0, -1);
    if (!pkgName) {
      return {
        selector,
        displaySelector,
        target,
        reason,
        status: "Unknown",
        detail: "selector does not identify a package",
        dependents: []
      };
    }
    const lockfileDeps = findDependentsInLockfile(workspaceRoot, pkgName, parentSegments);
    const dependents = lockfileDeps !== null ? lockfileDeps : findDependentsInNodeModules(workspaceRoot, pkgName, parentSegments);
    let status = "Still Needed";
    let detail = "";
    let relevantDependents = dependents;
    if (dependents.length === 0) {
      status = "Safe to Remove";
      detail = `no parent packages found requesting "${pkgName}"`;
    } else {
      const unmet = [];
      for (const dep of dependents) {
        if (target && !isSatisfied(dep.spec, target)) {
          unmet.push(dep);
        }
      }
      if (unmet.length === 0 && target) {
        status = "Safe to Remove";
        detail = `all parent packages natively satisfy "${target}"`;
      } else {
        relevantDependents = unmet.length > 0 ? unmet : dependents;
      }
    }
    return {
      selector,
      displaySelector,
      target,
      reason,
      status,
      detail,
      dependents: relevantDependents
    };
  });
  return {
    reasonStoreStatus,
    reasonStoreFilename,
    totalOverrides: selectors.length,
    totalStoredReasons: reasonDocument?.reasons?.length ?? 0,
    orphaned,
    overrides
  };
}
function runDoctor(context, { format = "text", check = false } = {}) {
  const report = analyzeDoctor(context);
  const hasFailures = report.reasonStoreStatus !== "HEALTHY" || report.overrides.some((item) => item.status === "Safe to Remove" || item.reason === null);
  if (format !== "text") {
    console.log(formatDoctorReport(report, format));
    if (check && hasFailures) {
      process.exitCode = 1;
    }
    return !hasFailures;
  }
  console.log(color.bold(`=== why-override Doctor ===
`));
  const storeColor = report.reasonStoreStatus === "HEALTHY" ? color.green : color.red;
  console.log(`Reason Store: ${storeColor(report.reasonStoreStatus)} (${report.reasonStoreFilename})`);
  console.log(`Total Overrides: ${report.totalOverrides}`);
  console.log(`Total Stored Reasons: ${report.totalStoredReasons}`);
  if (report.orphaned.length > 0) {
    console.log(`
${color.yellow(`Orphaned Records (${report.orphaned.length}):`)}`);
    for (const s of report.orphaned) {
      console.log(`  - ${s.displaySelector} (run 'why-override prune' to remove)`);
    }
  }
  if (report.overrides.length > 0) {
    console.log(color.bold(`
Override Analysis:`));
  }
  for (const item of report.overrides) {
    console.log(`
${color.bold(item.displaySelector)}`);
    if (item.target) {
      console.log(`  Target: ${item.target}`);
    }
    if (item.reason) {
      console.log(`  Reason: ${item.reason}`);
    } else {
      console.log(`  Reason: ${color.red("UNDOCUMENTED")}`);
    }
    if (item.status === "Safe to Remove") {
      const badgeColor = item.dependents.length === 0 ? color.cyan : color.green;
      console.log(`  Status: ${badgeColor("Safe to Remove")} (${item.detail})`);
      if (item.dependents.length > 0) {
        console.log("  Dependents:");
        for (const dep of item.dependents) {
          console.log(`    - ${dep.name} requests "${dep.spec}"`);
        }
      }
    } else {
      console.log(`  Status: ${color.yellow("Still Needed")}`);
      console.log("  Dependents requiring override:");
      for (const dep of item.dependents) {
        console.log(`    - ${dep.name} requests "${dep.spec}"`);
      }
    }
  }
  console.log(`
===========================`);
  if (check && hasFailures) {
    process.exitCode = 1;
  }
  return !hasFailures;
}
// packages/why-override/src/prune.js
var import_node_fs5 = require("node:fs");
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
  import_node_fs5.writeFileSync(reasonStorePath, context.reasonText);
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
function resolveOverrideSpec(target, manifest) {
  if (!target.startsWith("$"))
    return target;
  const ref = target.slice(1);
  const resolved = manifest?.dependencies?.[ref] ?? manifest?.devDependencies?.[ref];
  return typeof resolved === "string" ? resolved : target;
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
    const targetSpec = resolveOverrideSpec(target, manifest);
    const installed = getInstalledInfo(selector, workspaceRoot);
    const versionStyle = installed.version === undefined ? color.dim : target !== "" && isSatisfied(targetSpec, installed.version) ? color.green : color.yellow;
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
var import_node_fs6 = require("node:fs");
var import_node_path4 = require("node:path");
function findWorkspaceRoot() {
  let currentDir = import_node_path4.resolve(process.cwd());
  let nearestManifestDir;
  let workspaceRootDir;
  while (true) {
    const manifestPath = import_node_path4.resolve(currentDir, "package.json");
    if (import_node_fs6.existsSync(manifestPath)) {
      nearestManifestDir ??= currentDir;
      try {
        const parsed = JSON.parse(import_node_fs6.readFileSync(manifestPath, "utf8"));
        if (parsed?.workspaces !== undefined) {
          workspaceRootDir = currentDir;
        }
      } catch {}
    }
    if (import_node_fs6.existsSync(import_node_path4.resolve(currentDir, "pnpm-workspace.yaml"))) {
      workspaceRootDir = currentDir;
    }
    const parentDir = import_node_path4.dirname(currentDir);
    if (parentDir === currentDir) {
      break;
    }
    currentDir = parentDir;
  }
  return workspaceRootDir ?? nearestManifestDir ?? import_node_path4.resolve(process.cwd());
}
function findReasonStorePath(root) {
  const candidates = [
    import_node_path4.resolve(root, ".override-reasons.json"),
    import_node_path4.resolve(root, ".override-reasons.jsonc"),
    import_node_path4.resolve(root, "override-reasons.json"),
    import_node_path4.resolve(root, "override-reasons.jsonc")
  ];
  for (const candidate of candidates) {
    if (import_node_fs6.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = { collectAllManifestSelectors: null, collectOverrideSelectors: null, findReasonStorePath: null, findWorkspaceRoot: null, formatInstalledAt: null, formatSelector: null, getExistingReasons: null, getInstalledInfo: null, getOverrideTarget: null, getPromptTimeoutSeconds: null, getRecordSelector: null, isUtcTimestamp: null, isValidReasonRecord: null, loadReasonStore: null, packageNameFromSegment: null, parseSelectorSegments: null, printOverrideTable: null, runCheck: null, runDoctor: null, runPrune: null, selectorKey: null, validateReasons: null, wrapText: null });
