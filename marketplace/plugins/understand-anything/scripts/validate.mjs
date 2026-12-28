import { runCommand } from "./release/run-command.mjs";

function run(args) {
  try {
    runCommand("pnpm", args);
    return 0;
  } catch (error) {
    console.error(error);
    return 1;
  }
}

let exitCode = run(["run", "build"]);

if (exitCode === 0) {
  exitCode = run(["run", "test"]);
}

console.log(`\nCódigo de salida de validate: ${exitCode}`);
process.exitCode = exitCode;