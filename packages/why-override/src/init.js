import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

export function runInit(workspaceRoot, reasonStorePath) {
  const manifestPath = resolve(workspaceRoot, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  let manifestChanged = false;

  if (
    manifest.scripts === null ||
    typeof manifest.scripts !== "object" ||
    Array.isArray(manifest.scripts)
  ) {
    manifest.scripts = {};
  }

  const currentPreinstall = manifest.scripts.preinstall;
  if (
    typeof currentPreinstall !== "string" ||
    currentPreinstall.trim() === ""
  ) {
    manifest.scripts.preinstall = "why-override";
    manifestChanged = true;
    console.log('Configured scripts.preinstall to "why-override".');
  } else if (!currentPreinstall.includes("why-override")) {
    manifest.scripts.preinstall = `${currentPreinstall.trim()} && why-override`;
    manifestChanged = true;
    console.log(
      `Updated scripts.preinstall to "${manifest.scripts.preinstall}".`,
    );
  } else {
    console.log(
      `scripts.preinstall already includes why-override ("${currentPreinstall}").`,
    );
  }

  if (manifestChanged) {
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  }

  const storeFilename = basename(reasonStorePath);
  if (!existsSync(reasonStorePath)) {
    const initialStore = { version: 1, reasons: [] };
    writeFileSync(
      reasonStorePath,
      `${JSON.stringify(initialStore, null, 2)}\n`,
    );
    console.log(`Created ${storeFilename}.`);
  } else {
    console.log(`${storeFilename} already exists.`);
  }
}
