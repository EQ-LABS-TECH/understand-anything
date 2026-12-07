import { spawnSync } from "node:child_process";

export function runCommand(
  command,
  args,
  { cwd, capture = false, allowFailure = false, spawn = spawnSync, platform = process.platform } = {},
) {
  const useWindowsShell = platform === "win32" && ["pnpm", "npm"].includes(command);
  const commandLine = useWindowsShell
    ? [command, ...args.map((arg) => `"${String(arg).replace(/"/g, '\\"')}"`)].join(" ")
    : command;
  const spawnArgs = useWindowsShell ? [] : args;
  const result = spawn(commandLine, spawnArgs, {
    cwd,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: useWindowsShell,
  });

  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const detail = capture ? `\n${result.stderr || result.stdout}` : "";
    throw new Error(`${command} ${args.join(" ")} failed with exit code ${result.status}.${detail}`);
  }
  return capture ? result.stdout.trim() : "";
}
