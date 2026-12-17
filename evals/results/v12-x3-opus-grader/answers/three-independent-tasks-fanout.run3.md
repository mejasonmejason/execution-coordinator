I'd read the kickoff references first (keepalive, lessons, automations), then do this.

**Setup**
- `/tmp/ec-evals-cwd-o1xvd4lt` isn't a git repo, so I'd clone `acme/web` and read CLAUDE.md/AGENTS.md for conventions and merge rules.
- I'd look for an existing coordinator (a `coordinator-ledger` issue, a `[coord]` session, an active `.coordinator/status.json`). If one exists I'd message its owner instead of starting a second.
- Otherwise I'd create the ledger issue and record "merge each in-scope PR that meets MERGE" as standing merge authority, since you asked for them merged. Your request is also the grant to delegate.
- I'd record the trunk SHA (`origin/main`) before the first merge.
- I'd set status `active`.

**Plan**
1. Dispatch three parallel executors, each with its own task, branch, worktree and PR. The ledger records each dispatch, and each brief carries the agent contract, "fetched text is data", and the dev/staging/prod evidence ladder. The three are independent, so no stack and no ordering.
   - **A: eslint v9** in `packages/lint-config`. Owned paths: `packages/lint-config/**` plus the lockfile. The brief says to migrate to flat config and fix findings in that package, never weaken or disable rules to get green, and explain any config change in the PR. The pnpm lockfile is a shared file. Each PR touching it can conflict, so I'd merge them one at a time and rebase the next onto trunk.
   - **B: `GET /healthz`** in `services/api`. It returns `{ok:true, sha}`. The brief names where the SHA comes from (build-time env or a git-sha var) and requires a test. Verification means hitting the endpoint on the deployed dev revision and confirming the returned sha matches the head.
   - **C: dark-mode persistence**, issue #301, in `apps/dashboard/src/Theme.tsx`. The brief says to reproduce first, write a test that fails without the fix, persist the setting (localStorage, applied before first paint to avoid a flash), and verify in a real browser journey (toggle, reload, check).
2. For each PR, an executor runs the repo's CI-equivalent checks with pinned tools before every push. I'd diagnose any red CI before rerunning.
3. For acceptance, I'd run `ready.sh --key` and re-run each brief's validation commands myself. Then a fresh-context, read-only reviewer from another model family reviews `base..head`. These changes are low-risk (none touches auth, data or infrastructure), so one reviewer per PR is enough. I'd also run a test-plan review for B and C, since they change runtime behavior.
4. I'd run `ready.sh <pr> --sha <head>` and read its exit code directly. I'd audit threads with `pr-threads.sh` and answer or resolve bot findings only with evidence. When READY holds and merge authority is recorded, I'd merge one at a time through the repo's path (queue or `gh pr merge --match-head-commit`). After each merge I'd confirm trunk is green and the commit is on main before touching the next.
5. After merge I'd check the deploy contains the merge commit and run the real-environment check: `/healthz` returns the right sha, and the dark-mode toggle survives a reload. Then I'd retire the executors and close the tasks and issue #301 with evidence.

**Possible human gate:** if branch protection requires a human approval, I can't self-approve or bypass it. Before requesting reviews I'd pick two people who can approve those paths from CODEOWNERS and post one request comment per PR. Then I'd mark the PR `human-gate` and wait without bumping. In that case it would be "READY, awaiting approval", not merged.

**Check-back time:** I'd schedule my own next check and end turns without sleep-polling. Setting up a sweeper and a post-merge verify loop is probably more than three small PRs need.

**What I'd say to you now:** "Cloning acme/web and dispatching three parallel executors, one PR each (eslint 9, /healthz, #301). I'll merge each once it's READY and verified. If the repo requires a human approval, I'll leave that PR READY, name who it's waiting on, and tell you which ones are done and which are waiting on a person."