import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const rootManifest = JSON.parse(readFileSync(join(workspaceRoot, "package.json"), "utf8"));
const PACKAGES = [
  ["packages/tree-sitter-dart-wasm", "@understand-anything/tree-sitter-dart-wasm"],
  ["packages/tree-sitter-swift-wasm", "@understand-anything/tree-sitter-swift-wasm"],
  ["packages/core", "@understand-anything/core"],
  [".", "@understand-anything/skill"],
  ["packages/viewer", "understand-anything-viewer"],
  ["packages/mcp", "@understand-anything/mcp"],
];

function run(command, args, { cwd = workspaceRoot, capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = capture ? `\n${result.stderr || result.stdout}` : "";
    throw new Error(`${command} ${args.join(" ")} failed with exit code ${result.status}.${detail}`);
  }
  return capture ? result.stdout.trim() : "";
}

function parseVersion(value) {
  return value.trim().replace(/^v/, "").split(".").map(Number);
}

function assertMinimum(actual, minimum, label) {
  const a = parseVersion(actual);
  const m = parseVersion(minimum);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) > (m[i] ?? 0)) return;
    if ((a[i] ?? 0) < (m[i] ?? 0)) {
      throw new Error(`${label} ${minimum} or newer is required; found ${actual}.`);
    }
  }
}

function verifyTarball(tarball, expectedName, expectedVersion) {
  const manifestText = run("tar", ["-xOf", tarball, "package/package.json"], { capture: true });
  const packedManifest = JSON.parse(manifestText);
  if (packedManifest.name !== expectedName || packedManifest.version !== expectedVersion) {
    throw new Error(`Packed manifest mismatch for ${expectedName}@${expectedVersion}.`);
  }

  for (const section of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    for (const [name, version] of Object.entries(packedManifest[section] ?? {})) {
      if (version.startsWith("workspace:")) {
        throw new Error(`Packed ${expectedName} still contains workspace dependency ${name}: ${version}.`);
      }
    }
  }

  // prepack is intentionally retained: it runs while creating the tarball,
  // before publication. Reject scripts that can execute during consumer installs
  // or when installing a package from a Git source.
  const consumerLifecycleScripts = ["preinstall", "install", "postinstall", "prepare", "prepublish"];
  const leakedLifecycleScripts = consumerLifecycleScripts.filter(
    (name) => typeof packedManifest.scripts?.[name] === "string",
  );
  if (leakedLifecycleScripts.length > 0) {
    throw new Error(
      `Packed ${expectedName} contains consumer lifecycle scripts: ${leakedLifecycleScripts.join(", ")}.`,
    );
  }

  const entries = new Set(
    run("tar", ["-tzf", tarball], { capture: true })
      .split(/\r?\n/)
      .map((entry) => entry.replace(/^\.\//, "")),
  );
  const required = ["package/LICENSE", "package/README.md"];
  if (expectedName === "@understand-anything/tree-sitter-dart-wasm") {
    required.push("package/tree-sitter-dart.wasm", "package/BUILD.md");
  } else if (expectedName === "@understand-anything/tree-sitter-swift-wasm") {
    required.push("package/tree-sitter-swift.wasm", "package/BUILD.md", "package/.swift-grammar-pin");
  } else if (expectedName === "@understand-anything/core" || expectedName === "@understand-anything/skill") {
    required.push("package/dist/index.js", "package/dist/index.d.ts");
  } else if (expectedName === "understand-anything-viewer") {
    required.push(
      "package/bin/viewer.mjs",
      "package/dist/index.html",
      "package/bin/dist/staleness.js",
    );
  } else if (expectedName === "@understand-anything/mcp") {
    required.push("package/bin/understand-anything-mcp.mjs", "package/lib/viewer-runtime.mjs");
  }

  for (const entry of required) {
    if (!entries.has(entry)) throw new Error(`Tarball ${expectedName} is missing ${entry}.`);
  }
}

const sourceRoot = resolve(workspaceRoot, "../../..");
const sourceManifest = JSON.parse(readFileSync(join(sourceRoot, "package.json"), "utf8"));
const expectedPnpmVersion = rootManifest.packageManager?.match(/^pnpm@([^+]+)/)?.[1];
if (!expectedPnpmVersion || sourceManifest.packageManager !== rootManifest.packageManager) {
  throw new Error("The source and plugin workspaces must pin the same pnpm version and integrity hash.");
}
const PLUGIN_MANIFESTS = [
  ".claude-plugin/plugin.json",
  ".cursor-plugin/plugin.json",
  ".copilot-plugin/plugin.json",
  ".github/plugin/plugin.json",
  "marketplace/plugins/understand-anything/plugin.json",
];

if (rootManifest.name !== "@understand-anything/skill") {
  throw new Error("Run this release command from the Understand-Anything plugin workspace root.");
}
const pluginVersions = PLUGIN_MANIFESTS.map((relativePath) => {
  const manifestPath = join(sourceRoot, relativePath);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!manifest.version) throw new Error(`Plugin manifest has no version: ${relativePath}`);
  return [relativePath, manifest.version];
});
const expectedPluginVersion = pluginVersions[0][1];
for (const [relativePath, version] of pluginVersions) {
  if (version !== expectedPluginVersion) {
    throw new Error(`Plugin version mismatch: ${relativePath} has ${version}; expected ${expectedPluginVersion}.`);
  }
}
console.log(`Platform plugin manifests: ${expectedPluginVersion}`);

const dryRun = process.argv.includes("--dry-run");
const confirmStage = process.argv.includes("--confirm-stage");
if (dryRun === confirmStage) {
  throw new Error(
    "Choose exactly one mode: pnpm release:stage -- --dry-run OR pnpm release:stage -- --confirm-stage",
  );
}

assertMinimum(process.versions.node, "22.14.0", "Node.js");
if (confirmStage) {
  assertMinimum(run("npm", ["--version"], { capture: true }), "11.15.0", "npm CLI");
}
run("tar", ["--version"], { capture: true });
const pnpmVersion = run("pnpm", ["--version"], { capture: true });
if (pnpmVersion !== expectedPnpmVersion) {
  throw new Error(`This workspace requires pnpm ${expectedPnpmVersion}; found ${pnpmVersion}.`);
}

console.log("Validating the source workspace (homepage, lint and tests)...");
run("pnpm", ["install", "--frozen-lockfile"], { cwd: sourceRoot });
run("pnpm", ["run", "lint"], { cwd: sourceRoot });
run("pnpm", ["test"], { cwd: sourceRoot });
run("pnpm", ["run", "build"], { cwd: sourceRoot });

console.log("Validating the plugin workspace (all packages, builds and tests)...");
run("pnpm", ["install", "--frozen-lockfile"]);
run("pnpm", ["run", "validate"]);

const packDir = mkdtempSync(join(tmpdir(), "understand-anything-npm-stage-"));
const staged = [];
const validated = [];

try {
  for (const [relativeDir, expectedName] of PACKAGES) {
    const packageDir = resolve(workspaceRoot, relativeDir);
    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));

    if (manifest.name !== expectedName) {
      throw new Error(`Expected ${expectedName} at ${relativeDir}; found ${manifest.name}.`);
    }
    if (manifest.private === true) {
      throw new Error(`Refusing to stage private package ${manifest.name}.`);
    }
    if (
      manifest.publishConfig?.registry !== "https://registry.npmjs.org/" ||
      manifest.publishConfig?.access !== "public"
    ) {
      throw new Error(`Package ${manifest.name} is not configured for public npmjs publication.`);
    }
    if (
      manifest.repository?.url !== "git+https://github.com/EQ-LABS-TECH/understand-anything.git" ||
      !manifest.repository?.directory
    ) {
      throw new Error(`Package ${manifest.name} is missing its verified repository URL or directory metadata.`);
    }

    const version = manifest.version;
    if (confirmStage) {
      const existing = spawnSync("npm", ["view", `${manifest.name}@${version}`, "version"], {
        cwd: workspaceRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      if (existing.status === 0) {
        throw new Error(`${manifest.name}@${version} already exists on npm. Bump its version before staging.`);
      }
    }

    const before = new Set(readdirSync(packDir).filter((name) => name.endsWith(".tgz")));
    console.log(`Packing ${manifest.name}@${version}...`);
    run("pnpm", ["pack", "--pack-destination", packDir], { cwd: packageDir });
    const created = readdirSync(packDir).filter(
      (name) => name.endsWith(".tgz") && !before.has(name),
    );
    if (created.length !== 1) {
      throw new Error(`Expected one tarball for ${manifest.name}; found ${created.length}.`);
    }

    const tarball = join(packDir, created[0]);
    verifyTarball(tarball, manifest.name, version);
    if (confirmStage) {
      console.log(`Staging ${manifest.name}@${version} (not publishing live)...`);
      run("npm", ["stage", "publish", tarball, "--access", "public"]);
      staged.push(`${manifest.name}@${version}`);
    } else {
      validated.push(`${manifest.name}@${version}`);
    }
  }
} finally {
  rmSync(packDir, { recursive: true, force: true });
}

if (dryRun) {
  console.log("\nValidated tarballs (not staged or published):");
  for (const item of validated) console.log(`- ${item}`);
} else {
  console.log("\nStaged package versions (not yet public):");
  for (const item of staged) console.log(`- ${item}`);
  console.log(
    "\nReview each staged package on npmjs.com and approve it with 2FA. " +
    "This script never runs npm stage approve or publishes directly.",
  );
}
