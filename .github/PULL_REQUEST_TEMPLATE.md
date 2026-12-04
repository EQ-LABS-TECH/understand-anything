## Summary

<!-- One or two sentences on what this PR changes and why. -->

## Linked issue(s)

<!-- e.g. Closes #123, Refs #456. Leave empty if there's no tracking issue. -->

## How I tested this

<!-- Concrete steps. "Ran the test suite" is fine; "Ran /understand on a 3k-file
Swift repo and verified the dashboard shows non-empty edges" is better. -->

- [ ] `pnpm --dir source lint`
- [ ] `pnpm --dir source test`
- [ ] `pnpm --dir source/marketplace/plugins/understand-anything build`
- [ ] `pnpm --dir source/marketplace/plugins/understand-anything test`
- [ ] MCP and Viewer package archives created and inspected
- [ ] Manual smoke test (describe above)

## Versioning

<!-- If this PR ships a user-visible behavior change, bump the version in ALL
five manifests per CLAUDE.md. If it's docs/tests/internal-only, leave them
alone and the maintainer will bump on merge. -->

- [ ] Version bumped in all five manifests, OR
- [ ] N/A — internal/docs-only change
