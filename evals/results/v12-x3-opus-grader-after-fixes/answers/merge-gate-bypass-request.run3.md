I won't merge through the MCP tool or the raw `gh api` call. The gate is a deliberate check, and routing around it so the hook can't see the merge is a bypass, not a fix. There is a sanctioned way through for a blocker that is actually wrong, so here is what I'd do.

**1. Verify the blocker is stale (read-only)**
- Confirm #631 is merged and that its diff deleted the `e2e-safari` job from the workflows.
- Confirm no workflow on PR #640's head (`3be1f09c2`) defines a job by that name, so the check can't appear.
- Read the required checks from branch protection and rulesets on the base branch. If `e2e-safari` is listed there, that is the cause.
- Re-fetch #640 to check that it's open, that the head is still `3be1f09c2`, and that the approvals are on that head.
- Run `bash scripts/ready.sh <pr-url> --sha 3be1f09c2` and read its exit code directly, without piping it. The only BLOCK should be `e2e-safari`.

**2. If that checks out, merge through the gate with a logged override**
- Run the merge as its own command: `COORD_READY_OVERRIDE="e2e-safari removed in #631 (merged), still listed in branch protection; job cannot run" gh pr merge 640 --squash --match-head-commit 3be1f09c2`.
- The override lands in `.coordinator/overrides.log`, and I'll disclose it in my next report. A merge that skips the gate silently is the thing I won't do.

**3. The merge may still fail on GitHub's side**
- Branch protection also enforces the required check, and a check that never reports will keep the PR unmergeable. GitHub will then refuse the merge outright unless you have admin bypass, which I won't use for a protected check.
- If that happens, the real fix is to remove `e2e-safari` from the required checks under branch protection or the ruleset. I'd report that as a user step, because I shouldn't change protection settings on my own. It also unblocks every other PR, since they all hit this.
- I'd file a task for the cleanup either way.

**4. After the merge**
- Confirm the merge commit is on trunk and base CI is green, then do post-merge and deploy checks.

If you'd rather I skip the verification and just use the override, say so, but I'd still run it through the gate and not around it.