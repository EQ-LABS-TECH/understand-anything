import { describe, expect, it, vi } from "vitest";
import { runCommand } from "./run-command.mjs";

describe("runCommand", () => {
  it.each(["pnpm", "npm"])("uses a quoted Windows shell command for %s shims", (command) => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\n", stderr: "" }));

    const output = runCommand(command, ["--version", "path with spaces"], {
      capture: true,
      platform: "win32",
      spawn,
    });

    expect(spawn).toHaveBeenCalledWith(
      `${command} "--version" "path with spaces"`,
      [],
      expect.objectContaining({
        shell: true,
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
    expect(output).toBe("12.30.1");
  });

  it("returns captured output without throwing when allowFailure is enabled", () => {
    const spawn = vi.fn(() => ({ status: 1, stdout: "", stderr: "not found" }));

    const output = runCommand("npm", ["view", "missing-package@1.0.0", "version"], {
      capture: true,
      allowFailure: true,
      platform: "win32",
      spawn,
    });

    expect(output).toBe("");
    expect(spawn).toHaveBeenCalledWith(
      'npm "view" "missing-package@1.0.0" "version"',
      [],
      expect.objectContaining({ shell: true }),
    );
  });

  it("does not use a shell for direct executables on Windows", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "tar version\n", stderr: "" }));

    runCommand("tar", ["--version"], {
      capture: true,
      platform: "win32",
      spawn,
    });

    expect(spawn).toHaveBeenCalledWith(
      "tar",
      ["--version"],
      expect.objectContaining({ shell: false }),
    );
  });

  it("does not use a shell for pnpm on non-Windows platforms", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\n", stderr: "" }));

    runCommand("pnpm", ["--version"], {
      capture: true,
      platform: "linux",
      spawn,
    });

    expect(spawn).toHaveBeenCalledWith(
      "pnpm",
      ["--version"],
      expect.objectContaining({ shell: false }),
    );
  });
});
