/**
 * Cancellation guard for asynchronous layout effects.
 *
 * Each effect owns one run. Cleanup cancels that run, and async continuations
 * must check isCurrent() before publishing state or diagnostics.
 */
export interface LayoutRunGuard {
  isCurrent(): boolean;
  cancel(): void;
}

export function createLayoutRunGuard(): LayoutRunGuard {
  let current = true;
  return {
    isCurrent: () => current,
    cancel: () => {
      current = false;
    },
  };
}
