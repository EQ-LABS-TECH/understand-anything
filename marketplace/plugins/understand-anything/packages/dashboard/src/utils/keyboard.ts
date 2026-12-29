const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="combobox"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="treeitem"]',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function isNodeActivationKey(
  key: string,
  target: EventTarget | null,
  currentTarget: EventTarget | null,
): boolean {
  return target === currentTarget && (key === "Enter" || key === " ");
}

export function isInteractiveShortcutTarget(
  target: { closest: (selector: string) => unknown } | null,
): boolean {
  return target !== null && Boolean(target.closest(INTERACTIVE_SELECTOR));
}

export function shouldSkipGlobalShortcut(
  target: { closest: (selector: string) => unknown } | null,
  key: string,
): boolean {
  return isInteractiveShortcutTarget(target) && key !== "Escape";
}
