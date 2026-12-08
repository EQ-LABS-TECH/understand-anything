export function sourceRepositoryUrl(
  repository: string | undefined,
  commit: string | undefined,
  filePath: string,
): string | null {
  if (!repository || !commit || !/^[a-f0-9]{40}$/i.test(commit)) return null;

  let parsed: URL;
  try {
    parsed = new URL(repository);
  } catch {
    return null;
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "github.com" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }

  const repositoryParts = parsed.pathname.split("/").filter(Boolean);
  if (
    repositoryParts.length !== 2 ||
    repositoryParts.some((part) => !/^[A-Za-z0-9_.-]+$/.test(part))
  ) {
    return null;
  }

  const pathParts = filePath.split("/");
  if (
    !filePath ||
    filePath.startsWith("/") ||
    pathParts.some((part) => part === ".." || part.includes("\\"))
  ) {
    return null;
  }
  const normalizedPath = pathParts
    .filter((part) => part && part !== ".")
    .map(encodeURIComponent)
    .join("/");
  if (!normalizedPath) return null;

  const [owner, name] = repositoryParts;
  return `https://github.com/${owner}/${name}/blob/${commit}/${normalizedPath}`;
}


/** Build a CORS-accessible raw-content URL for the same immutable source revision. */
export function sourceRepositoryRawUrl(
  repository: string | undefined,
  commit: string | undefined,
  filePath: string,
): string | null {
  const permalink = sourceRepositoryUrl(repository, commit, filePath);
  if (!permalink) return null;
  return permalink
    .replace("https://github.com/", "https://raw.githubusercontent.com/")
    .replace("/blob/", "/");
}
