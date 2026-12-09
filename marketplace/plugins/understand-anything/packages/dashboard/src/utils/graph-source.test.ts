import { describe, expect, it } from "vitest";
import {
  DEFAULT_REMOTE_GRAPH_URL,
  resolveGraphAssetUrl,
} from "./graph-source";

describe("resolveGraphAssetUrl", () => {
  it("uses the local endpoint and encodes the access token by default", () => {
    expect(resolveGraphAssetUrl("knowledge-graph.json", "local", "token with spaces"))
      .toBe("/knowledge-graph.json?token=token%20with%20spaces");
  });

  it("uses the local endpoint without a token when none is provided", () => {
    expect(resolveGraphAssetUrl("knowledge-graph.json", "local", null))
      .toBe("/knowledge-graph.json");
  });

  it("uses the published demo graph by default", () => {
    expect(resolveGraphAssetUrl("knowledge-graph.json", "remote", null))
      .toBe(DEFAULT_REMOTE_GRAPH_URL);
  });

  it("resolves sibling assets beside a configured remote graph URL", () => {
    expect(resolveGraphAssetUrl(
      "domain-graph.json",
      "remote",
      null,
      "https://example.com/graphs/current/knowledge-graph.json",
    )).toBe("https://example.com/graphs/current/domain-graph.json");
  });

  it("rejects non-HTTP remote graph URLs", () => {
    expect(() => resolveGraphAssetUrl(
      "knowledge-graph.json",
      "remote",
      null,
      "javascript:alert(1)",
    )).toThrow("Remote graph URL must use HTTP or HTTPS");
  });

  it("rejects malformed remote graph URLs", () => {
    expect(() => resolveGraphAssetUrl(
      "knowledge-graph.json",
      "remote",
      null,
      "not-a-url",
    )).toThrow();
  });
});
