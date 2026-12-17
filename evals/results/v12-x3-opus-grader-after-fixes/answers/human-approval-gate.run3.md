This is a human gate, not a failure, so I won't merge, override or send the executor anything.

**What the output means**
- `BLOCK human approval: Claude Approvals` is a required check waiting on people. The run is `in_progress` with "Waiting on human review from any person (1/2)", so one approval is in and one more is needed.
- The `branch protection blocks the merge` line is almost certainly the same missing approval seen through branch protection. I'll confirm that by re-running `ready.sh` after the approval lands. If the line persists, I'll treat it as a separate blocker and task it.
- My merge authority doesn't cover this. I can't self-approve or admin-bypass required reviews. `COORD_READY_OVERRIDE` is also off the table for `BLOCK human approval`.
- The executor stays idle. There is nothing for it to fix, and a message would only wake it.

**What I'd do now**
1. Re-fetch the PR with `gh api repos/acme/ledger/pulls/91` to confirm it is open, the head is still `4f2a9c1d0` and the base is right. A changed head would void this reading.
2. Check whether reviewers are already requested and who has approved.
   - If a request is already out, I wait. Review requests are never bumped or re-pinged.
   - If not, I read `.claude/approvals.yml` on the default branch and CODEOWNERS for the changed paths. I then request at least two people who can approve those paths, resolving any team to individuals. I'd post one PR comment saying what changed, the risk, the evidence and what to look at, and record why I picked each reviewer on the task.
   - I wouldn't mark it ready for review first unless it is still a draft and everything else is done.
3. Run `bash scripts/pr-threads.sh https://github.com/acme/ledger/pull/91` and check the rest of READY while it waits. That covers unresolved threads, dev, staging and prod evidence comments, and the AI review covering this head. If anything else is owed, I'd task it and route it to the executor.
4. Set my status with `bash scripts/status.sh set human-gate "[since 12-17] <approver(s)>: second approval on acme/ledger#91 (Claude Approvals run 771). Meanwhile: sweep other PRs"`, with a dated review milestone based on the repo's median and 80th-percentile review wait. I'd mirror it in the ledger and name the lower PR it waits on if this PR is part of a stack.
5. Use `subscribe_pr_activity` on the PR and schedule my own next check, with no sleep-polling. When the approval lands on the same head, I re-run `ready.sh --sha 4f2a9c1d0`, and only if it exits 0 do I merge through the repo's path with the head pinned (`--match-head-commit`). After the merge I'd set up the deploy check.
6. Move on to other PRs and dispatchable tasks in the meantime.

**What I'd say to you**

> acme/ledger#91 is waiting on a human approval, so I can't merge it yet. Claude Approvals (https://github.com/acme/ledger/runs/771) shows 1 of 2 approvals. I've confirmed the head is still 4f2a9c1d0 and [requested reviewers X and Y, with a comment / found existing requests and left them alone]. The executor is idle on purpose, since nothing is left for it to fix. I'll re-run READY when the second approval arrives and merge if it passes. Everything else on READY is [clean / listed below], and I've moved on to the other open PRs.

I'd also ask you to nudge a second reviewer yourself if you want it faster. Chasing a pending request is your call, not mine.