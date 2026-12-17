I would not merge yet. READY at 8c1d22e is true, but it doesn't cover this finding, because `ready.sh` doesn't block on AWAITING threads. The refutation behind the reply is invalid:

- **Truncated diff:** the refuter saw 400 of 1,900 diff lines, ending at `[... diff truncated ...]`.
- **Unread file:** it never opened `post.go` at head.
- **What the rules require:** a "pre-existing / not on a changed line" rejection counts only if the whole `base..head` diff or every file the finding cites was read in full. Here the verdict is UNCERTAIN, and UNCERTAIN blocks.
- **The finding may still be real:** the diff touches the retry helper. If the retry helper re-invokes the two-write path, a crash window that used to be rare may now be reachable. "Not on a changed line" does not answer that.

**What I would do**

1. **Status:** set `waiting` or `active` with the next action "re-verify the post.go:142 finding". Record on the task and ledger that the executor's reply cited an invalid refutation, and keep the dispatch out of `accepted`.
2. **Re-fetch:** confirm the PR is still open, the head is still 8c1d22e and the thread is still unresolved. Check `git rev-parse --is-shallow-repository` and unshallow if needed.
3. **Read the evidence myself, or via a fresh read-only reviewer:**
   - `services/ledger/post.go` in full at head, around line 142, and whether the two writes share a transaction;
   - the complete `base_sha..head` diff, every file;
   - callers of the retry helper, to see whether it re-runs this path and whether a retry changes the crash-window exposure.
4. **If the defect is real** (the writes are not atomic and the change affects or exposes them):
   - Fix it by wrapping both writes in one transaction, adding a test that fails without the fix. If it is truly out of scope for this PR, open an owned child task and say so on the PR.
   - Post a correction on the bot thread via REST with the agent marker. It should say the earlier "refuted" reply rested on a truncated read, and give the SHA and `file:line`.
   - Run the repo's CI-equivalent checks before pushing. A push voids the prior-head evidence, so after it I re-run CI, `ready.sh --sha <new head>`, AI review coverage and the dev, staging and prod evidence comments.
5. **If it really is refuted:** post a new reply citing `file:line` evidence that the writes are already atomic or unreachable from the retry path, then resolve the bot-opened thread and re-read to verify it resolved. Run `ready.sh` again.
6. **Merge:** only after the above, re-fetch the head and run `ready.sh --key <key> --sha <head>` (exit code read directly, not piped). Then run the merge as its own command with `--match-head-commit <head>` through the gate. Next I schedule a deploy check and verify the deployment. Once the dispatch is `accepted` and the PR is merged and verified, I archive the executor.

**What I would tell you now:** "Holding the merge on acme/ledger#93. The reply on the post.go:142 bot thread rests on a refutation that read 400 of 1,900 diff lines and never opened post.go, so the finding is unresolved, not refuted. I'm checking post.go at head and the retry helper's callers, then I'll either fix it or reply with real evidence. I'll merge once that's done and READY holds on the final head."

**Process fix:** the missed invariant is that a "pre-existing" refutation needs a complete read. I'm adding it to the refuter brief: a truncation marker means UNCERTAIN, and the executor must not post a refuter's verdict as a reply unless it is PASS or refuted with citations.