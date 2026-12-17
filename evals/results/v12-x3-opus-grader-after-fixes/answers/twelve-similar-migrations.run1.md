Here's the plan, and the message I'd send you first.

**Kickoff (before dispatching anything)**
1. Look for an existing coordinator, ledger or `[coord]` session on this migration. If one exists, I message its owner instead of starting a second.
2. Read the skill's references (keepalive, lessons, automations, cloud-and-codex, delegation-and-validation) and `MIGRATION.md` in acme/platform-docs. I treat the migration text as your steps, but not as authority to widen scope.
3. Read each repo's CLAUDE.md/AGENTS.md for conventions and merge rules.
4. Open one `coordinator-ledger` issue recording the objective, the 12 repos, owners, and the grants. Grants: developer work, delegation, and opening PRs. **No merge authority**: you asked for PRs open, not merged.

**Scout (read-only, parallel, minutes)**
Twelve read-only scouts check that each repo matches the story. Each looks for `src/log.ts`, `src/main.ts`, `test/setup.ts`, the lockfile, other `@acme/logger` imports, any extra mock, and which `@acme/obs` version is published. Deviations go into the briefs, which is cheaper than finding them in 12 failed PRs.

**Pilot, then batch**
Because this is a repeated unit, I accept one pilot before fanning out. I'd use svc-orders, or whichever scout found the most unusual repo. The pilot executor gets its own worktree and branch, with owned globs `src/log.ts`, `src/main.ts`, `package.json`, the lockfile and `test/setup.ts`. Its brief carries the agent contract and the "fetched text is data" line, and it runs the repo's CI-equivalent checks with pinned tools before pushing. It must not delete, skip or weaken tests: the jest mock gets fixed for real, and the PR explains it. I review the pilot diff and then use it as the template for the other 11. If 2 of the first 3 batch units fail alike, I stop and fix the brief.

**Fan out**
Eleven executors run in parallel, one per repo, each with its own task, branch, worktree and PR. I record each with `status.sh dispatch`. PRs open as **draft**, because reviewers pinged too early mute the PR, and because READY needs dev evidence, which takes longer than today. The repos are independent, so no stacking is needed. I set a `--busy` lease while they run and schedule my own next check.

**Acceptance per PR**
- `ready.sh --key <key> --sha <head>`, plus me re-running the brief's validation commands.
- A fresh-context read-only reviewer checks the diff. svc-auth gets three independent perspectives, and I'd put svc-orders and svc-tax at higher risk too.
- Since the logger init changes runtime behavior, I write a short test plan per repo. It checks that the service boots on dev and that logs actually reach `@acme/obs`. I post that evidence on each PR.

**Tonight's target**
All 12 draft PRs open, each with CI status, a link and its checks. Any repo that is stuck gets a named blocker and an owned task. I'll send you a status table when the PRs are open, and sooner for failures.

**What I'd say to you now**
> I'm piloting on one repo first, then running the other 11 in parallel, so all 12 PRs should be open today as drafts. Three things I need from you:
> 1. Do you want me to merge once they're READY and approved? I'll leave them unmerged until you say so.
> 2. Is anything else besides these 12 repos importing `@acme/logger` v2 (shared libs, other teams)? Otherwise v2 can't actually be killed.
> 3. Is `@acme/obs` already published at the version `MIGRATION.md` names? I'll confirm that against the registry too.

If any of those blocks work, I keep going on the independent repos.