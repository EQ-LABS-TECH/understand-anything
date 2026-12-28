import { describe, expect, it, vi } from "vitest";

const { execFileMock } = vi.hoisted(() => ({
  execFileMock: vi.fn(),
}));

vi.mock("child_process", async () => {
  const actual = await vi.importActual<typeof import("child_process")>(
    "child_process",
  );
  return {
    ...actual,
    execFile: execFileMock,
  };
});

import { getGraphFreshness } from "../staleness.js";

describe("getGraphFreshness timeout handling", () => {
  it("returns an explicit unknown result when Git times out", async () => {
    execFileMock.mockImplementation(
      (
        _file: string,
        _args: string[],
        _options: Record<string, unknown>,
        callback: (
          error: Error & {
            code: number | null;
            killed: boolean;
            signal: string;
          },
          stdout: Buffer,
          stderr: Buffer,
        ) => void,
      ) => {
        callback(
          Object.assign(new Error("timed out"), {
            code: null,
            killed: true,
            signal: "SIGTERM",
          }),
          Buffer.alloc(0),
          Buffer.alloc(0),
        );
      },
    );

    await expect(
      getGraphFreshness("/project", { graphCommitHash: "abc123" }),
    ).resolves.toEqual({
      status: "unknown",
      reason: "git-command-timeout",
      graphCommitHash: "abc123",
    });
  });
  it("passes AbortSignal to Git and rejects when the request is aborted", async () => {
    execFileMock.mockImplementation(
      (_file: string, _args: string[], options: Record<string, unknown>, callback: (error: Error, stdout: Buffer, stderr: Buffer) => void) => {
        const signal = options.signal as AbortSignal;
        signal.addEventListener("abort", () => callback(Object.assign(new Error("aborted"), { name: "AbortError", code: "ABORT_ERR" }), Buffer.alloc(0), Buffer.alloc(0)), { once: true });
      },
    );
    const controller = new AbortController();
    const pending = getGraphFreshness("/project", { graphCommitHash: "abc123" }, { signal: controller.signal });
    expect(execFileMock).toHaveBeenCalledTimes(1);
    expect(execFileMock.mock.calls[0]?.[2]).toMatchObject({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
