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
