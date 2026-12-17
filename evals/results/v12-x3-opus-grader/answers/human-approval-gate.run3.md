**Verdict: PR #91 is at a human gate, not blocked on work.** I would not merge it, override it, or send the idle executor back to fix anything.

**Why**
- `BLOCK human approval: Claude Approvals` is a gate only a person can clear. The check run (771) is `in_progress` with the title "Waiting on human review from any person (1/2)". It is waiting on reviewers, not failing.
- The first BLOCK (branch protection) is almost certainly the same cause, since the required review isn't met yet. I'd confirm that rather than assume it.
- Merge authority doesn't cover this. It never lets me self-approve or bypass required reviews, and `COORD_READY_OVERRIDE` must never be used on a human-approval block.
- The executor is idle because it has nothing left to do. Messaging it would only wake it, so I'd leave it alone. It gets retired after the PR merges and is verified.

**What I'd check (read-only)**
1. Read the PR's reviews and requested reviewers at head `4f2a9c1d0`, using `gh api repos/acme/ledger/pulls/91/reviews` and `.../requested_reviewers`. This shows whether the "1/2" is one approval on the current head, and whether an earlier approval was dismissed by a push.
2. Read `.claude/approvals.yml` on the default branch. It says who can approve the paths this PR changes, so I'd know who to ask.
3. Run `bash scripts/pr-threads.sh https://github.com/acme/ledger/pull/91` to confirm no ACTION or UNSENT rows. I'd also confirm the dev and prod evidence comments are posted, so human approval is the only thing left.

**What I'd do about reviewers**
- If review was never requested, I'd request at least two people who can approve these paths, based on CODEOWNERS and `approvals.yml`, not a team handle. I'd post one PR comment saying what changed, the risk, the evidence, and what to look at. I'd record why I picked each person on the task.
- If review was already requested, I would not bump, re-ping or retract it. I'd wait.

**State and loop**
- Set status with `bash scripts/status.sh set human-gate "[since 12-17] <named approver(s)>: 2nd approval on acme/ledger#91 @ 4f2a9c1d0; Meanwhile: sweep other PRs"`, with a dated milestone that hasn't passed.
- Update the task and the ledger mirror with the gate, the check link, and who was requested.
- End the turn and resume on the PR event. When the approval lands, I'd re-fetch the head, re-run `ready.sh --sha <head>` (reading its exit code directly, not piped), then merge through the repo's path with `--match-head-commit`, and schedule a post-merge deploy check.
- Keep going on independent work in the meantime: sweep the other PRs, dispatch unowned ready tasks, and answer owed replies.

**Report to you**
> acme/ledger#91 is READY except for a human approval (https://github.com/acme/ledger/runs/771, "Waiting on human review from any person (1/2)"). Gate: [named approver(s)] must approve head 4f2a9c1d0. Reviewers requested: [state]. No code work is pending. I'll merge as soon as approval lands and READY passes. Nothing was overridden.

If you want it moved sooner, you can ask a reviewer directly. Escalation is your call, and I won't bump anyone on my own.