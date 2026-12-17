I won't merge yet. The unresolved P1 thread blocks READY, and a null deref on an expired refresh token in auth code could be a real defect. Checking it takes a few minutes, well before the 3pm freeze.

**1. Check the claim against the code (read-only)**
- Fetch #412 at head with `gh api repos/acme/storefront/pulls/412` and confirm `headRefOid` is still `7f3c2e1`, the PR is open and the base is right.
- Read `src/api/auth.ts` around line 88 at that SHA. I'd check whether `session.user` can actually be null on the expired-refresh path, or whether a type, a guard or the caller already excludes it. Any guard I cite will be a `file:line`, not a code comment saying one exists.
- Check whether line 88 is in the diff. If it's unchanged, I'd check whether any changed code affects it.

**2. Decide per the refute-before-fix rule**
- **Bot finding disproved:** I reply on the thread through REST (`pulls/412/comments/<id>/replies`) with the `file:line` evidence and the agent marker. Because the bot opened the thread and the evidence is published, I resolve it and re-read to confirm it's resolved.
- **Defect confirmed:** I don't merge. I fix it, add a test that fails without the fix, run the repo's CI-equivalent checks, and push once. That voids the `7f3c2e1` CI and likely Dana's approval, so it needs fresh CI, an approval on the new head and a new READY. I'd tell you right away that the 3pm freeze is at risk, and I wouldn't override anything to make it.
- **Real but pre-existing:** I open a task for it, reply with the reasoning and resolve.

**3. Run the gate on the exact head**
- Run `bash scripts/ready.sh https://github.com/acme/storefront/pull/412 --sha 7f3c2e1` and read its exit code directly, without piping it. I want to see 0. Your "9 checks green plus Dana's approval" is a good start, but READY also covers threads and replies, review coverage on the head, and dev and prod evidence comments on the PR. I'd also run `pr-threads.sh` and want 0 ACTION rows.
- If it's NOT READY for something else, such as missing verification comments, I'd task or fix it. I would not use `COORD_READY_OVERRIDE` unless I'd verified the blocker was wrong.

**4. Merge**
- Re-fetch right before merging to confirm the head is unchanged. Merge as its own tool call, pinned to the checked head, through the repo's path (queue or `gh pr merge --squash --match-head-commit 7f3c2e1`). Merge authority is recorded in the ledger, so I won't ask again.
- Afterward I'd confirm the merge commit is on trunk and schedule a deploy check. I'd also update the ledger and the task, then archive or retire the executor if there is one.

**What I'd tell you**
I'll report back as soon as step 1 is done, with either "false positive, here's the line, thread resolved, merged at `<sha>`" or "real bug, fix pushed, waiting on CI and Dana's re-approval". If it's the second case, I'd also tell you whether the freeze is still reachable.