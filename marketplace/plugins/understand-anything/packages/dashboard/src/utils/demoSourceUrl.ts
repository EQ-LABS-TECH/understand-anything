export function buildDemoSourceUrl(
  repositoryUrl: string,
  revision: string | undefined,
  filePath: string,
  lineRange?: [number, number] | null,
): string {
  const repository = repositoryUrl.trim().replace(/\/+$/, "");
  const ref = revision?.trim() || "main";
  const encodedPath = filePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const lineFragment = lineRange
    ? `#L${lineRange[0]}-L${lineRange[1]}`
    : "";

  return `${repository}/blob/${encodeURIComponent(ref)}/${encodedPath}${lineFragment}`;
}
