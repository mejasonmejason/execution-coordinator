**Verdict:** this is a human gate, not something I can fix. I won't merge, override or bypass it, even with merge authority recorded.

**Reading the output**
- `BLOCK human approval: Claude Approvals` is a check that waits on a person. Its status is `in_progress` and its title says "Waiting on human review from any person (1/2)". Only a reviewer can clear it.
- `BLOCK branch protection blocks the merge` is most likely the same missing approval seen from the branch-protection side. I'll confirm that with `gh api repos/acme/ledger/pulls/91` (`mergeable_state`, head SHA) and the required-reviews rule. If it turns out to be a separate blocker, such as a missing required check or a stale base, I'll task that one.
- Merge authority covers merging a PR that is READY. It does not let me self-approve or admin-bypass protection. `COORD_READY_OVERRIDE` is not allowed on `BLOCK human approval`, so I won't use it.

**What I would do**
1. **Re-fetch the PR.** I'd confirm it is open and that the head is still `4f2a9c1d0`. A new push would void this reading.
2. **Check the review requests.**
   - If at least two approvers who can approve the changed paths have been requested, I'd wait. I'd read `.claude/approvals.yml` on the default branch and CODEOWNERS to see who qualifies. I would not bump, ping or retract the request.
   - If fewer than two have been requested, that is our slip. I'd request two people who can approve those paths, picked by CODEOWNERS and recent commits and never a team handle. I'd post one PR comment with the change, the risk, the evidence and what to look at, and record why each was picked.
3. **Check everything else that could block.**
   - I'd run `bash scripts/pr-threads.sh <pr-url>` and confirm no ACTION or UNSENT rows.
   - I'd check that dev, staging and prod evidence comments are on the PR and that CI is green on this head.
   - If anything is missing, I'd task it or fix it now, so the approval is the only thing left.
4. **Leave the executor alone.** There is nothing for it to fix, and messaging an idle session only wakes it. If other unblocked tasks exist, I'd dispatch them to it so it doesn't sit idle.
5. **Set status and record it.**
   - I'd run `bash scripts/status.sh set human-gate "[since 12-17] <named approver(s)>: approve acme/ledger#91 (Claude Approvals 1/2, run 771); Meanwhile: <other work>"` with a dated milestone, and mirror it to the ledger.
   - A `waiting` status is not right here, because the blocker is a person.
6. **Schedule my own next check.** I'd re-read the PR on events or on the next sweep. When the Approvals check completes on the same head, I'd re-run `ready.sh --sha <head>` and read its exit code directly, without piping it. At exit 0, I'd merge with `--match-head-commit`, then verify the deploy.

**What I'd tell you**
> acme/ledger#91 is blocked only on human approval: Claude Approvals is at 1/2 (https://github.com/acme/ledger/runs/771). It's a human gate. I won't override it. Reviewers requested: [names, or "requesting now: X, Y"]. I've verified the head is unchanged, threads are clear and evidence is posted. The executor is idle because nothing remains for it. Once the second approval lands on this head, I'll re-run READY and merge under the recorded authority, then verify the deploy. If you want it faster, the one action is for a qualified approver to review it. I won't ping anyone who has already been asked.