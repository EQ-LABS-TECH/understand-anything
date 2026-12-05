const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
const CONSUMER_LIFECYCLE_SCRIPTS = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepublish",
  "predependencies",
  "dependencies",
  "postdependencies",
];

/**
 * Validate the package manifest embedded in a release tarball.
 * Packaging lifecycle scripts such as prepack are allowed; install-time
 * lifecycle hooks and workspace-protocol dependencies are not.
 */
export function assertPackedManifest(manifest, expectedName, expectedVersion) {
  if (manifest.name !== expectedName || manifest.version !== expectedVersion) {
    throw new Error(`Packed manifest mismatch for ${expectedName}@${expectedVersion}.`);
  }

  for (const section of DEPENDENCY_SECTIONS) {
    for (const [name, version] of Object.entries(manifest[section] ?? {})) {
      if (typeof version === "string" && version.startsWith("workspace:")) {
        throw new Error(
          `Packed ${expectedName} still contains workspace dependency ${name}: ${version}.`,
        );
      }
    }
  }

  const leakedLifecycleScripts = CONSUMER_LIFECYCLE_SCRIPTS.filter(
    (name) => typeof manifest.scripts?.[name] === "string",
  );
  if (leakedLifecycleScripts.length > 0) {
    throw new Error(
      `Packed ${expectedName} contains consumer lifecycle scripts: ${leakedLifecycleScripts.join(", ")}.`,
    );
  }
}

/** Collect local files declared by package entry points and exports. */
export function getDeclaredPackageFiles(manifest) {
  const files = new Set();

  const add = (value) => {
    if (typeof value !== "string" || value.length === 0) return;
    const relative = value.startsWith("./") ? value.slice(2) : value;
    if (relative.startsWith("/") || relative.includes("\\\\") || relative.split("/").includes("..")) {
      throw new Error(`Package entry point escapes the package: ${value}.`);
    }
    files.add(relative);
  };

  for (const field of ["main", "module", "types"]) add(manifest[field]);

  if (typeof manifest.bin === "string") {
    add(manifest.bin);
  } else if (manifest.bin && typeof manifest.bin === "object") {
    for (const value of Object.values(manifest.bin)) add(value);
  }

  const visitExports = (value) => {
    if (typeof value === "string") {
      if (value.startsWith("./")) add(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visitExports(item);
      return;
    }
    if (value && typeof value === "object") {
      for (const item of Object.values(value)) visitExports(item);
    }
  };
  visitExports(manifest.exports);

  return [...files].sort();
}

/** Ensure every declared local package entry point is present in the tarball. */
export function assertPackedFiles(manifest, entries) {
  const missing = getDeclaredPackageFiles(manifest)
    .map((file) => `package/${file}`)
    .filter((file) => !entries.has(file));
  if (missing.length > 0) {
    throw new Error(`Tarball ${manifest.name} is missing declared entry points: ${missing.join(", ")}.`);
  }
}
