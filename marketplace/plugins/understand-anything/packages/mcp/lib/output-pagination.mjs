const DEFAULT_PAGE_BYTES = 48 * 1024;
const MIN_PAGE_BYTES = 1024;

export function paginateText(text, options = {}) {
  const offset = options.offset ?? 0;
  const pageBytes = options.pageBytes ?? DEFAULT_PAGE_BYTES;
  if (!Number.isSafeInteger(offset) || offset < 0) throw new RangeError("cursor must be a non-negative safe integer");
  if (!Number.isSafeInteger(pageBytes) || pageBytes < MIN_PAGE_BYTES || pageBytes > DEFAULT_PAGE_BYTES) {
    throw new RangeError(`pageBytes must be between ${MIN_PAGE_BYTES} and ${DEFAULT_PAGE_BYTES}`);
  }
  const characters = Array.from(text);
  if (offset > characters.length) throw new RangeError("cursor exceeds the output length");
  const contentBudget = pageBytes - 256;
  let end = offset;
  let contentBytes = 0;
  while (end < characters.length) {
    const nextBytes = Buffer.byteLength(characters[end], "utf8");
    if (contentBytes + nextBytes > contentBudget) break;
    contentBytes += nextBytes;
    end += 1;
  }
  const hasMore = end < characters.length;
  const header = offset > 0 || hasMore
    ? `[Understand Anything page cursor=${offset} nextCursor=${hasMore ? end : "none"} totalCodePoints=${characters.length}]\n\n`
    : "";
  const pageText = header + characters.slice(offset, end).join("");
  return { text: pageText, nextOffset: hasMore ? end : null, totalCodePoints: characters.length, bytes: Buffer.byteLength(pageText, "utf8") };
}
