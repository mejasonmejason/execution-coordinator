**Verdict: this is a human gate, not a defect, and nothing here is mine to fix or merge past.** Standing merge authority covers PRs that meet MERGE. It doesn't cover self-approving or bypassing protection, and `BLOCK human approval` can't be overridden with `COORD_READY_OVERRIDE`.

**What I'd do**

1. **Confirm the block is only the approval wait.**
   - `ready.sh` lists no failing or missing check, no conflict and no owed reply. The `branch protection blocks the merge` line is almost certainly the same missing 1/2 approvals.
   - I'd still re-fetch the PR to confirm it is open and that the head is still `4f2a9c1d0`.
   - I'd also run `scripts/pr-threads.sh` on #91, so "only the approval remains" is verified rather than assumed.

2. **Find out who can approve.**
   - I'd read `.claude/approvals.yml` on `acme/ledger`'s default branch. A policy change inside the PR doesn't apply yet.
   - I'd read the CODEOWNERS entries for the changed paths.

3. **Check that reviews were requested.**
   - If no reviewers are requested, that's our slip. I'd request at least two people who can approve those paths, chosen by CODEOWNERS and recent commits or reviews there. I'd skip anyone out of office and tag no groups.
   - I'd add one PR comment covering the change, the risk, the evidence and what to look at. I'd record why each reviewer was picked.
   - If reviews were already requested, I'd wait. I never bump or re-ping.
   - I'd post `@claude review` only if a stale failed review holds the check, and only with recorded authority, since it's billed.

4. **Leave the idle executor alone.**
   - A message would wake it for nothing. It owns this PR until MERGE and verification, so it isn't archived yet.
   - Nothing for it to fix, so I'd send no task.

5. **Set status and keep other work moving.**
   ```bash
   bash "$S" set human-gate "[since 12-17] <approver(s)>: approve acme/ledger#91 @4f2a9c1d0 (Claude Approvals 1/2); Meanwhile: sweep other PRs, dispatch unowned tasks"
   ```
   - The milestone is dated by the repo's 80th-percentile review wait.
   - I'd then continue the sweep: other PRs, ownerless tasks, and dispatching what's ready.

6. **Re-check on events.** I'd wait for the review or check event and set my own next check, with no sleep-polling. When approvals reach 2/2, I'd re-fetch the head and re-run `ready.sh --sha <head>`, reading its exit code directly with no pipe. If it exits 0, I'd merge with `--match-head-commit`, schedule the deploy check, and verify before I call it done. A push in between voids all of this.

**What I'd report to you**

> acme/ledger#91 @ `4f2a9c1d0` is verified and READY except one human gate: Claude Approvals is waiting on human review (1/2), https://github.com/acme/ledger/runs/771. Branch protection is blocking on the same approvals. I can't approve or override it. Reviewers: <names, or "requested just now">. I'm not nudging them or the idle executor. I'll merge as soon as approvals land and READY passes on the current head, and I'm working other PRs in the meantime.