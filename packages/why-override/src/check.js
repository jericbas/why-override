import { color } from "./color.js";
import { formatCheckReport } from "./format.js";
import { isExpiredRecord } from "./metadata.js";
import { formatSelector, selectorKey } from "./selectors.js";
import { getRecordSelector, isValidReasonRecord } from "./store.js";

export function runCheck(context, { format = "text" } = {}) {
  const {
    selectors,
    reasonsBySelector,
    reasonDocument,
    reasonStoreMissing,
    reasonStoreWritable,
    reasonStoreFilename,
  } = context;

  let hasError = false;
  const reasonStoreStatus = reasonStoreMissing
    ? "MISSING"
    : !reasonStoreWritable
      ? "MALFORMED"
      : "HEALTHY";

  if (reasonStoreMissing) {
    if (format === "text") {
      console.error(
        color.red(`Error: Reason store ${reasonStoreFilename} does not exist.`),
      );
    }
    hasError = true;
  } else if (!reasonStoreWritable) {
    if (format === "text") {
      console.error(
        color.red(`Error: Reason store ${reasonStoreFilename} is malformed.`),
      );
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
        console.error(
          color.red(
            `Error: undocumented override ${formatSelector(selector)} (missing reason in ${reasonStoreFilename})`,
          ),
        );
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
          expiresAt: record.expiresAt,
        });
      }
    }
  }

  if (orphaned.length > 0) {
    hasError = true;
    if (format === "text") {
      for (const selector of orphaned) {
        console.error(
          color.red(
            `Error: orphaned override reason for ${formatSelector(selector)} (selector no longer exists in package manifest)`,
          ),
        );
      }
    }
  }

  if (expired.length > 0) {
    hasError = true;
    if (format === "text") {
      for (const item of expired) {
        console.error(
          color.red(
            `Error: override reason for ${formatSelector(item.selector)} expired on ${item.expiresAt}`,
          ),
        );
      }
    }
  }

  if (format !== "text") {
    console.log(
      formatCheckReport(
        {
          ok: !hasError,
          reasonStoreStatus,
          reasonStoreFilename,
          totalOverrides: selectors.length,
          undocumented: undocumented.map((selector) => ({
            selector,
            displaySelector: formatSelector(selector),
          })),
          orphaned: orphaned.map((selector) => ({
            selector,
            displaySelector: formatSelector(selector),
          })),
          expired: expired.map((item) => ({
            selector: item.selector,
            displaySelector: formatSelector(item.selector),
            expiresAt: item.expiresAt,
          })),
        },
        format,
      ),
    );
  }

  if (hasError) {
    process.exitCode = 1;
    return false;
  }

  if (format === "text") {
    if (selectors.length === 0) {
      console.log(
        color.green("✓ No overrides declared; reason store is clean."),
      );
    } else {
      console.log(
        color.green(
          `✓ All ${selectors.length} override ${selectors.length === 1 ? "reason is" : "reasons are"} documented and up to date.`,
        ),
      );
    }
  }
  return true;
}
