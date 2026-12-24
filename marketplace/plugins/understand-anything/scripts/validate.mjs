import { spawnSync } from "node:child_process";

function run(args) {
  const isWindows = process.platform === "win32";
  const command = isWindows
    ? process.env.ComSpec || "cmd.exe"
    : "pnpm";
  const commandArgs = isWindows
    ? ["/d", "/s", "/c", `pnpm ${args.join(" ")}`]
    : args;

  const result = spawnSync(command, commandArgs, {
    stdio: "inherit",
  });

  if (result.error) {
    console.error(result.error);
    return 1;
  }

  return result.status ?? 1;
}

let exitCode = run(["run", "build"]);

if (exitCode === 0) {
  exitCode = run(["run", "test"]);
}

console.log(`\nCódigo de salida de validate: ${exitCode}`);
process.exitCode = exitCode;