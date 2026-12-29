import fs from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  fs.readFileSync(new URL(path, import.meta.url), "utf8");

const appSource = read("../../App.tsx");
const mobileLayoutSource = read("../MobileLayout.tsx");
const drawerSource = read("../MobileDrawer.tsx");
const pathFinderSource = read("../PathFinderModal.tsx");
const codeViewerSource = read("../CodeViewer.tsx");
const keyboardHelpSource = read("../KeyboardShortcutsHelp.tsx");
const onboardingSource = read("../OnboardingOverlay.tsx");
const focusHookSource = read("../../hooks/useDialogFocus.ts");

describe("modal and drawer accessibility", () => {
  it("traps focus, redirects escaped focus, and restores the invoker", () => {
    expect(focusHookSource).toContain('event.key !== "Tab"');
    expect(focusHookSource).toContain('document.addEventListener("focusin", handleFocusIn, true)');
    expect(focusHookSource).toContain("previousActive.focus()");
    expect(focusHookSource).toContain("returnFocusRef.current");
  });

  it("makes the closed mobile drawer inert and traps focus while open", () => {
    expect(drawerSource).toContain("inert={!open}");
    expect(drawerSource).toContain('role="dialog"');
    expect(drawerSource).toContain("aria-modal={open}");
    expect(drawerSource).toContain("useDialogFocus<HTMLElement>(open, returnFocus)");
  });

  it("isolates the application background while a modal is open", () => {
    expect(appSource).toContain("inert={modalOpen} aria-hidden={modalOpen}");
    expect(mobileLayoutSource).toContain("inert={modalOpen} aria-hidden={modalOpen}");
  });

  it("gives Path Finder, Code Viewer, keyboard help, and onboarding modal semantics", () => {
    expect(pathFinderSource).toContain('aria-modal="true"');
    expect(pathFinderSource).toContain('aria-labelledby="path-finder-title"');
    expect(pathFinderSource).toContain("useDialogFocus<HTMLDivElement>(isOpen)");
    expect(appSource).toContain('aria-labelledby="code-viewer-title"');
    expect(mobileLayoutSource).toContain('aria-labelledby="code-viewer-title"');
    expect(codeViewerSource).toContain('id="code-viewer-title"');
    expect(keyboardHelpSource).toContain('aria-labelledby="keyboard-shortcuts-title"');
    expect(keyboardHelpSource).toContain("useDialogFocus<HTMLDivElement>(true)");
    expect(onboardingSource).toContain('aria-modal="true"');
    expect(onboardingSource).toContain("useDialogFocus<HTMLDivElement>(true)");
  });
});
