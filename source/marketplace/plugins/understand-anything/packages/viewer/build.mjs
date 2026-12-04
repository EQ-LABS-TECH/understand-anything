#!/usr/bin/env node
/**
 * Assemble the standalone viewer from the already-built dashboard and core.
 *
 * The package script builds workspace dependencies before invoking this file.
 */
import { cpSync, rmSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dashboardDist = join(here, "..", "dashboard", "dist");
const coreStaleness = join(here, "..", "core", "dist", "staleness.js");
const viewerDist = join(here, "dist");
const viewerServerDist = join(here, "bin", "dist");

if (!existsSync(dashboardDist)) {
  console.error(`Error: dashboard build output not found at ${dashboardDist}`);
  process.exit(1);
}

if (!existsSync(coreStaleness)) {
  console.error(`Error: core build output not found at ${coreStaleness}`);
  process.exit(1);
}

rmSync(viewerDist, { recursive: true, force: true });
cpSync(dashboardDist, viewerDist, { recursive: true });

rmSync(viewerServerDist, { recursive: true, force: true });
mkdirSync(viewerServerDist, { recursive: true });
cpSync(coreStaleness, join(viewerServerDist, "staleness.js"));

console.log(`Embedded dashboard build into ${viewerDist}`);
