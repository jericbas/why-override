#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { runCheck } from "./check.js";
import { color } from "./color.js";
import { runDoctor } from "./doctor.js";
import { runEnforce } from "./enforce.js";
import { getOutputFormat } from "./format.js";
import { runInit } from "./init.js";
import { getReviewDays } from "./metadata.js";
import { askForExplanation, getPromptQuestion } from "./prompt.js";
import { runPrune } from "./prune.js";
import {
  ensureReasonStoreWritable,
  refreshInteractive,
  refreshReason,
  updateSelectorReason,
} from "./refresh.js";
import { collectAllManifestSelectors, formatSelector } from "./selectors.js";
import {
  getPromptTimeoutSeconds,
  loadReasonStore,
  validateReasons,
} from "./store.js";
import { findReasonStorePath, findWorkspaceRoot } from "./workspace.js";

const wantsHelp =
  process.argv.includes("--help") || process.argv.includes("-h");
const wantsVersion =
  process.argv.includes("--version") || process.argv.includes("-v");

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
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    );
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
  const manifest = JSON.parse(
    readFileSync(resolve(workspaceRoot, "package.json"), "utf8"),
  );
  const reasonStorePath = findReasonStorePath(workspaceRoot);
  const reasonStoreFilename = basename(reasonStorePath);
  const isInit = process.argv[2] === "init";

  if (isInit) {
    runInit(workspaceRoot, reasonStorePath);
  } else {
    const storeData = loadReasonStore(reasonStorePath, reasonStoreFilename);
    const { reasonDocument, reasonStoreMissing, reasonStoreWritable } =
      storeData;
    const promptTimeoutSeconds = getPromptTimeoutSeconds(manifest);
    const promptQuestion = getPromptQuestion(manifest);
    const reviewDays = getReviewDays(manifest);
    const outputFormat = getOutputFormat();
    const promptInterface = process.stdin.isTTY
      ? createInterface({ input: process.stdin, output: process.stdout })
      : undefined;

    const selectors = collectAllManifestSelectors(manifest);

    const isDoctor =
      process.argv[2] === "doctor" || process.argv.includes("--doctor");
    const isDoctorCheck = isDoctor && process.argv.includes("--check");
    const isCheck =
      process.argv[2] === "check" ||
      (!isDoctor && process.argv.includes("--check")) ||
      process.argv.includes("--ci");
    const isPrune =
      process.argv[2] === "prune" ||
      process.argv[2] === "clean" ||
      process.argv.includes("--prune") ||
      process.argv.includes("--clean");

    const { reasonsBySelector, workspacesBySelector } = validateReasons({
      reasonDocument,
      selectors,
      manifest,
      warn: !isCheck && !isPrune && !isDoctor,
      reviewDays,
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
      workspacesBySelector,
    };

    try {
      if (
        process.argv[2] === "refresh" &&
        !ensureReasonStoreWritable(context)
      ) {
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
            console.log(
              color.dim(
                `Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`,
              ),
            );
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

          const isSingle =
            Array.isArray(selector) &&
            selector.length > 0 &&
            selector.every((seg) => typeof seg === "string" && seg.length > 0);
          const isMulti =
            Array.isArray(selector) &&
            selector.length > 0 &&
            selector.every(
              (item) =>
                Array.isArray(item) &&
                item.length > 0 &&
                item.every((seg) => typeof seg === "string" && seg.length > 0),
            );

          if (process.argv.length !== 4 || (!isSingle && !isMulti)) {
            console.error(
              'Usage: why-override refresh \'["package", "nested-selector"]\' or why-override refresh --all',
            );
            process.exitCode = 1;
          } else if (isSingle) {
            await refreshReason(context, selector);
            console.log(
              color.dim(
                `Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`,
              ),
            );
          } else if (isMulti) {
            const displaySelector = selector.map(formatSelector).join(", ");
            const explanation = await askForExplanation({
              promptInterface,
              promptTimeoutSeconds,
              promptQuestion,
              reasonDocument,
              displaySelector,
            });
            if (explanation !== undefined && explanation !== "") {
              let anyChanged = false;
              for (const item of selector) {
                if (updateSelectorReason(context, item, explanation)) {
                  anyChanged = true;
                }
              }
              if (anyChanged) {
                writeFileSync(reasonStorePath, context.reasonText);
              }
            }
            console.log(
              color.dim(
                `Note: please check ${reasonStoreFilename} if you want to check and edit reasons manually.`,
              ),
            );
          }
        }
      } else {
        const isReenter =
          process.argv.includes("--reenter") ||
          process.argv.includes("--re-enter");
        await runEnforce(context, isReenter, { format: outputFormat });
      }
    } finally {
      promptInterface?.close();
    }
  }
}
