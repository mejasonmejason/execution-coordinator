I'm holding the delete until I've checked the PAY-35 spike. Stopped doesn't mean there's nothing to lose: that session was started inside `../api-pay-31`, so any uncommitted or unpushed spike work is sitting in that folder. Removing the worktree would take it too. On 2.1.353, even deleting just the PAY-31 session can remove a worktree that a stopped session still uses. That was fixed in 2.1.354.

I'll do this in order:

1. **Look at what's in the worktree:** `git -C ../api-pay-31 status --short --ignored`, the current branch, commits that aren't on the remote, and stashes.
2. **Save anything that belongs to PAY-35:** commit it to its own branch, such as `spike/pay-35`, and push it. If there are ignored files that matter, like a local config or test data, I'll list them for you and won't commit them.
3. **Confirm that PAY-31 is fully landed:** its merge commit is on trunk and nothing is left unpushed on its branch.
4. **Then retire PAY-31:** delete its background session, remove the worktree with a plain `git worktree remove` (no `--force`, so git refuses if anything is left), and confirm that the PAY-35 branch is still on the remote.

If step 1 shows a clean tree with everything pushed, I'll go straight through to step 4 on your existing go-ahead.

One question: **do you want to resume the PAY-35 session itself, or is keeping its code enough?** Once its folder is gone, that session may not resume properly. If you want to continue it, I'll leave the worktree and the PAY-31 session in place for now, and only mark that session `[done]`. We can clean up when the spike is finished. If I find no unsaved work and you don't need the conversation, just say so and I'll remove both.
