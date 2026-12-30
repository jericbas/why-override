import {
  formatInstalledAt,
  formatSelector,
  getInstalledInfo,
  getOverrideTarget,
} from "./selectors.js";

export function getOutputFormat(argv = process.argv) {
  if (argv.includes("--json")) {
    return "json";
  }
  if (argv.includes("--markdown")) {
    return "markdown";
  }
  return "text";
}

function escapeMarkdownCell(value) {
  return String(value ?? "")
    .replaceAll("|", "\\|")
    .replace(/\r?\n/g, " ");
}

export function buildOverrideRows(entries, workspaceRoot, manifest) {
  return entries.map(({ selector, reason, workspacesText }) => {
    const target = getOverrideTarget(manifest, selector) ?? "";
    const installed = getInstalledInfo(selector, workspaceRoot);
    return {
      selector,
      displaySelector: formatSelector(selector),
      target,
      installedVersion: installed.version ?? null,
      lastInstalled: installed.installedAt
        ? formatInstalledAt(installed.installedAt)
        : null,
      reason: reason.trim(),
      ...(workspacesText ? { workspacesText } : {}),
    };
  });
}

export function formatOverridesMarkdown(rows) {
  if (rows.length === 0) {
    return "No documented overrides found.";
  }
  const lines = [
    "| Package | Override | Installed | Last installed | Reason |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const row of rows) {
    lines.push(
      `| ${escapeMarkdownCell(row.displaySelector)} | ${escapeMarkdownCell(row.target)} | ${escapeMarkdownCell(row.installedVersion ?? "not installed")} | ${escapeMarkdownCell(row.lastInstalled ?? "-")} | ${escapeMarkdownCell(row.reason)} |`,
    );
  }
  return lines.join("\n");
}

export function formatCheckReport(report, format) {
  if (format === "json") {
    return JSON.stringify(report, null, 2);
  }
  const lines = [
    "### why-override check",
    "",
    `- **Status:** ${report.ok ? "PASS" : "FAIL"}`,
    `- **Reason store:** ${report.reasonStoreStatus} (\`${report.reasonStoreFilename}\`)`,
    `- **Total overrides:** ${report.totalOverrides}`,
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
  return lines.join("\n");
}

export function formatDoctorReport(report, format) {
  if (format === "json") {
    return JSON.stringify(report, null, 2);
  }
  const lines = [
    "### why-override doctor",
    "",
    `- **Reason store:** ${report.reasonStoreStatus} (\`${report.reasonStoreFilename}\`)`,
    `- **Total overrides:** ${report.totalOverrides}`,
    `- **Total stored reasons:** ${report.totalStoredReasons}`,
  ];
  if (report.orphaned.length > 0) {
    lines.push("", "**Orphaned records:**");
    for (const item of report.orphaned) {
      lines.push(`- ${item.displaySelector}`);
    }
  }
  if (report.overrides.length > 0) {
    lines.push(
      "",
      "| Package | Target | Reason | Status |",
      "| --- | --- | --- | --- |",
    );
    for (const item of report.overrides) {
      lines.push(
        `| ${escapeMarkdownCell(item.displaySelector)} | ${escapeMarkdownCell(item.target ?? "-")} | ${escapeMarkdownCell(item.reason ?? "UNDOCUMENTED")} | ${escapeMarkdownCell(item.status)} |`,
      );
    }
  }
  return lines.join("\n");
}
