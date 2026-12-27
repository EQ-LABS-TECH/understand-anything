import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const names = (items, property) => (Array.isArray(items) ? items : [])
  .map((item) => item?.[property])
  .filter((value) => typeof value === "string" && value.length > 0);

export function buildBranchProtectionPayload(current) {
  const reviews = current.required_pull_request_reviews;
  return {
    required_status_checks: current.required_status_checks == null ? null : {
      strict: current.required_status_checks.strict ?? false,
      contexts: current.required_status_checks.contexts ?? [],
      checks: current.required_status_checks.checks ?? [],
    },
    enforce_admins: current.enforce_admins?.enabled ?? false,
    required_pull_request_reviews: reviews == null ? null : {
      dismissal_restrictions: {
        users: names(reviews.dismissal_restrictions?.users, "login"),
        teams: names(reviews.dismissal_restrictions?.teams, "slug"),
        apps: names(reviews.dismissal_restrictions?.apps, "slug"),
      },
      dismiss_stale_reviews: reviews.dismiss_stale_reviews ?? false,
      require_code_owner_reviews: reviews.require_code_owner_reviews ?? false,
      required_approving_review_count: reviews.required_approving_review_count ?? 0,
      require_last_push_approval: reviews.require_last_push_approval ?? false,
      bypass_pull_request_allowances: {
        users: names(reviews.bypass_pull_request_allowances?.users, "login"),
        teams: names(reviews.bypass_pull_request_allowances?.teams, "slug"),
        apps: names(reviews.bypass_pull_request_allowances?.apps, "slug"),
      },
    },
    restrictions: current.restrictions == null ? null : {
      users: names(current.restrictions.users, "login"),
      teams: names(current.restrictions.teams, "slug"),
      apps: names(current.restrictions.apps, "slug"),
    },
    required_linear_history: current.required_linear_history?.enabled ?? false,
    allow_force_pushes: current.allow_force_pushes?.enabled ?? false,
    allow_deletions: current.allow_deletions?.enabled ?? false,
    block_creations: current.block_creations?.enabled ?? false,
    required_conversation_resolution: current.required_conversation_resolution?.enabled ?? false,
    lock_branch: true,
    allow_fork_syncing: current.allow_fork_syncing?.enabled ?? false,
  };
}

export function emptyBranchProtectionPayload() {
  return {
    required_status_checks: null,
    enforce_admins: false,
    required_pull_request_reviews: null,
    restrictions: null,
    required_linear_history: false,
    allow_force_pushes: false,
    allow_deletions: false,
    block_creations: false,
    required_conversation_resolution: false,
    lock_branch: true,
    allow_fork_syncing: false,
  };
}

function main() {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (inputPath === "--empty") {
    if (!outputPath) throw new Error("Usage: branch-protection-payload.mjs --empty <output>");
    writeFileSync(outputPath, JSON.stringify(emptyBranchProtectionPayload(), null, 2) + "\n");
    return;
  }
  if (!inputPath || !outputPath) {
    throw new Error("Usage: branch-protection-payload.mjs <input-json> <output-json>");
  }
  const current = JSON.parse(readFileSync(inputPath, "utf8"));
  writeFileSync(outputPath, JSON.stringify(buildBranchProtectionPayload(current), null, 2) + "\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
