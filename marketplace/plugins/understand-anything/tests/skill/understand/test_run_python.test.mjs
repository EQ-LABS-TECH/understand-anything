import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { resolvePython, runPython } from "../../../scripts/run-python.mjs";

describe("cross-platform Python resolver", () => {
  it("prefers the Windows Python Launcher with Python 3.10+", () => {
    const calls = [];
    const python = resolvePython({
      platform: "win32",
      spawn: (command, args) => {
        calls.push([command, args]);
        return { status: 0, stdout: "Python 3.12.2", stderr: "" };
      },
    });
    expect(python).toEqual({ command: "py", prefix: ["-3"], version: "3.12" });
    expect(calls[0]).toEqual(["py", ["-3", "--version"]]);
  });

  it("falls back to python when py is unavailable", () => {
    const calls = [];
    const python = resolvePython({
      platform: "win32",
      spawn: (command, args) => {
        calls.push(command);
        if (command === "py") return { status: null, error: new Error("not found") };
        return { status: 0, stdout: "Python 3.11.8", stderr: "" };
      },
    });
    expect(python.command).toBe("python");
    expect(calls).toEqual(["py", "python"]);
  });

  it("rejects interpreters older than Python 3.10", () => {
    const python = resolvePython({
      platform: "linux",
      spawn: () => ({ status: 0, stdout: "Python 3.9.18", stderr: "" }),
    });
    expect(python).toBeNull();
  });

  it("passes script and arguments as separate spawn arguments without a shell", () => {
    const calls = [];
    const cwd = process.cwd();
    const exitCode = runPython("skills/example.py", ["project with spaces"], {
      platform: "win32",
      cwd,
      stdio: "ignore",
      spawn: (command, args, options) => {
        calls.push({ command, args, options });
        if (args.at(-1) === "--version") {
          return { status: 0, stdout: "Python 3.12.0", stderr: "" };
        }
        return { status: 0 };
      },
    });
    expect(exitCode).toBe(0);
    expect(calls).toHaveLength(2);
    expect(calls[1].command).toBe("py");
    expect(calls[1].args[0]).toBe("-3");
    expect(calls[1].args[1]).toBe(resolve(cwd, "skills/example.py"));
    expect(calls[1].args[2]).toBe("project with spaces");
    expect(calls[1].options.shell).toBeUndefined();
  });

  it("returns a clear error when no supported interpreter is available", () => {
    const messages = [];
    const exitCode = runPython("script.py", [], {
      platform: "win32",
      spawn: () => ({ status: null, error: new Error("not found") }),
      onError: (message) => messages.push(message),
    });
    expect(exitCode).toBe(1);
    expect(messages[0]).toContain("Python 3.10+");
  });
});
