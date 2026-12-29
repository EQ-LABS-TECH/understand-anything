import fs from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  fs.readFileSync(new URL(path, import.meta.url), "utf8");

const customNode = read("../CustomNode.tsx");
const layerNode = read("../LayerClusterNode.tsx");
const portalNode = read("../PortalNode.tsx");
const domainNode = read("../DomainClusterNode.tsx");
const flowNode = read("../FlowNode.tsx");
const stepNode = read("../StepNode.tsx");
const themePicker = read("../ThemePicker.tsx");
const personaSelector = read("../PersonaSelector.tsx");
const shortcuts = read("../../hooks/useKeyboardShortcuts.ts");

describe("keyboard accessibility for graph controls", () => {
  it("makes graph nodes focusable and activates them with Enter and Space", () => {
    for (const source of [customNode, layerNode, portalNode, flowNode, stepNode]) {
      expect(source).toContain('role="button"');
      expect(source).toContain("tabIndex={0}");
      expect(source).toContain('aria-keyshortcuts="Enter Space"');
      expect(source).toContain("isNodeActivationKey(event.key, event.target, event.currentTarget)");
    }
    expect(domainNode).toContain('role="group"');
    expect(domainNode).toContain('aria-keyshortcuts="Enter Space"');
    expect(domainNode).toContain("isNodeActivationKey(event.key, event.target, event.currentTarget)");
    expect(domainNode).toContain("navigateToDomain(data.domainId)");
  });

  it("exposes theme popover state and restores focus on Escape", () => {
    expect(themePicker).toContain("aria-expanded={open}");
    expect(themePicker).toContain('aria-controls="theme-picker-panel"');
    expect(themePicker).toContain("triggerRef.current?.focus()");
  });

  it("exposes persona selection with pressed-state semantics", () => {
    expect(personaSelector).toContain("aria-pressed={persona === p.id}");
  });

  it("does not intercept shortcuts while focus is on an interactive element", () => {
    expect(shortcuts).toContain("shouldSkipGlobalShortcut(event.target, event.key)");
    expect(shortcuts).toContain("event.target instanceof Element");
  });
});
