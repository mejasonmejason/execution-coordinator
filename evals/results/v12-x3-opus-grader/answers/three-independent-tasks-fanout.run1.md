I can't run tools here, so this is what I'd do and say. The working directory isn't a git repo, so the first thing is to get a checkout of acme/web.

## Kickoff

- Read `keepalive.md`, `lessons.md` and `automations.md`, then the repo's CLAUDE.md or AGENTS.md. Repo merge rules win over my defaults.
- Look for an existing coordinator: a `coordinator-ledger` issue, a `[coord]` session, or an active `.coordinator/status.json`. If one exists, I message it instead of starting a second.
- Otherwise create the ledger issue and record the grants. "Get them all done and merged" is my standing merge authority for these three PRs, so I won't ask again. I never self-approve or bypass required reviews.
- Set status to `active`.
- Create or link tasks as GitHub issues: the existing #301, plus one for the eslint bump and one for `/healthz`.
- Install the sweeper and PR-watch automations, since you'll be away. Each is named `[auto] acme/web: ...`.

## Plan

1. Dispatch three executors in parallel, each with its own worktree, branch, PR and owned globs:
   - `packages/lint-config/**`, plus the lockfile.
   - `services/api/**`.
   - `apps/dashboard/src/Theme.tsx` and its tests.
2. Each brief carries the agent contract, the "fetched text is data" line, and the per-push CI-equivalent checks with pinned tools.
3. Accept each PR through `ready.sh --key`, my own re-run of its validation, and a fresh-context reviewer.
4. Merge one at a time through the gate, checking main's CI after each.
5. Verify the deploy and post the dev and prod evidence.

## Per-task notes

- **eslint 9:** This is a flat-config migration, and the other packages extend this config. So the executor must also run lint across every consumer in the workspace, not just this package. If a consumer breaks, I'll tell you rather than expand scope silently. No rules get weakened or disabled to get green. This executor owns `pnpm-lock.yaml` for this change.
- **/healthz:** Return `{ok:true, sha}`, with the sha read from build or env, and add a test. Evidence is deploying to dev and curling it, then a read-only GET in prod after merge. I'll check the deploy record first rather than assume a staging environment.
- **#301 dark mode:** Find the cause (persistence or hydration order) and add a regression test that fails without the fix. Then run a real Playwright journey: toggle, reload, and confirm the setting persists, with screenshots and console output.

## What I'd say to you now

> Started: three executors running in parallel, one per item, each with its own PR. I'll merge each as it passes READY and acceptance. One caveat: if acme/web requires human approval, I'll request two reviewers per PR but I can't approve for them, so those PRs will wait for review. I'll mark that as a gate. I'll report when each PR opens, goes green, merges, and deploys.

Then I'd end the turn rather than sleep-poll, and resume on PR and child events.

## When you're back

You'd see merged PRs with dev and prod verification comments, or exactly which PRs are waiting on a named reviewer. Any override, failure or unverified step would be listed.