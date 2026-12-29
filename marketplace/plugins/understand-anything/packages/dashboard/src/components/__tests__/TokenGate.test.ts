import fs from "node:fs";
import { describe, expect, it } from "vitest";

const tokenGateSource = fs.readFileSync(
  new URL("../TokenGate.tsx", import.meta.url),
  "utf8",
);

describe("TokenGate accessibility", () => {
  it("names the token field and associates announced validation errors", () => {
    expect(tokenGateSource).toContain('aria-label="Access token"');
    expect(tokenGateSource).toContain("aria-invalid={Boolean(error)}");
    expect(tokenGateSource).toContain('aria-describedby={error ? "token-gate-error" : undefined}');
    expect(tokenGateSource).toContain('<p id="token-gate-error" role="alert"');
  });
});
