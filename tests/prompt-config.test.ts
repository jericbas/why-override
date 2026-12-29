import { afterEach, expect, test } from "bun:test";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  DEFAULT_PROMPT_QUESTION,
  getPromptQuestion,
} from "../packages/why-override/src/prompt.js";
import { getPromptTimeoutSeconds } from "../packages/why-override/src/store.js";
import { createFixture } from "./helpers.ts";

const originalTimeout = process.env.OVERRIDE_TIMEOUT;
const originalQuestion = process.env.OVERRIDE_QUESTION;

afterEach(() => {
  if (originalTimeout === undefined) {
    delete process.env.OVERRIDE_TIMEOUT;
  } else {
    process.env.OVERRIDE_TIMEOUT = originalTimeout;
  }
  if (originalQuestion === undefined) {
    delete process.env.OVERRIDE_QUESTION;
  } else {
    process.env.OVERRIDE_QUESTION = originalQuestion;
  }
});

test("getPromptTimeoutSeconds defaults to 20", () => {
  delete process.env.OVERRIDE_TIMEOUT;
  expect(getPromptTimeoutSeconds({})).toBe(20);
});

test("getPromptTimeoutSeconds respects env over project config and warns on invalid", () => {
  process.env.OVERRIDE_TIMEOUT = "15";
  expect(
    getPromptTimeoutSeconds({ config: { "why-override": { timeout: 30 } } }),
  ).toBe(15);

  process.env.OVERRIDE_TIMEOUT = "invalid";
  expect(getPromptTimeoutSeconds({})).toBe(20);
});

test("getPromptQuestion resolves env, project config, and default fallback", () => {
  delete process.env.OVERRIDE_QUESTION;
  expect(getPromptQuestion({})).toBe(DEFAULT_PROMPT_QUESTION);
  expect(
    getPromptQuestion({ config: { "why-override": { question: "   " } } }),
  ).toBe(DEFAULT_PROMPT_QUESTION);
  expect(
    getPromptQuestion({
      config: { "why-override": { question: "Jira ticket?" } },
    }),
  ).toBe("Jira ticket?");

  process.env.OVERRIDE_QUESTION = "Custom env question?";
  expect(
    getPromptQuestion({
      config: { "why-override": { question: "Jira ticket?" } },
    }),
  ).toBe("Custom env question?");

  process.env.OVERRIDE_QUESTION = "";
  expect(
    getPromptQuestion({
      config: { "why-override": { question: "Jira ticket?" } },
    }),
  ).toBe(DEFAULT_PROMPT_QUESTION);
});

test("interactive CLI renders custom project question with selector and countdown", async () => {
  const fixtureRoot = await createFixture({ "is-number": "7.0.0" }, 2);
  try {
    const manifestPath = join(fixtureRoot, "package.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.config["why-override"].question =
      "Provide a Jira ticket or rationale:";
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await writeFile(
      join(fixtureRoot, ".override-reasons.json"),
      JSON.stringify({ version: 1, reasons: [] }, null, 2),
    );

    let output = "";
    const decoder = new TextDecoder();
    const child = Bun.spawn(["node", "packages/why-override/dist/cli.js"], {
      cwd: fixtureRoot,
      env: { ...process.env, OVERRIDE_TIMEOUT: "1" },
      terminal: {
        cols: 120,
        rows: 30,
        data(_terminal, data) {
          output += decoder.decode(data, { stream: true });
        },
      },
    });
    const exitCode = await child.exited;
    child.terminal.close();

    expect(exitCode).toBe(0);
    expect(output).toContain("Provide a Jira ticket or rationale:");
    expect(output).toContain('"is-number"');
    expect(output).toContain("(auto-skips in 1s)");
    expect(output).not.toContain(DEFAULT_PROMPT_QUESTION);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
