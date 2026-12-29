import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Move focus into an open dialog, keep sequential/programmatic focus inside it,
 * and restore focus to the invoker (or the mobile menu trigger if that invoker
 * became inert while another dialog replaced the drawer).
 */
export function useDialogFocus<T extends HTMLElement>(
  open: boolean,
  returnFocus = true,
) {
  const dialogRef = useRef<T>(null);
  const returnFocusRef = useRef(returnFocus);
  returnFocusRef.current = returnFocus;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const previousActive = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const getFocusable = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) =>
          !element.matches(":disabled")
          && !element.closest('[inert], [aria-hidden="true"]')
          && element.getClientRects().length > 0,
      );

    const focusFirst = () => {
      const first = getFocusable()[0];
      (first ?? dialog).focus();
    };

    focusFirst();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);

      if (activeIndex === -1) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && activeIndex === 0) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeIndex === focusable.length - 1) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) {
        focusFirst();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("focusin", handleFocusIn, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);

      if (!returnFocusRef.current || !previousActive?.isConnected) return;
      const fallback = previousActive.closest("[inert]")
        ? document.querySelector<HTMLElement>("[data-dialog-return-focus]")
        : null;
      const target = fallback ?? previousActive;
      if (!target.closest("[inert]")) target.focus();
    };
  }, [open, returnFocus]);

  return dialogRef;
}
