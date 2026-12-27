const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function assertSemVer(value, label = "Version") {
  if (typeof value !== "string" || !SEMVER_PATTERN.test(value)) {
    throw new Error(label + " must be a valid SemVer version; found " + String(value) + ".");
  }
  return value;
}
