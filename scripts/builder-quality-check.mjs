#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function ensure(relativePath) {
  const full = path.join(root, relativePath);
  if (!fs.existsSync(full)) {
    fail(`missing file: ${relativePath}`);
  }
}

for (const file of [
  "docs/BUILDER_STUDIO_PARITY_CONTRACT.md",
  "src/builderParity.ts",
  "src/BuilderStudioParityPanel.tsx",
  "src/BuilderStudioPage.tsx",
  "src/BuilderStudioOperatorPanel.tsx"
]) {
  ensure(file);
}

console.log("Builder Studio parity files are present");
