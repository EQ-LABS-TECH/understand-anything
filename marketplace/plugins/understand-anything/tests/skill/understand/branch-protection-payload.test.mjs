import { describe, expect, it } from 'vitest';
import {
  buildBranchProtectionPayload,
  emptyBranchProtectionPayload,
} from '../../../../../../scripts/branch-protection-payload.mjs';

describe('branch protection payload transformation', () => {
  it('preserves users, teams and apps in every restriction collection', () => {
    const payload = buildBranchProtectionPayload({
      required_status_checks: { strict: true, contexts: ['ci'], checks: [] },
      enforce_admins: { enabled: true },
      required_pull_request_reviews: {
        dismissal_restrictions: {
          users: [{ login: 'reviewer' }],
          teams: [{ slug: 'maintainers' }],
          apps: [{ slug: 'policy-bot' }],
        },
        dismiss_stale_reviews: true,
        require_code_owner_reviews: true,
        required_approving_review_count: 2,
        require_last_push_approval: true,
        bypass_pull_request_allowances: {
          users: [{ login: 'release-manager' }],
          teams: [{ slug: 'release-team' }],
          apps: [{ slug: 'release-app' }],
        },
      },
      restrictions: {
        users: [{ login: 'writer' }],
        teams: [{ slug: 'writers' }],
        apps: [{ slug: 'automation-app' }],
      },
      required_linear_history: { enabled: true },
      allow_force_pushes: { enabled: false },
      allow_deletions: { enabled: false },
      block_creations: { enabled: true },
      required_conversation_resolution: { enabled: true },
      allow_fork_syncing: { enabled: false },
    });

    expect(payload.required_pull_request_reviews.dismissal_restrictions).toEqual({
      users: ['reviewer'],
      teams: ['maintainers'],
      apps: ['policy-bot'],
    });
    expect(payload.required_pull_request_reviews.bypass_pull_request_allowances.apps).toEqual(['release-app']);
    expect(payload.restrictions.apps).toEqual(['automation-app']);
    expect(payload.lock_branch).toBe(true);
  });

  it('creates a complete default payload when no protection exists', () => {
    expect(emptyBranchProtectionPayload()).toMatchObject({
      required_status_checks: null,
      required_pull_request_reviews: null,
      restrictions: null,
      lock_branch: true,
    });
  });
});
