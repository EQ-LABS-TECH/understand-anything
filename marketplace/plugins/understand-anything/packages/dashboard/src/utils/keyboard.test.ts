import { describe, expect, it } from "vitest";
import {
  isInteractiveShortcutTarget,
  isNodeActivationKey,
  shouldSkipGlobalShortcut,
} from "./keyboard";

describe("keyboard interaction helpers", () => {
  it.each(["Enter", " "])("activates a graph node on %s only from its root", (key) => {
    const node = {} as EventTarget;
    const child = {} as EventTarget;

    expect(isNodeActivationKey(key, node, node)).toBe(true);
    expect(isNodeActivationKey(key, child, node)).toBe(false);
  });

  it("does not activate a graph node for unrelated keys", () => {
    const node = {} as EventTarget;
    expect(isNodeActivationKey("ArrowRight", node, node)).toBe(false);
  });

  it("detects interactive shortcut targets through their closest control", () => {
    let selector = "";
    const target = {
      closest: (value: string) => {
        selector = value;
        return {};
      },
    };

    expect(isInteractiveShortcutTarget(target)).toBe(true);
    expect(selector).toContain("select");
    expect(selector).toContain("button");
    expect(selector).toContain('[tabindex]:not([tabindex="-1"])');
  });

  it("allows Escape to reach intentional global close handlers", () => {
    const target = { closest: () => ({}) };
    expect(shouldSkipGlobalShortcut(target, "d")).toBe(true);
    expect(shouldSkipGlobalShortcut(target, "Escape")).toBe(false);
    expect(shouldSkipGlobalShortcut(null, "d")).toBe(false);
  });

  it("allows global shortcuts when the target is not interactive", () => {
    expect(isInteractiveShortcutTarget(null)).toBe(false);
    expect(isInteractiveShortcutTarget({ closest: () => null })).toBe(false);
  });
});
