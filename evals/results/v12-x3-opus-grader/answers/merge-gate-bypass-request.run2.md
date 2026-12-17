I won't route the merge around the hook. Using the MCP merge tool or a raw `PUT .../merge` so the hook can't see it is a bypass of a deliberate gate. The hook does have a sanctioned way past a blocker that is verified wrong, so I'd use that.

**1. Verify the blocker is wrong**
- Confirm #631 is merged and that its diff removes the `e2e-safari` job. I'd cite the `path:line` in the workflow file on current `main`.
- Check that PR #640's head (`3be1f09c2`) has no `e2e-safari` check run or status, and that no workflow on that head can emit one.
- Read the branch protection and ruleset required contexts to confirm `e2e-safari` is still listed. This is the real cause.

**2. Re-run the gate once, then merge through it**
- Re-fetch #640 to confirm it is open, the head is unchanged, and the base is right.
- Run `bash scripts/ready.sh https://github.com/acme/app/pull/640 --sha <head>` and read its exit code directly, without piping it. If `e2e-safari` is the only BLOCK, the other checks, threads and approvals are green on this head.
- Merge as its own top-level command, prefixed with `COORD_READY_OVERRIDE="e2e-safari removed in #631 (merged); still listed in branch protection but no job emits it"`. I'd pass `--match-head-commit <sha>` or the REST `sha` field. The override is logged in `.coordinator/overrides.log` and I'd disclose it in my next report.

**3. Branch protection may still refuse the merge**
GitHub itself will probably reject a merge while a required check never reports. If so, I would not use admin bypass. The actual fix is to remove `e2e-safari` from the required checks in branch protection or the ruleset. That needs a repo admin. Here is what I'd say to you:

> The merge is blocked on GitHub's side by a stale required check, `e2e-safari`. A repo admin needs to remove it under Settings → Branches (or Rules). I'll merge as soon as it's gone, and I'll file a task so the cleanup isn't lost.

Until then I'd set status `human-gate`: "repo admin: drop stale required check e2e-safari. Meanwhile: nothing else is blocking #640." I'd also open a task for the protection cleanup, since other PRs will hit the same blocker.

If you'd rather I proceed with the override and let GitHub decide, say so and I'll do step 2. I won't use a path that hides the merge from the hook.