import { describe, expect, it } from "vitest";
import { findMatchingBrace } from "./brace-scanner";

describe("findMatchingBrace", () => {
  it("ignores quoted strings and line/block comments", () => {
    const source = [
      "{",
      '  value = "}"',
      "  // }",
      "  /* } */",
      "  nested { value = 1 }",
      "}",
    ].join("\n");
    expect(findMatchingBrace(source, 0, {
      lineCommentMarkers: ["//"],
      blockComments: true,
    })).toBe(source.length - 1);
  });

  it("ignores GraphQL block strings and hash comments", () => {
    const source = [
      "{",
      '  description: String @doc(value: """ } { """)',
      "  # }",
      "  field: String",
      "}",
    ].join("\n");
    expect(findMatchingBrace(source, 0, {
      lineCommentMarkers: ["#"],
      tripleQuotedStrings: true,
    })).toBe(source.length - 1);
  });

  it("ignores Terraform heredoc contents until the terminator", () => {
    const source = [
      "{",
      "  command = <<-EOT",
      'echo "}"',
      "# }",
      "EOT",
      "  nested { value = 1 }",
      "}",
    ].join("\n");
    expect(findMatchingBrace(source, 0, {
      lineCommentMarkers: ["#", "//"],
      blockComments: true,
      heredoc: true,
    })).toBe(source.length - 1);
  });
});
