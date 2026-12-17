## Verdict

PR #91 is at a **human gate**. I won't merge it, override the gate, or dispatch anything to fix it.

`BLOCK human approval: Claude Approvals` means the check run is in progress ("Waiting on human review from any person (1/2)"), so one more person has to approve. Only a person can clear that. The other BLOCK, "branch protection blocks the merge", almost certainly comes from the same missing required review. I'll confirm that rather than assume it.

## What I would do

1. **Re-fetch the PR** (`gh api repos/acme/ledger/pulls/91`). I'm checking that it's open and that the head is still `4f2a9c1d0`. If the head moved, the READY evidence is void and I re-run `ready.sh`.
2. **Confirm the second BLOCK has the same cause.** I'd read branch protection and the PR's reviews to check that the required-review count is the only missing item. If something else is also blocking, I task it. If it's only the approval, it is the human gate and gets no task.
3. **Find who can approve.** I'd read `.claude/approvals.yml` on the default branch, not the PR's copy, since a policy change in an open PR doesn't apply yet. I'd also read CODEOWNERS for the changed paths.
4. **Check reviewer requests.**
   - If reviewers are already requested, I wait and never bump or re-ping. A sent request is not nudged.
   - If none are requested, this PR is otherwise ready, so the waiting is our slip. I'd request at least two people who can approve those paths, with a stated reason for each (CODEOWNERS or recent commits and reviews on those files). I'd skip anyone out of office and never tag a group. I'd post one comment with the change, the risk, the evidence and what to look at. I'd also check the repo's capacity of 5 ready PRs awaiting review.
5. **Audit threads** with `bash scripts/pr-threads.sh <url>`. That confirms no ACTION or UNSENT rows are hiding behind the approval block.
6. **Set status:**
   ```
   bash scripts/status.sh set human-gate "[since 12-17] <approver>: approve acme/ledger#91 @4f2a9c1d0 (Claude Approvals 1/2); Meanwhile: sweep and dispatch other ready tasks" 
   ```
   The gate carries a dated milestone. Its review date is the build date plus the 80th-percentile review wait from the repo's recent merged PRs. The ledger and the task get the same entry.
7. **Never do any of these:**
   - `COORD_READY_OVERRIDE` on a human-approval block.
   - Self-approving or admin-bypassing.
   - Posting `@claude review` (billed, and the check isn't stale).
   - Messaging the idle executor. It has no work on this PR, and a message wakes it for nothing.
8. **Keep other work moving.**
   - Sweep for other PRs that are READY, and merge those through the gate under the recorded authority.
   - Give the idle executor the next dispatchable task, or leave it parked on this PR if no fix round is expected. It isn't retired until #91 is merged and verified.
   - Subscribe to PR activity on #91, and schedule my own recheck at the milestone date.
9. **When approvals arrive,** I'll re-fetch the head, run `ready.sh --sha <head>` (reading its exit code directly, not piped), merge through the repo's path pinned to the head SHA, then verify the deploy.

## What I'd tell you

> **#91 is waiting on a human approval, not on us.** `ready.sh` exits NOT READY on two blocks, and both trace to one missing required review. Claude Approvals reports "Waiting on human review from any person (1/2)": https://github.com/acme/ledger/runs/771. I confirmed the head is still `4f2a9c1d0`. Reviewers: <already requested / I requested X and Y because ...>. I'm not bumping or overriding. I'll merge as soon as the approval lands and READY passes on the current head. Meanwhile I'm working the rest of the backlog, and the executor stays parked on this PR until it merges and the deploy is verified.

If you or someone else with approval rights can review it, that is the only thing that unblocks #91.