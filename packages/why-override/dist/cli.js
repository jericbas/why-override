#!/usr/bin/env node

// packages/why-override/src/cli.js
import { readFileSync as readFileSync7, writeFileSync as writeFileSync5 } from "node:fs";
import { basename as basename2, resolve as resolve6 } from "node:path";
import { createInterface } from "node:readline/promises";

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
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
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
  const packageDir = resolve(workspaceRoot, "node_modules", name);
  try {
    const { version } = JSON.parse(readFileSync(resolve(packageDir, "package.json"), "utf8"));
    return { name, version, installedAt: statSync(packageDir).mtime };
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
function getOutputFormat(argv = process.argv) {
  if (argv.includes("--json")) {
    return "json";
  }
  if (argv.includes("--markdown")) {
    return "markdown";
  }
  return "text";
}
function escapeMarkdownCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
}
function buildOverrideRows(entries, workspaceRoot, manifest) {
  return entries.map(({ selector, reason, workspacesText }) => {
    const target = getOverrideTarget(manifest, selector) ?? "";
    const installed = getInstalledInfo(selector, workspaceRoot);
    return {
      selector,
      displaySelector: formatSelector(selector),
      target,
      installedVersion: installed.version ?? null,
      lastInstalled: installed.installedAt ? formatInstalledAt(installed.installedAt) : null,
      reason: reason.trim(),
      ...workspacesText ? { workspacesText } : {}
    };
  });
}
function formatOverridesMarkdown(rows) {
  if (rows.length === 0) {
    return "No documented overrides found.";
  }
  const lines = [
    "| Package | Override | Installed | Last installed | Reason |",
    "| --- | --- | --- | --- | --- |"
  ];
  for (const row of rows) {
    lines.push(`| ${escapeMarkdownCell(row.displaySelector)} | ${escapeMarkdownCell(row.target)} | ${escapeMarkdownCell(row.installedVersion ?? "not installed")} | ${escapeMarkdownCell(row.lastInstalled ?? "-")} | ${escapeMarkdownCell(row.reason)} |`);
  }
  return lines.join(`
`);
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
var DEFAULT_REVIEW_DAYS = 30;
function getReviewDays(manifest) {
  const configured = manifest?.config?.["why-override"]?.reviewDays;
  if (configured === undefined) {
    return DEFAULT_REVIEW_DAYS;
  }
  const days = Number(configured);
  if ((typeof configured === "string" || typeof configured === "number") && Number.isFinite(days) && Number.isInteger(days) && days > 0) {
    return days;
  }
  warnDiagnostic(`invalid override reviewDays ${JSON.stringify(configured)}; using default ${DEFAULT_REVIEW_DAYS} days.`);
  return DEFAULT_REVIEW_DAYS;
}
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
import { readFileSync as readFileSync2 } from "node:fs";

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
    reasonText = readFileSync2(reasonStorePath, "utf8");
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
import { existsSync as existsSync2, readdirSync, readFileSync as readFileSync4, realpathSync } from "node:fs";
import { resolve as resolve3 } from "node:path";

// packages/why-override/src/doctor-lockfiles.js
import { existsSync, readFileSync as readFileSync3 } from "node:fs";
import { resolve as resolve2 } from "node:path";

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
    const lockfilePath = resolve2(workspaceRoot, filename);
    if (!existsSync(lockfilePath))
      continue;
    try {
      const dependents = parser(readFileSync3(lockfilePath, "utf8"), targetPackageName);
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
  const nodeModulesDir = resolve3(workspaceRoot, "node_modules");
  if (!existsSync2(nodeModulesDir))
    return [];
  const parentNames = normalizeParentNames(parentSegments);
  const dependents = [];
  const visited = new Set;
  const scan = (dir, chain) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink())
        continue;
      if (entry.name === ".pnpm") {
        const pnpmDir = resolve3(dir, ".pnpm");
        try {
          for (const pnpmEntry of readdirSync(pnpmDir, {
            withFileTypes: true
          })) {
            if (pnpmEntry.isDirectory()) {
              scan(resolve3(pnpmDir, pnpmEntry.name, "node_modules"), chain);
            }
          }
        } catch {}
        continue;
      }
      if (entry.name.startsWith("."))
        continue;
      if (entry.name.startsWith("@")) {
        const scopedDir = resolve3(dir, entry.name);
        try {
          for (const scopedEntry of readdirSync(scopedDir, {
            withFileTypes: true
          })) {
            if (scopedEntry.isDirectory() || scopedEntry.isSymbolicLink()) {
              checkPkg(resolve3(scopedDir, scopedEntry.name), `${entry.name}/${scopedEntry.name}`, chain);
            }
          }
        } catch {}
        continue;
      }
      checkPkg(resolve3(dir, entry.name), entry.name, chain);
    }
  };
  const checkPkg = (pkgDir, pkgName, chain) => {
    let realDir = pkgDir;
    try {
      realDir = realpathSync(pkgDir);
    } catch {}
    const visitKey = `${realDir}\x00${chain.join("/")}`;
    if (visited.has(visitKey))
      return;
    visited.add(visitKey);
    try {
      const manifestPath = resolve3(pkgDir, "package.json");
      if (existsSync2(manifestPath)) {
        const manifest = JSON.parse(readFileSync4(manifestPath, "utf8"));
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
    const nestedDir = resolve3(pkgDir, "node_modules");
    if (existsSync2(nestedDir)) {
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

// packages/why-override/src/enforce.js
import { writeFileSync as writeFileSync2 } from "node:fs";

// packages/why-override/src/prompt.js
import { clearLine, cursorTo, moveCursor } from "node:readline";
function debounce(fn, waitMs = 300) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
  debounced.cancel = () => {
    clearTimeout(timer);
  };
  return debounced;
}
async function promptWithCountdown({
  promptInterface,
  promptTimeoutSeconds,
  formatQuestion,
  timeoutMessage
}) {
  if (!promptInterface) {
    return;
  }
  let timeoutHandle;
  let countdownHandle;
  const timeoutToken = Symbol("prompt-timeout");
  const closeToken = Symbol("prompt-close");
  let deadline = Date.now() + promptTimeoutSeconds * 1000;
  const renderQuestion = (secondsLeft) => {
    if (!process.stdout.isTTY) {
      return;
    }
    const rowsBelowQuestion = promptInterface.getCursorPos().rows;
    process.stdout.write("\x1B7");
    moveCursor(process.stdout, 0, -rowsBelowQuestion);
    cursorTo(process.stdout, 0);
    clearLine(process.stdout, 0);
    process.stdout.write(formatQuestion(secondsLeft));
    process.stdout.write("\x1B8");
  };
  let resolveTimeoutPromise;
  const timeoutPromise = new Promise((resolve) => {
    resolveTimeoutPromise = resolve;
  });
  const armTimeout = () => {
    clearTimeout(timeoutHandle);
    const msRemaining = Math.max(0, deadline - Date.now());
    timeoutHandle = setTimeout(() => resolveTimeoutPromise(timeoutToken), msRemaining);
  };
  armTimeout();
  if (process.stdout.isTTY) {
    countdownHandle = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      renderQuestion(secondsLeft);
    }, 1000);
  }
  const debouncedResetTimer = debounce(() => {
    deadline = Date.now() + promptTimeoutSeconds * 1000;
    armTimeout();
    renderQuestion(promptTimeoutSeconds);
  }, 300);
  const onInput = () => {
    deadline = Date.now() + promptTimeoutSeconds * 1000;
    clearTimeout(timeoutHandle);
    debouncedResetTimer();
  };
  process.stdin.on("data", onInput);
  let response;
  try {
    const questionPromise = promptInterface.question(`${formatQuestion(promptTimeoutSeconds)}
`).catch(() => closeToken);
    response = await Promise.race([questionPromise, timeoutPromise]);
  } finally {
    process.stdin.removeListener("data", onInput);
    debouncedResetTimer.cancel();
    clearTimeout(timeoutHandle);
    clearInterval(countdownHandle);
  }
  if (response === timeoutToken) {
    if (timeoutMessage) {
      console.warn(timeoutMessage);
    }
    promptInterface.close();
    return;
  }
  if (response === closeToken) {
    return;
  }
  return response;
}
var DEFAULT_PROMPT_QUESTION = "Why do you need to override this?";
function getPromptQuestion(manifest) {
  const envQuestion = process.env.OVERRIDE_QUESTION;
  const projectQuestion = manifest?.config?.["why-override"]?.question;
  const configured = envQuestion !== undefined ? envQuestion : projectQuestion;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim();
  }
  return DEFAULT_PROMPT_QUESTION;
}
async function askForExplanation({
  promptInterface,
  promptTimeoutSeconds,
  promptQuestion = DEFAULT_PROMPT_QUESTION,
  reasonDocument,
  displaySelector
}) {
  if (!promptInterface) {
    return;
  }
  const existingReasons = getExistingReasons(reasonDocument);
  if (existingReasons.length > 0) {
    console.log("Existing reasons:");
    existingReasons.forEach((reason, index) => {
      console.log(`  ${index + 1}) ${reason}`);
    });
    console.log(color.dim(`Type a reason, or enter 1-${existingReasons.length} to select an existing one.`));
  }
  const question = typeof promptQuestion === "string" && promptQuestion.trim().length > 0 ? promptQuestion.trim() : DEFAULT_PROMPT_QUESTION;
  const formatQuestion = (secondsLeft) => `${color.cyan(question)} ${color.yellow(color.bold(displaySelector))} ${color.dim(`(auto-skips in ${secondsLeft}s)`)}`;
  const timeoutMessage = `Timed out after ${promptTimeoutSeconds} seconds; skipping ${displaySelector}.`;
  const response = await promptWithCountdown({
    promptInterface,
    promptTimeoutSeconds,
    formatQuestion,
    timeoutMessage
  });
  if (response === undefined) {
    return;
  }
  const trimmed = response.trim();
  const optionMatch = trimmed.match(/^#?([1-9]\d*)$/);
  if (optionMatch) {
    const optionIndex = Number(optionMatch[1]) - 1;
    if (optionIndex >= 0 && optionIndex < existingReasons.length) {
      const selected = existingReasons[optionIndex];
      console.log(`Selected: ${selected}`);
      return selected;
    }
  }
  return trimmed;
}

// packages/why-override/src/refresh.js
import { writeFileSync } from "node:fs";

// packages/why-override/src/selection.js
function parsePackageSelection(input, selectors) {
  const trimmed = input.trim();
  if (trimmed === "") {
    return [];
  }
  if (trimmed.toLowerCase() === "all" || trimmed === "*") {
    return [...selectors];
  }
  const exactIndex = selectors.findIndex((sel) => formatSelector(sel) === trimmed || formatSelector(sel).replace(/"/g, "") === trimmed || sel.join(" > ") === trimmed);
  if (exactIndex >= 0) {
    return [selectors[exactIndex]];
  }
  const selectedIndices = new Set;
  const tokens = trimmed.split(/[\s,]+/).filter(Boolean);
  for (const token of tokens) {
    const rangeMatch = token.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > selectors.length || start > end) {
        return;
      }
      for (let i = start;i <= end; i++) {
        selectedIndices.add(i - 1);
      }
    } else {
      const singleMatch = token.match(/^#?(\d+)$/);
      if (singleMatch) {
        const index = Number(singleMatch[1]) - 1;
        if (index < 0 || index >= selectors.length) {
          return;
        }
        selectedIndices.add(index);
      } else {
        const unquoted = token.replace(/^["']|["']$/g, "");
        const matchedIndex = selectors.findIndex((sel) => sel.includes(unquoted) || formatSelector(sel).replace(/"/g, "") === unquoted);
        if (matchedIndex >= 0) {
          selectedIndices.add(matchedIndex);
        } else {
          return;
        }
      }
    }
  }
  if (selectedIndices.size === 0) {
    return;
  }
  return selectors.filter((_, idx) => selectedIndices.has(idx));
}
async function askForPackageSelection({
  promptInterface,
  promptTimeoutSeconds,
  selectors,
  reasonsBySelector
}) {
  if (!promptInterface) {
    return;
  }
  console.log("Select package(s) to refresh:");
  selectors.forEach((selector, index) => {
    const key = selectorKey(selector);
    const existing = reasonsBySelector.get(key);
    const reasonPreview = existing ? color.dim(` (${existing.trim()})`) : "";
    console.log(`  ${index + 1}) ${color.bold(formatSelector(selector))}${reasonPreview}`);
  });
  console.log(color.dim(`Enter package number(s) separated by commas (e.g. 1, 2), a range (e.g. 1-${selectors.length}), or 'all'. Press Enter to cancel.`));
  while (true) {
    const formatQuestion = (secondsLeft) => `${color.cyan("Which package(s) do you want to refresh?")} ${color.dim(`(auto-skips in ${secondsLeft}s)`)}`;
    const timeoutMessage = `Timed out after ${promptTimeoutSeconds} seconds; skipping refresh.`;
    const response = await promptWithCountdown({
      promptInterface,
      promptTimeoutSeconds,
      formatQuestion,
      timeoutMessage
    });
    if (response === undefined) {
      return;
    }
    if (response.trim() === "") {
      console.log("No packages selected; skipping.");
      return;
    }
    const selected = parsePackageSelection(response, selectors);
    if (selected && selected.length > 0) {
      return selected;
    }
    console.warn(color.yellow(`Invalid selection "${response.trim()}". Please enter numbers 1-${selectors.length}, ranges, or 'all'.`));
  }
}

// packages/why-override/src/refresh.js
function ensureReasonStoreWritable(context) {
  if (context.reasonStoreWritable !== false)
    return true;
  warnDiagnostic(`cannot save reasons because ${context.reasonStoreFilename} is malformed; leaving it unchanged.`);
  process.exitCode = 1;
  return false;
}
function updateSelectorReason(context, selector, explanation) {
  const { manifest, reasonDocument, reasonsBySelector, reasonStorePath } = context;
  const key = selectorKey(selector);
  const recordIndex = reasonDocument.reasons.findLastIndex((record) => isValidReasonRecord(record) && selectorKey(getRecordSelector(record)) === key);
  const displaySelector = formatSelector(selector);
  const currentTarget = getOverrideTarget(manifest, selector);
  if (recordIndex >= 0) {
    const record = reasonDocument.reasons[recordIndex];
    const targetChanged = currentTarget !== undefined && currentTarget !== record.target;
    if (explanation === record.reason && !targetChanged) {
      console.log(`Reason unchanged for ${displaySelector}.`);
      return false;
    }
    const updatedAt = new Date().toISOString();
    record.reason = explanation;
    record.updatedAt = updatedAt;
    if (currentTarget !== undefined) {
      record.target = currentTarget;
    }
    context.reasonText = `${JSON.stringify(reasonDocument, null, 2)}
`;
    reasonsBySelector.set(key, explanation);
    console.log(`Refreshed reason for ${displaySelector}.`);
    return true;
  }
  const timestamp = new Date().toISOString();
  const record = {
    selector,
    reason: explanation,
    ...currentTarget !== undefined ? { target: currentTarget } : {},
    createdAt: timestamp,
    updatedAt: timestamp
  };
  reasonDocument.reasons.push(record);
  context.reasonText = `${JSON.stringify(reasonDocument, null, 2)}
`;
  if (context.reasonStoreMissing) {
    console.log(`Created ${reasonStorePath}.`);
    context.reasonStoreMissing = false;
  }
  reasonsBySelector.set(key, explanation);
  console.log(`Refreshed reason for ${displaySelector}.`);
  return true;
}
async function refreshReason(context, selector) {
  if (!ensureReasonStoreWritable(context))
    return;
  const { reasonDocument, promptInterface, reasonStorePath } = context;
  const key = selectorKey(selector);
  const recordIndex = reasonDocument.reasons.findLastIndex((record) => isValidReasonRecord(record) && selectorKey(getRecordSelector(record)) === key);
  const displaySelector = formatSelector(selector);
  if (recordIndex < 0) {
    console.error(`No saved reason exists for ${displaySelector}.`);
    process.exitCode = 1;
    return;
  }
  if (!promptInterface) {
    console.error("Refreshing a reason requires an interactive terminal.");
    process.exitCode = 1;
    return;
  }
  const explanation = await askForExplanation({
    promptInterface,
    promptTimeoutSeconds: context.promptTimeoutSeconds,
    promptQuestion: context.promptQuestion,
    reasonDocument,
    displaySelector
  });
  if (explanation === undefined || explanation === "") {
    return;
  }
  const changed = updateSelectorReason(context, selector, explanation);
  if (changed) {
    writeFileSync(reasonStorePath, context.reasonText);
  }
}
async function refreshInteractive(context) {
  if (!ensureReasonStoreWritable(context))
    return;
  const {
    promptInterface,
    selectors,
    reasonsBySelector,
    promptTimeoutSeconds,
    reasonDocument,
    reasonStorePath,
    reasonStoreFilename
  } = context;
  if (!promptInterface) {
    console.error("Refreshing a reason requires an interactive terminal.");
    process.exitCode = 1;
    return;
  }
  if (selectors.length === 0) {
    console.log("No overrides found.");
    return;
  }
  const selectedSelectors = await askForPackageSelection({
    promptInterface,
    promptTimeoutSeconds,
    selectors,
    reasonsBySelector
  });
  if (!selectedSelectors || selectedSelectors.length === 0) {
    return;
  }
  const displaySelector = selectedSelectors.map(formatSelector).join(", ");
  const explanation = await askForExplanation({
    promptInterface,
    promptTimeoutSeconds,
    promptQuestion: context.promptQuestion,
    reasonDocument,
    displaySelector
  });
  if (explanation === undefined || explanation === "") {
    return;
  }
  let anyChanged = false;
  for (const selector of selectedSelectors) {
    const changed = updateSelectorReason(context, selector, explanation);
    if (changed) {
      anyChanged = true;
    }
  }
  if (anyChanged) {
    writeFileSync(reasonStorePath, context.reasonText);
  }
  console.log(color.dim(`Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`));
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

// packages/why-override/src/enforce.js
async function runEnforce(context, isReenter, { format = "text" } = {}) {
  const {
    selectors,
    reasonsBySelector,
    workspacesBySelector,
    workspaceRoot,
    manifest,
    promptInterface,
    promptTimeoutSeconds,
    promptQuestion,
    reasonDocument,
    reasonStorePath,
    reasonStoreFilename
  } = context;
  const documentedEntries = selectors.map((selector) => {
    const key = selectorKey(selector);
    return {
      selector,
      reason: reasonsBySelector.get(key),
      workspacesText: workspacesBySelector.get(key)
    };
  }).filter(({ reason }) => typeof reason === "string" && reason.trim() !== "");
  if (format !== "text") {
    const rows = buildOverrideRows(documentedEntries, workspaceRoot, manifest);
    console.log(format === "json" ? JSON.stringify({ overrides: rows }, null, 2) : formatOverridesMarkdown(rows));
    return;
  }
  printOverrideTable(documentedEntries, workspaceRoot, manifest);
  for (const selector of selectors) {
    const key = selectorKey(selector);
    const displaySelector = formatSelector(selector);
    const reason = reasonsBySelector.get(key);
    if (typeof reason === "string" && reason.trim() !== "") {
      if (isReenter) {
        await refreshReason(context, selector);
      }
      continue;
    }
    if (!promptInterface) {
      continue;
    }
    const explanation = await askForExplanation({
      promptInterface,
      promptTimeoutSeconds,
      promptQuestion,
      reasonDocument,
      displaySelector
    });
    if (explanation === undefined) {
      break;
    }
    if (explanation === "") {
      continue;
    }
    if (!context.reasonStoreWritable) {
      warnDiagnostic(`cannot save a reason for ${displaySelector} because the reason store is malformed; leaving it unchanged.`);
      continue;
    }
    const timestamp = new Date().toISOString();
    const currentTarget = getOverrideTarget(manifest, selector);
    const record = {
      selector,
      reason: explanation,
      ...currentTarget !== undefined ? { target: currentTarget } : {},
      createdAt: timestamp,
      updatedAt: timestamp
    };
    reasonDocument.reasons.push(record);
    context.reasonText = `${JSON.stringify(reasonDocument, null, 2)}
`;
    writeFileSync2(reasonStorePath, context.reasonText);
    if (context.reasonStoreMissing) {
      console.log(`Created ${reasonStorePath}.`);
      context.reasonStoreMissing = false;
    }
    reasonsBySelector.set(key, explanation);
  }
  if (selectors.length > 0) {
    console.log(color.dim(`Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`));
  }
}

// packages/why-override/src/init.js
import { existsSync as existsSync3, readFileSync as readFileSync5, writeFileSync as writeFileSync3 } from "node:fs";
import { basename, resolve as resolve4 } from "node:path";
function runInit(workspaceRoot, reasonStorePath) {
  const manifestPath = resolve4(workspaceRoot, "package.json");
  const manifest = JSON.parse(readFileSync5(manifestPath, "utf8"));
  let manifestChanged = false;
  if (manifest.scripts === null || typeof manifest.scripts !== "object" || Array.isArray(manifest.scripts)) {
    manifest.scripts = {};
  }
  const currentPreinstall = manifest.scripts.preinstall;
  if (typeof currentPreinstall !== "string" || currentPreinstall.trim() === "") {
    manifest.scripts.preinstall = "why-override";
    manifestChanged = true;
    console.log('Configured scripts.preinstall to "why-override".');
  } else if (!currentPreinstall.includes("why-override")) {
    manifest.scripts.preinstall = `${currentPreinstall.trim()} && why-override`;
    manifestChanged = true;
    console.log(`Updated scripts.preinstall to "${manifest.scripts.preinstall}".`);
  } else {
    console.log(`scripts.preinstall already includes why-override ("${currentPreinstall}").`);
  }
  if (manifestChanged) {
    writeFileSync3(manifestPath, `${JSON.stringify(manifest, null, 2)}
`);
  }
  const storeFilename = basename(reasonStorePath);
  if (!existsSync3(reasonStorePath)) {
    const initialStore = { version: 1, reasons: [] };
    writeFileSync3(reasonStorePath, `${JSON.stringify(initialStore, null, 2)}
`);
    console.log(`Created ${storeFilename}.`);
  } else {
    console.log(`${storeFilename} already exists.`);
  }
}

// packages/why-override/src/prune.js
import { writeFileSync as writeFileSync4 } from "node:fs";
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
  writeFileSync4(reasonStorePath, context.reasonText);
  for (const selector of pruned) {
    console.log(`Pruned orphaned reason for ${formatSelector(selector)}.`);
  }
  console.log(`Successfully pruned ${pruned.length} orphaned override ${pruned.length === 1 ? "record" : "records"} from ${reasonStoreFilename}.`);
}

// packages/why-override/src/workspace.js
import { existsSync as existsSync4, readFileSync as readFileSync6 } from "node:fs";
import { dirname, resolve as resolve5 } from "node:path";
function findWorkspaceRoot() {
  let currentDir = resolve5(process.cwd());
  let nearestManifestDir;
  let workspaceRootDir;
  while (true) {
    const manifestPath = resolve5(currentDir, "package.json");
    if (existsSync4(manifestPath)) {
      nearestManifestDir ??= currentDir;
      try {
        const parsed = JSON.parse(readFileSync6(manifestPath, "utf8"));
        if (parsed?.workspaces !== undefined) {
          workspaceRootDir = currentDir;
        }
      } catch {}
    }
    if (existsSync4(resolve5(currentDir, "pnpm-workspace.yaml"))) {
      workspaceRootDir = currentDir;
    }
    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      break;
    }
    currentDir = parentDir;
  }
  return workspaceRootDir ?? nearestManifestDir ?? resolve5(process.cwd());
}
function findReasonStorePath(root) {
  const candidates = [
    resolve5(root, ".override-reasons.json"),
    resolve5(root, ".override-reasons.jsonc"),
    resolve5(root, "override-reasons.json"),
    resolve5(root, "override-reasons.jsonc")
  ];
  for (const candidate of candidates) {
    if (existsSync4(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

// packages/why-override/src/cli.js
var wantsHelp = process.argv.includes("--help") || process.argv.includes("-h");
var wantsVersion = process.argv.includes("--version") || process.argv.includes("-v");
function printHelp() {
  console.log(`why-override - Document and review package dependency overrides

Usage:
  why-override                     Enforce override reasons and prompt in interactive TTY
  why-override init                Configure scripts.preinstall and initialize reason store
  why-override check, --check, --ci Verify all overrides are documented (exits 1 on failure)
  why-override prune, clean        Remove orphaned records from reason store
  why-override doctor [--check]    Analyze override health and upstream dependencies
  why-override refresh             Interactively update reasons
  why-override refresh --all       Prompt to re-enter reasons for all overrides
  why-override refresh '<selector>' Update reason for a specific selector
  why-override --version, -v       Print the CLI version

Output flags:
  --json                           Emit machine-readable JSON output
  --markdown                       Emit Markdown table/report output`);
}
function printVersion() {
  try {
    const pkg = JSON.parse(readFileSync7(new URL("../package.json", import.meta.url), "utf8"));
    console.log(pkg.version ?? "unknown");
  } catch {
    console.log("unknown");
  }
}
if (wantsHelp) {
  printHelp();
} else if (wantsVersion) {
  printVersion();
} else {
  const workspaceRoot = findWorkspaceRoot();
  const manifest = JSON.parse(readFileSync7(resolve6(workspaceRoot, "package.json"), "utf8"));
  const reasonStorePath = findReasonStorePath(workspaceRoot);
  const reasonStoreFilename = basename2(reasonStorePath);
  const isInit = process.argv[2] === "init";
  if (isInit) {
    runInit(workspaceRoot, reasonStorePath);
  } else {
    const storeData = loadReasonStore(reasonStorePath, reasonStoreFilename);
    const { reasonDocument, reasonStoreMissing, reasonStoreWritable } = storeData;
    const promptTimeoutSeconds = getPromptTimeoutSeconds(manifest);
    const promptQuestion = getPromptQuestion(manifest);
    const reviewDays = getReviewDays(manifest);
    const outputFormat = getOutputFormat();
    const promptInterface = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;
    const selectors = collectAllManifestSelectors(manifest);
    const isDoctor = process.argv[2] === "doctor" || process.argv.includes("--doctor");
    const isDoctorCheck = isDoctor && process.argv.includes("--check");
    const isCheck = process.argv[2] === "check" || !isDoctor && process.argv.includes("--check") || process.argv.includes("--ci");
    const isPrune = process.argv[2] === "prune" || process.argv[2] === "clean" || process.argv.includes("--prune") || process.argv.includes("--clean");
    const { reasonsBySelector, workspacesBySelector } = validateReasons({
      reasonDocument,
      selectors,
      manifest,
      warn: !isCheck && !isPrune && !isDoctor,
      reviewDays
    });
    const context = {
      workspaceRoot,
      manifest,
      reasonStorePath,
      reasonStoreFilename,
      reasonText: storeData.reasonText,
      reasonDocument,
      reasonStoreMissing,
      reasonStoreWritable,
      promptTimeoutSeconds,
      promptQuestion,
      promptInterface,
      selectors,
      reasonsBySelector,
      workspacesBySelector
    };
    try {
      if (process.argv[2] === "refresh" && !ensureReasonStoreWritable(context)) {
        process.exitCode = 1;
      } else if (isCheck) {
        runCheck(context, { format: outputFormat });
      } else if (isPrune) {
        runPrune(context);
      } else if (isDoctor) {
        runDoctor(context, { format: outputFormat, check: isDoctorCheck });
      } else if (process.argv[2] === "refresh") {
        if (process.argv[3] === "--all" || process.argv[3] === "-a") {
          for (const selector of selectors) {
            await refreshReason(context, selector);
          }
          if (selectors.length > 0) {
            console.log(color.dim(`Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`));
          }
        } else if (process.argv.length === 3) {
          await refreshInteractive(context);
        } else {
          let selector;
          try {
            selector = JSON.parse(process.argv[3] ?? "");
          } catch {
            selector = undefined;
          }
          const isSingle = Array.isArray(selector) && selector.length > 0 && selector.every((seg) => typeof seg === "string" && seg.length > 0);
          const isMulti = Array.isArray(selector) && selector.length > 0 && selector.every((item) => Array.isArray(item) && item.length > 0 && item.every((seg) => typeof seg === "string" && seg.length > 0));
          if (process.argv.length !== 4 || !isSingle && !isMulti) {
            console.error(`Usage: why-override refresh '["package", "nested-selector"]' or why-override refresh --all`);
            process.exitCode = 1;
          } else if (isSingle) {
            await refreshReason(context, selector);
            console.log(color.dim(`Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`));
          } else if (isMulti) {
            const displaySelector = selector.map(formatSelector).join(", ");
            const explanation = await askForExplanation({
              promptInterface,
              promptTimeoutSeconds,
              promptQuestion,
              reasonDocument,
              displaySelector
            });
            if (explanation !== undefined && explanation !== "") {
              let anyChanged = false;
              for (const item of selector) {
                if (updateSelectorReason(context, item, explanation)) {
                  anyChanged = true;
                }
              }
              if (anyChanged) {
                writeFileSync5(reasonStorePath, context.reasonText);
              }
            }
            console.log(color.dim(`Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`));
          }
        }
      } else {
        const isReenter = process.argv.includes("--reenter") || process.argv.includes("--re-enter");
        await runEnforce(context, isReenter, { format: outputFormat });
      }
    } finally {
      promptInterface?.close();
    }
  }
}
