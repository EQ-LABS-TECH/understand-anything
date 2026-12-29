import fs from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  fs.readFileSync(new URL(path, import.meta.url), "utf8");

const filterPanel = read("../FilterPanel.tsx");
const learnPanel = read("../LearnPanel.tsx");
const layerClusterNode = read("../LayerClusterNode.tsx");
const nodeInfo = read("../NodeInfo.tsx");
const warningBanner = read("../WarningBanner.tsx");
const stalenessBanner = read("../StalenessBanner.tsx");
const mobileLayout = read("../MobileLayout.tsx");
const fileExplorer = read("../FileExplorer.tsx");
const exportMenu = read("../ExportMenu.tsx");
const diffToggle = read("../DiffToggle.tsx");
const projectOverview = read("../ProjectOverview.tsx");

describe("dashboard localization coverage", () => {
  it("localizes filter and learning panel headings, actions, and step labels", () => {
    expect(filterPanel).toContain("t.filterPanel.architectureCategories");
    expect(filterPanel).toContain("t.filterPanel.testContext");
    expect(filterPanel).toContain("t.filterPanel.unclassified");
    expect(filterPanel).not.toContain("Architectural categories");
    expect(learnPanel).toContain("t.learnPanel.languageLesson");
    expect(learnPanel).toContain("t.learnPanel.referencedComponents");
    expect(learnPanel).toContain('t.learnPanel.goToStep.replace("{step}"');
  });

  it("localizes layer and node information labels and accessible names", () => {
    expect(layerClusterNode).toContain("t.projectOverview.fileCountOne");
    expect(layerClusterNode).toContain("t.projectOverview.complex");
    expect(nodeInfo).toContain("t.nodeInfo.relationships");
    expect(nodeInfo).toContain("t.ariaLabels.openNode");
    expect(nodeInfo).toContain("t.ariaLabels.openConnection");
  });

  it("uses locale copy for warning and staleness banners", () => {
    expect(warningBanner).toContain("t.warningBanner");
    expect(stalenessBanner).toContain("useI18n()");
    expect(stalenessBanner).toContain("t.stalenessBanner");
  });

  it("localizes mobile graph-source controls and file-open titles", () => {
    expect(mobileLayout).toContain("t.ariaLabels.graphSource");
    expect(mobileLayout).toContain("t.ariaLabels.localGraph");
    expect(mobileLayout).toContain("t.ariaLabels.publishedGraph");
    expect(fileExplorer).toContain("t.fileExplorer.openFileTitle");
  });

  it("localizes export errors, diff groups, and project metrics", () => {
    expect(exportMenu).toContain("t.export.errors.pngFailed");
    expect(diffToggle).toContain("groupLabels[groupType]");
    expect(diffToggle).toContain("t.diffToggle.noMatchingNodes");
    expect(projectOverview).toContain("t.projectOverview.files");
    expect(projectOverview).toContain("t.projectOverview.classes");
    expect(projectOverview).toContain("t.projectOverview.functions");
  });
});
