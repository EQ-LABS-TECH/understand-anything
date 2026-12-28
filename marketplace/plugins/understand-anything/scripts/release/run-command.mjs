import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { win32 as windowsPath } from "node:path";

function resolveWindowsInvocation(command, args, { execPath, env, fileExists }) {
  const commandName = command.toLowerCase();
  if (commandName === "pnpm" || commandName === "pnpm.cmd" || commandName === "pnpm.exe") {
    const pnpmCli = env.npm_execpath;
    if (!pnpmCli) throw new Error("Cannot resolve pnpm on Windows: npm_execpath is not set.");
    if (windowsPath.extname(pnpmCli).toLowerCase() === ".exe") {
      const adjacentCli = windowsPath.join(windowsPath.dirname(pnpmCli), "pnpm.cjs");
      if (fileExists(adjacentCli)) return { command: execPath, args: [adjacentCli, ...args] };
      return { command: pnpmCli, args };
    }
    return { command: execPath, args: [pnpmCli, ...args] };
  }
  if (commandName === "npm" || commandName === "npm.cmd") {
    const npmCli = windowsPath.join(windowsPath.dirname(execPath), "node_modules", "npm", "bin", "npm-cli.js");
    if (!fileExists(npmCli)) throw new Error("Cannot resolve npm CLI next to Node.js: " + npmCli);
    return { command: execPath, args: [npmCli, ...args] };
  }
  return { command, args };
}

export function runCommand(
  command,
  args,
  {
    cwd,
    capture = false,
    allowFailure = false,
    spawn = spawnSync,
    platform = process.platform,
    execPath = process.execPath,
    env = process.env,
    fileExists = existsSync,
  } = {},
) {
  const invocation = platform === "win32"
    ? resolveWindowsInvocation(command, args, { execPath, env, fileExists })
    : { command, args };
  const result = spawn(invocation.command, invocation.args, {
    cwd,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: false,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const detail = capture ? "\n" + (result.stderr || result.stdout) : "";
    throw new Error(command + " " + args.join(" ") + " failed with exit code " + result.status + "." + detail);
  }
  return capture ? result.stdout.trim() : "";
}
