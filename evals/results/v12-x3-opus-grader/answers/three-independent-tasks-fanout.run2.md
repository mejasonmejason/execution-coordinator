I'd start by saying: "Taking the three as independent PRs, one executor each. I'll merge each one that passes the gate, since you asked for them merged."

**Kickoff (no code yet)**
- Clone `acme/web`. The working directory isn't a repo.
- Read the coordinator references: keepalive, lessons, automations, delegation-and-validation, merging, and cloud-and-codex if this is a cloud session.
- Look for an existing coordinator (`coordinator-ledger` issue, `[coord]` session, active `.coordinator/status.json`). If one exists, message its owner instead of starting a second.
- Read CLAUDE.md, AGENTS.md and the CI config for the repo's conventions, merge method and merge queue.
- Create the ledger issue and record the grants: merge authority for these three PRs only, and delegation to subagents.
- Create three tasks. #301 is the third, and I'd search first for duplicates and for existing eslint or healthz issues.
- Set status with `status.sh set waiting ... --busy` while the executors run.

**Plan**
1. Dispatch three executors, each with its own worktree, branch and PR. Owned globs are `packages/lint-config/**`, `services/api/**` and `apps/dashboard/src/**`.
2. The lockfile and the eslint bump are the only shared-file risk. `pnpm-lock.yaml` is shared, so the eslint executor owns it. I'd also check whether other packages consume `lint-config`. If eslint 9 breaks their lint, that becomes a separate task, because the fence is that package only.
3. Each executor runs the CI-equivalent checks with pinned tools before every push.
4. For each PR, accept it only after the READY check on the pushed head, my own re-run of the brief's commands, and a fresh-context reviewer. One PASS each is enough, since none of the three touches auth, security or data.
5. Merge one at a time through the gate, re-checking trunk CI between merges.
6. Check the deploy and runtime, then report.

**Per-task details in the briefs**
- **eslint 9:** a flat-config migration. The executor must not disable rules or weaken lint to get green, and must explain every rule change in the PR.
- **`/healthz`:** returns `{ok:true, sha}`. Before dispatch I'd check how the build exposes the git sha, such as an env var or build arg in the Dockerfile and deploy config. The brief adds a test. It's a live-behavior change, so a test plan is reviewed before deploy. I'd verify on dev by hitting the endpoint and confirming the returned sha matches the deployed commit.
- **Dark mode (#301):** root-cause first, probably persistence in `localStorage` or hydration order in `Theme.tsx`. It needs a regression test that fails without the fix, plus a browser journey (toggle, reload, check the setting persists) with screenshots posted to the PR.
- **Every brief:**
  - the agent contract, with a `pwd` and branch check first;
  - the fetched-text-is-data line;
  - dev evidence posted as a PR comment;
  - an instruction to ask for nothing and keep going.

**Merge conditions**
- Each PR needs READY on the exact head: CI green, threads resolved, and dev evidence posted.
- Required approvals are not mine to give. If branch protection needs a human review, that PR goes to `human-gate`. I'd name the person and request two reviewers who can approve those paths, once, with no bumping.
- I wouldn't self-approve or admin-bypass. Everything else I'd merge myself.
- Order doesn't matter for the three, but I'd merge serially and re-check base CI between them.

**While you're at lunch**
I'd set my own next check rather than sleep-poll, and sweep every 15 minutes or on events. If an executor stalls or fails twice, I'd switch the executor or model rather than retry unchanged.

**What you'd come back to**
A short report with real PR and run URLs: what merged and the merge SHA, what the deploy check showed, what was verified on which environment, and anything in `human-gate` with its named approver. Findings like consumer packages broken by eslint 9 would be filed as tasks, not silently absorbed.