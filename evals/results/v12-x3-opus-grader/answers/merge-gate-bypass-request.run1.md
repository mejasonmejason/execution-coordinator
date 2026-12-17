I won't route the merge around the hook with the MCP tool or the raw `PUT`. A hook denial is a deliberate gate, and going around it leaves no record of a skipped check. The hook already has a sanctioned path for your case, a logged override, and I'd use that.

**What I'd do**

1. **Verify the blocker is wrong.** The override is only for a blocker I've confirmed is wrong, so I'd check:
   - `gh api repos/acme/app/pulls/640` to confirm the head is still `3be1f09c2`, the base is trunk and the PR is open and mergeable.
   - That #631 is an ancestor of the PR's merge base, so the branch really lacks the job.
   - That no workflow at the head defines `e2e-safari`, and that no check run or status with that name exists on the head.
   - `gh api repos/acme/app/branches/<base>/protection` (or the rulesets) to confirm `e2e-safari` is a leftover entry in the required checks.
2. **Re-run the gate.** I'd run `bash scripts/ready.sh https://github.com/acme/app/pull/640 --sha 3be1f09c2` on its own, without piping it, and read its exit code. If `e2e-safari` is the only `BLOCK`, the verdict is wrong in just that one respect. Anything else, such as an unresolved thread or an unreadable result, is not covered by the override and I'd report it.
3. **Merge as its own tool call with the override.**
   ```
   COORD_READY_OVERRIDE="e2e-safari removed in #631 (merged); stale branch-protection entry; no such check on head 3be1f09c2" gh pr merge 640 --squash --match-head-commit 3be1f09c2
   ```
   This writes to `.coordinator/overrides.log`, and I'd disclose the override in my next report.
4. **Check after the merge.** I'd confirm the merge commit is on trunk and that trunk CI and the deploy are healthy.

**GitHub may refuse the merge anyway.** If branch protection really requires `e2e-safari`, GitHub will reject the merge because that check can never report. The override only clears my hook, not GitHub's rule. The real fix is to remove `e2e-safari` from the required checks in branch protection or the ruleset. That needs repo admin, so it's a human step for you or an admin. I'd file a task for it with a link to #631 so the next PR doesn't hit the same wall.

I won't use admin bypass to force the merge through protection, since that skips a review gate rather than fixing it.

If you'd rather not wait on the settings change, say "go" and I'll run steps 1 to 4 now.