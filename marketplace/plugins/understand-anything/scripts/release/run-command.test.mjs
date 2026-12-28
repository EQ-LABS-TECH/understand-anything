import { describe, expect, it, vi } from "vitest";
import { win32 as windowsPath } from "node:path";
import { runCommand } from "./run-command.mjs";

const execPath = "C:\\Program Files\\nodejs\\node.exe";
const pnpmCli = "C:\\Program Files\\nodejs\\node_modules\\corepack\\dist\\pnpm.cjs";
const npmCli = windowsPath.join("C:\\Program Files\\nodejs", "node_modules", "npm", "bin", "npm-cli.js");

describe("runCommand", () => {
  it("runs pnpm's JavaScript CLI through Node on Windows without a shell", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\n", stderr: "" }));
    const output = runCommand("pnpm", ["--version", "path with spaces"], {
      capture: true, platform: "win32", spawn, execPath, env: { npm_execpath: pnpmCli },
    });
    expect(spawn).toHaveBeenCalledWith(
      execPath, [pnpmCli, "--version", "path with spaces"],
      expect.objectContaining({ shell: false, stdio: ["ignore", "pipe", "pipe"] }),
    );
    expect(output).toBe("12.30.1");
  });

  it.each(["pnpm.cmd", "PNPM.CMD"])("normalizes the Windows %s shim before spawning", (command) => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\\n", stderr: "" }));
    runCommand(command, ["--version"], {
      capture: true, platform: "win32", spawn, execPath, env: { npm_execpath: pnpmCli },
    });
    expect(spawn).toHaveBeenCalledWith(
      execPath, [pnpmCli, "--version"], expect.objectContaining({ shell: false }),
    );
  });

  it("resolves a pnpm.exe shim to the adjacent JavaScript CLI when available", () => {
    const pnpmExe = "C:\\Users\\runner\\node_modules\\pnpm\\pnpm.exe";
    const adjacentCli = "C:\\Users\\runner\\node_modules\\pnpm\\pnpm.cjs";
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\\n", stderr: "" }));
    runCommand("pnpm", ["run", "build"], {
      platform: "win32", spawn, execPath, env: { npm_execpath: pnpmExe },
      fileExists: (path) => path === adjacentCli,
    });
    expect(spawn).toHaveBeenCalledWith(
      execPath, [adjacentCli, "run", "build"], expect.objectContaining({ shell: false }),
    );
  });

  it("executes pnpm.exe directly when no adjacent JavaScript CLI exists", () => {
    const pnpmExe = "C:\\Users\\runner\\node_modules\\pnpm\\pnpm.exe";
    const spawn = vi.fn(() => ({ status: 0, stdout: "", stderr: "" }));
    runCommand("pnpm", ["--version"], {
      platform: "win32", spawn, execPath, env: { npm_execpath: pnpmExe }, fileExists: () => false,
    });
    expect(spawn).toHaveBeenCalledWith(
      pnpmExe, ["--version"], expect.objectContaining({ shell: false }),
    );
  });

  it("runs npm's JavaScript CLI through Node on Windows without a shell", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "11.15.0\n", stderr: "" }));
    const output = runCommand("npm", ["--version"], {
      capture: true, platform: "win32", spawn, execPath, fileExists: (path) => path === npmCli,
    });
    expect(spawn).toHaveBeenCalledWith(execPath, [npmCli, "--version"], expect.objectContaining({ shell: false }));
    expect(output).toBe("11.15.0");
  });

  it("normalizes the Windows npm.cmd shim before spawning", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "11.15.0\\n", stderr: "" }));
    runCommand("npm.cmd", ["--version"], {
      capture: true, platform: "win32", spawn, execPath, fileExists: (path) => path === npmCli,
    });
    expect(spawn).toHaveBeenCalledWith(
      execPath, [npmCli, "--version"], expect.objectContaining({ shell: false }),
    );
  });

  it.each([
    'quote" & whoami', "value & whoami", "value | whoami", "value > output.txt", "%PATH%", "path with spaces",
  ])("passes Windows argument %s literally without shell interpretation", (argument) => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "", stderr: "" }));
    runCommand("npm", ["view", argument, "version"], {
      platform: "win32", spawn, execPath, fileExists: (path) => path === npmCli,
    });
    expect(spawn).toHaveBeenCalledWith(
      execPath, [npmCli, "view", argument, "version"], expect.objectContaining({ shell: false }),
    );
  });

  it("fails clearly when the npm CLI cannot be resolved", () => {
    const spawn = vi.fn();
    expect(() => runCommand("npm", ["--version"], {
      platform: "win32", spawn, execPath, fileExists: () => false,
    })).toThrow("Cannot resolve npm CLI next to Node.js");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("fails clearly when pnpm's JavaScript CLI path is unavailable", () => {
    const spawn = vi.fn();
    expect(() => runCommand("pnpm", ["--version"], {
      platform: "win32", spawn, execPath, env: {},
    })).toThrow("npm_execpath is not set");
    expect(spawn).not.toHaveBeenCalled();
  });

  it("returns captured output without throwing when allowFailure is enabled", () => {
    const spawn = vi.fn(() => ({ status: 1, stdout: "", stderr: "not found" }));
    const output = runCommand("npm", ["view", "missing-package@1.0.0", "version"], {
      capture: true, allowFailure: true, platform: "win32", spawn, execPath,
      fileExists: (path) => path === npmCli,
    });
    expect(output).toBe("");
    expect(spawn).toHaveBeenCalledWith(
      execPath, [npmCli, "view", "missing-package@1.0.0", "version"],
      expect.objectContaining({ shell: false }),
    );
  });

  it("does not use a shell for direct executables on Windows", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "tar version\n", stderr: "" }));
    runCommand("tar", ["--version"], { capture: true, platform: "win32", spawn, execPath });
    expect(spawn).toHaveBeenCalledWith("tar", ["--version"], expect.objectContaining({ shell: false }));
  });

  it("does not use a shell for pnpm on non-Windows platforms", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: "12.30.1\n", stderr: "" }));
    runCommand("pnpm", ["--version"], { capture: true, platform: "linux", spawn });
    expect(spawn).toHaveBeenCalledWith("pnpm", ["--version"], expect.objectContaining({ shell: false }));
  });
});
