import { describe, expect, it } from "vitest";
import { paginateText } from "../lib/output-pagination.mjs";

describe("MCP output pagination", () => {
  it("bounds UTF-8 bytes and reconstructs Unicode output without gaps or duplicates", () => {
    const source = "á🙂漢字-line\n".repeat(500);
    const pages = [];
    let cursor = 0;
    while (true) {
      const page = paginateText(source, { offset: cursor, pageBytes: 1024 });
      expect(page.bytes).toBeLessThanOrEqual(1024);
      pages.push(page.text.startsWith("[Understand Anything page") ? page.text.slice(page.text.indexOf("\n\n") + 2) : page.text);
      if (page.nextOffset === null) break;
      cursor = page.nextOffset;
    }
    expect(pages.join("")).toBe(source);
  });

  it("rejects invalid cursors and page budgets", () => {
    expect(() => paginateText("abc", { offset: 4 })).toThrow(/cursor exceeds/);
    expect(() => paginateText("abc", { pageBytes: 100 })).toThrow(/pageBytes/);
  });
});
