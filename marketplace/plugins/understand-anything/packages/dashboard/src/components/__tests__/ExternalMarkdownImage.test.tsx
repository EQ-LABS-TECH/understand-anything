import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExternalMarkdownImage } from "../ExternalMarkdownImage";

describe("ExternalMarkdownImage", () => {
  it("does not request an external image until the user opts in", () => {
    const markup = renderToStaticMarkup(
      <ExternalMarkdownImage src="https://images.example.test/diagram.png" alt="Architecture diagram" />,
    );

    expect(markup).toContain("Load external image");
    expect(markup).not.toContain("<img");
    expect(markup).toContain("Architecture diagram");
  });

  it("renders local relative images without an external request prompt", () => {
    const markup = renderToStaticMarkup(
      <ExternalMarkdownImage src="/assets/diagram.png" alt="Local diagram" />,
    );

    expect(markup).toContain("<img");
    expect(markup).toContain('src="/assets/diagram.png"');
    expect(markup).toContain("no-referrer");
  });

  it("rejects non-HTTP schemes", () => {
    expect(renderToStaticMarkup(
      <ExternalMarkdownImage src="javascript:alert(1)" alt="Unsafe" />,
    )).toBe("");
  });
});
