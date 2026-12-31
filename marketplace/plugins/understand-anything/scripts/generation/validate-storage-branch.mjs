#!/usr/bin/env node
import { execFileSync } from "node:child_process";

function assertBranchName(value, label) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} is required`);
  }
  try {
    execFileSync("git", ["check-ref-format", "--branch", value], {
      stdio: "ignore",
    });
  } catch {
    throw new Error(`${label} is not a valid Git branch name: ${value}`);
  }
}

const storageBranch = process.env.STORAGE_BRANCH ?? "ua-graphs";
const sourceRef = process.env.SOURCE_REF;
const defaultBranch = process.env.DEFAULT_BRANCH;

assertBranchName(storageBranch, "STORAGE_BRANCH");
assertBranchName(sourceRef, "SOURCE_REF");
assertBranchName(defaultBranch, "DEFAULT_BRANCH");

if (storageBranch === sourceRef || storageBranch === defaultBranch) {
  throw new Error(
    "Graph storage branch must differ from both source and default branches.",
  );
}

process.stdout.write(
  `Graph storage branch isolation verified: ${storageBranch}\n`,
);
