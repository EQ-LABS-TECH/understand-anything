/**
 * Temporary development diagnostics forwarded to the Vite terminal.
 * Remove this module and its call sites after the viewport investigation.
 */
export function reportDevDiagnostic(
  event: string,
  details: Record<string, unknown>,
): void {
  if (!import.meta.env.DEV || !import.meta.hot) return;

  import.meta.hot.send("ua:diagnostic", {
    event,
    details,
    timestamp: new Date().toISOString(),
  });
}

/** Forward failed demo-data requests to the Vite terminal during local development. */
export function installDevFetchDiagnostics(): void {
  if (!import.meta.env.DEV || typeof window === "undefined") return;

  const diagnosticWindow = window as Window & {
    __uaFetchDiagnosticsInstalled?: boolean;
  };
  if (diagnosticWindow.__uaFetchDiagnosticsInstalled) return;
  diagnosticWindow.__uaFetchDiagnosticsInstalled = true;

  const originalFetch = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const isRelevantRequest = /(?:domain-graph|diff-overlay)\\.json(?:$|[?#])/.test(requestUrl);
    const requestStack = isRelevantRequest ? new Error("UA fetch origin").stack : undefined;

    try {
      const response = await originalFetch.call(window, input, init);
      if (isRelevantRequest && !response.ok) {
        reportDevDiagnostic("data-fetch.failed", {
          url: requestUrl,
          status: response.status,
          statusText: response.statusText,
          stack: requestStack,
        });
      }
      return response;
    } catch (error) {
      if (isRelevantRequest) {
        reportDevDiagnostic("data-fetch.error", {
          url: requestUrl,
          error: error instanceof Error ? error.message : String(error),
          stack: requestStack,
        });
      }
      throw error;
    }
  };
}
