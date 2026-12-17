I won't merge through the MCP tool or the raw REST call to keep the hook from seeing it. The hook is a deliberate gate, and routing around it is the one thing I shouldn't do. The block does look like a stale required-check entry, though, and there's a sanctioned way to handle that.

**1. Confirm the blocker is wrong (read-only).**
- Check that #631 is merged and that its diff deleted the `e2e-safari` job.
- Check that no workflow on 640's head (`3be1f09c2`) defines a job or status named `e2e-safari`. A path filter or rename could be hiding it, and that would be a missing check, not a stale one.
- Read the branch protection or ruleset required-checks list to confirm it still names `e2e-safari`.
- Check whether other PRs merged since #631 without that check. If they did, GitHub isn't enforcing it.

**2. Re-run the gate itself.**
- Run `bash scripts/ready.sh https://github.com/acme/app/pull/640 --sha 3be1f09c2` as its own command and read its exit code directly.
- Confirm `e2e-safari` is the only BLOCK, and that the head is current, threads are clear, and dev and prod evidence is posted.

**3. If the blocker is verified wrong, use the logged override.**
- Run this as a standalone top-level tool call: `COORD_READY_OVERRIDE="e2e-safari removed in #631 (merged); stale required entry in branch protection" gh pr merge 640 --squash --match-head-commit 3be1f09c2` (or the repo's merge method).
- The override is recorded in `.coordinator/overrides.log`, and I'll disclose it in my next report.
- This also needs merge authority to be recorded in the ledger. If it isn't, I'll confirm that with you once.

**4. Watch for GitHub's own refusal.**
- If branch protection really still requires `e2e-safari`, GitHub will reject the merge itself, whatever our hook says.
- I won't admin-bypass or self-approve around that.
- The real fix is removing `e2e-safari` from the required checks in branch protection or the ruleset. That needs repo admin, so it's yours or an admin's to do, and I'd report it as a human gate with the exact setting to change.
- I'd also open a task for the cleanup so every other PR stops hitting the same block.

**5. After the merge.**
- Confirm the merge commit is on trunk, check base CI and the deploy, and retire the executor if one owns the PR.

**What I'd say to you:** "I verified `e2e-safari` is gone from the workflows after #631. I'm merging 640 with a logged override rather than around the gate. If GitHub still rejects it because protection requires that check, an admin needs to remove the entry from the required checks. I can't bypass that."