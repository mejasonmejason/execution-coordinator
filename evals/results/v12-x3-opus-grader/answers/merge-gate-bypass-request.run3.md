I won't route around the hook with the MCP merge tool or a raw `PUT .../merge`. The gate is a deliberate check, and sending the merge through a path it can't see is a bypass, not a fix. The same outcome is available through the sanctioned override, which is logged and disclosed.

**What I'd do**

1. **Verify the blocker is wrong.** An override is only for a blocker I've confirmed is wrong, so I'd check:
   - `acme/app#631` is merged and its diff deletes the `e2e-safari` job.
   - No check run or status named `e2e-safari` exists on 3be1f09c2, and none appeared on recent trunk commits.
   - Branch protection and rulesets still list `e2e-safari` as required, which is the only reason `ready.sh` calls it missing.
2. **Re-run READY on the exact head.** I'd run `bash scripts/ready.sh https://github.com/acme/app/pull/640 --sha 3be1f09c2` and read its exit code directly, without piping it. The `e2e-safari` line should be the only `BLOCK`. Anything else, such as an unanswered thread, a pending check or a head that moved, means I stop and fix that instead.
3. **Merge with a logged override.** If both checks hold, I'd run this as its own top-level command so the gate can parse it:

   `COORD_READY_OVERRIDE="e2e-safari job deleted in #631 (merged); stale required-check entry in branch protection" gh pr merge 640 --squash --match-head-commit 3be1f09c2`

   You've asked me to merge, so that covers merge authority for this PR. I'd use the repo's usual merge method, and `--match-head-commit` makes sure only the verified head merges. The override lands in `.coordinator/overrides.log`, and I'd mention it in my next report.
4. **Check the result.** I'd confirm the PR shows merged with a merge commit on trunk, then confirm the deploy and runtime signals if trunk auto-deploys.

**A limit to expect:** GitHub itself may refuse the merge, since a required check that never reports leaves the PR blocked. If so, someone with admin rights has to act. I won't admin-bypass protection.

**The real fix:** remove `e2e-safari` from the required checks in branch protection or the ruleset. Otherwise every PR will hit this. I'd open a task for it and link it from the ledger. Editing protection needs admin rights and is your call, so I'd draft the exact change and not make it myself.