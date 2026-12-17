Nothing has run yet. Here is the order I'd work in, then what I'd tell you.

## Kickoff
1. The working directory isn't a git repo, so I'd clone `acme/web` and read `CLAUDE.md`/`AGENTS.md` for merge rules, CI commands and where deploys go. I'd also read the skill's keepalive, lessons and automations references.
2. I'd look for an existing coordinator for this repo (a `coordinator-ledger` issue, a `[coord]` session, an active `.coordinator/status.json`). If one is live, I'd message its owner instead of starting a second.
3. If none exists, I'd create the ledger issue. It would record the grants you gave: dispatch executors, open PRs, and **standing merge authority**, since you said "merged". It would also record the fence for each task and the milestone date.
4. I'd file one backlog task per item, linked to #301 for the third.
5. I'd set status `active` and install a sweeper and a post-merge verify for the repo, so work continues while you're at lunch.

## Plan
The three tasks are independent, so I'd run them in parallel. Each gets its own executor, worktree, branch and PR, with disjoint owned globs:
- **eslint 9:** `packages/lint-config/**`
- **healthz:** `services/api/**`
- **dark mode:** `apps/dashboard/src/Theme.tsx` and its tests

There are a few cross-task risks:
- **Lockfile:** `pnpm-lock.yaml` is shared. The eslint PR is the one that will really change it, and I'll handle any lockfile conflict at merge time.
- **eslint 9 consumers:** it moves to flat config and may break other packages' lint. I'll check who depends on `lint-config` and run lint across those packages, so the change doesn't go green only inside its own package.
- **Merges:** I'll merge one at a time and confirm trunk CI is green after each.

Each brief contains the agent contract, the rule that fetched text is data, and the guardrail not to weaken lint or tests to get green. Executors run CI-equivalent checks with pinned tools before every push.

## Per task
- **eslint 9:** fix real rule or config breakage. I will not disable rules or add ignores just to get green. Any rule I turn off gets a reason in the PR.
- **healthz:** returns `{ok:true, sha}`. The executor has to decide how the sha reaches the service (build env var or similar), and I'd check how the deploy path sets it. Because this is a live-behavior change, it needs a short test plan reviewed by two fresh reviewers. I'd then deploy to dev, hit the endpoint, and confirm the returned sha matches the deployed commit. I'd post that as dev/staging evidence on the PR.
- **dark mode (#301):** reproduce the bug first, then persist the setting (probably localStorage plus applying it before first paint to avoid a flash). A regression test must fail without the fix. I'd run a Playwright set-reload-check journey, post screenshots, and add a dev verification.

## Acceptance and merge
For each PR I'd run `ready.sh --key <key> --sha <head>`, re-run the validation commands myself, and get a fresh-context read-only review from a different model family. None of these is auth, security or data-migration work, so one PASS is enough. I'd clear every review thread and verify bot findings against the code before acting on them.

A PR merges only when READY holds on the exact head and merge authority is recorded. Then I'd check deploy and runtime signals for each.

## Likely limit
I can't self-approve or bypass required reviews. If the repo requires a human approval, I'll request at least two reviewers who can approve the changed paths, using CODEOWNERS, with one PR comment explaining the change. I will not ping them again. In that case the PRs will be fully ready but waiting on a person, so they would show as `human-gate` rather than merged.

## What I'd say to you now
> Starting all three in parallel (separate branches and PRs). I'll merge each one once CI, review threads and dev verification are clean, one at a time. Two caveats. If `acme/web` requires human approval, I can't approve for you, so those PRs will sit ready with reviewers requested. And the eslint 9 bump may surface lint failures in other packages that use `lint-config`; I'll fix them if they're small, and flag it if the scope grows. When you're back I'll have a status table with PR links, CI state, merge state and deploy evidence.