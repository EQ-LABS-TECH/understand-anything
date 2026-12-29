import fs from "node:fs";
import { describe, expect, it } from "vitest";

const diffToggleSource = fs.readFileSync(
  new URL("../DiffToggle.tsx", import.meta.url),
  "utf8",
);
const appSource = fs.readFileSync(
  new URL("../../App.tsx", import.meta.url),
  "utf8",
);

describe("diff explorer controls", () => {
  it("makes Changed and Affected counters interactive filters", () => {
    expect(diffToggleSource).toContain('onClick={() => toggleScope("changed")}');
    expect(diffToggleSource).toContain('onClick={() => toggleScope("affected")}');
    expect(diffToggleSource).toContain('aria-expanded={activeScope === "changed"}');
    expect(diffToggleSource).toContain('aria-expanded={activeScope === "affected"}');
  });

  it("lists matching graph nodes grouped by Files, Classes, and Functions", () => {
    expect(diffToggleSource).toContain("file: t.diffToggle.files");
    expect(diffToggleSource).toContain("class: t.diffToggle.classes");
    expect(diffToggleSource).toContain("function: t.diffToggle.functions");
    expect(diffToggleSource).toContain("other: t.diffToggle.otherNodes");
    expect(diffToggleSource).toContain("activeNodeIds.has(node.id)");
  });

  it("navigates to the selected graph node and closes the results", () => {
    expect(diffToggleSource).toContain("navigateToNode(node.id)");
    expect(diffToggleSource).toContain("setActiveScope(null)");
  });

  it("keeps the results popover outside the horizontally clipped legend", () => {
    const diffControlsIndex = appSource.indexOf("<DiffToggle />");
    const scrollableLegendIndex = appSource.indexOf('overflow-x-auto scrollbar-hide', diffControlsIndex);
    expect(diffControlsIndex).toBeGreaterThanOrEqual(0);
    expect(scrollableLegendIndex).toBeGreaterThan(diffControlsIndex);
    expect(appSource.slice(diffControlsIndex, scrollableLegendIndex)).not.toContain("overflow-x-auto");
  });

  it("keeps Diff as the master visibility toggle", () => {
    expect(diffToggleSource).toContain("onClick={() => {");
    expect(diffToggleSource).toContain("toggleDiffMode();");
    expect(diffToggleSource).toContain("aria-pressed={diffMode && hasDiff}");
  });
});
