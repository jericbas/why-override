import { color } from "./color.js";
import {
  findDependentsInLockfile,
  findDependentsInNodeModules,
  isSatisfied,
} from "./doctor-deps.js";
import { formatDoctorReport } from "./format.js";
import {
  formatSelector,
  getOverrideTarget,
  packageNameFromSegment,
  selectorKey,
} from "./selectors.js";
import { getRecordSelector, isValidReasonRecord } from "./store.js";

export function analyzeDoctor(context) {
  const {
    workspaceRoot,
    manifest,
    selectors,
    reasonsBySelector,
    reasonDocument,
    reasonStoreFilename,
    reasonStoreMissing,
    reasonStoreWritable,
  } = context;

  const reasonStoreStatus = reasonStoreMissing
    ? "MISSING"
    : !reasonStoreWritable
      ? "MALFORMED"
      : "HEALTHY";

  const activeKeys = new Set(selectors.map(selectorKey));
  const orphaned = [];
  for (const record of reasonDocument?.reasons ?? []) {
    const recordSelector = getRecordSelector(record);
    if (recordSelector && isValidReasonRecord(record)) {
      const key = selectorKey(recordSelector);
      if (!activeKeys.has(key)) {
        orphaned.push({
          selector: recordSelector,
          displaySelector: formatSelector(recordSelector),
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
        dependents: [],
      };
    }

    const lockfileDeps = findDependentsInLockfile(
      workspaceRoot,
      pkgName,
      parentSegments,
    );
    const dependents =
      lockfileDeps !== null
        ? lockfileDeps
        : findDependentsInNodeModules(workspaceRoot, pkgName, parentSegments);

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
      dependents: relevantDependents,
    };
  });

  return {
    reasonStoreStatus,
    reasonStoreFilename,
    totalOverrides: selectors.length,
    totalStoredReasons: reasonDocument?.reasons?.length ?? 0,
    orphaned,
    overrides,
  };
}

export function runDoctor(context, { format = "text", check = false } = {}) {
  const report = analyzeDoctor(context);
  const hasFailures =
    report.reasonStoreStatus !== "HEALTHY" ||
    report.overrides.some(
      (item) => item.status === "Safe to Remove" || item.reason === null,
    );

  if (format !== "text") {
    console.log(formatDoctorReport(report, format));
    if (check && hasFailures) {
      process.exitCode = 1;
    }
    return !hasFailures;
  }

  console.log(color.bold("=== why-override Doctor ===\n"));
  const storeColor =
    report.reasonStoreStatus === "HEALTHY" ? color.green : color.red;
  console.log(
    `Reason Store: ${storeColor(report.reasonStoreStatus)} (${report.reasonStoreFilename})`,
  );
  console.log(`Total Overrides: ${report.totalOverrides}`);
  console.log(`Total Stored Reasons: ${report.totalStoredReasons}`);

  if (report.orphaned.length > 0) {
    console.log(
      `\n${color.yellow(`Orphaned Records (${report.orphaned.length}):`)}`,
    );
    for (const s of report.orphaned) {
      console.log(
        `  - ${s.displaySelector} (run 'why-override prune' to remove)`,
      );
    }
  }

  if (report.overrides.length > 0) {
    console.log(color.bold("\nOverride Analysis:"));
  }

  for (const item of report.overrides) {
    console.log(`\n${color.bold(item.displaySelector)}`);
    if (item.target) {
      console.log(`  Target: ${item.target}`);
    }
    if (item.reason) {
      console.log(`  Reason: ${item.reason}`);
    } else {
      console.log(`  Reason: ${color.red("UNDOCUMENTED")}`);
    }

    if (item.status === "Safe to Remove") {
      const badgeColor =
        item.dependents.length === 0 ? color.cyan : color.green;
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

  console.log("\n===========================");
  if (check && hasFailures) {
    process.exitCode = 1;
  }
  return !hasFailures;
}
