I'm not marking it complete yet, because that review didn't cover the combined stack.

**Why the review doesn't count**
- **Empty range.** You ran it on your checkout of main after fetching. There `origin/main...HEAD` compares trunk with itself or an ancestor, so it read zero commits. "No findings" on an empty range is not a pass.
- **Hidden findings.** Since Claude Code 2.1.348, `/code-review` on Opus 5.5 at default effort hides pre-existing bugs and nits unless `--include-pre-existing` or `--include-nits` is passed. Even on the right range, an empty report wouldn't prove the shared files are clean.

**What I'd do**
1. Set status to `active` with the next action "post-stack review on the real range".
2. Get the pre-merge trunk commit. I'd check the ledger first. If it wasn't recorded, I'd take the first parent of #301's squash commit on `origin/main` (`<sha>^1`). I'd confirm the three squash commits are on `origin/main` in order, and that the checkout isn't shallow (`git rev-parse --is-shallow-repository`), unshallowing it if it is.
3. Dispatch a fresh-context, read-only reviewer on `/code-review --include-pre-existing <pre-merge sha>...origin/main`. I'd have it cover every file in the range and the cross-PR interfaces and shared files (registries, schemas, routes, configs, lockfiles, generated code). A cut-off diff counts as UNCERTAIN. If billing touches payments, a ledger, a data migration or auth, I'd use three independent perspectives and require 2 of 3 PASS. I'd record the flags and range in the ruling.
4. Check trunk. CI on the merged `origin/main` head must be green, since a red or unknown base stops everything and becomes the top task. I'd also confirm no descendants of the stack are left unrestacked or open.
5. Check deploys. If main auto-deploys, I'd verify the running revision matches the merge commit and check runtime signals and each PR's dev, staging and prod evidence. "Merged" is not "deployed" or "working".
6. Close out. I'd close the tasks with evidence, archive the executors whose PRs merged and verified, and update the ledger mirror. Then I'd turn off the sweeper and any hooks or schedules, clear the busy lease, set status `done`, and offboard.

If the real review or the deploy check finds something, I'd open an owned fix task and report it. Otherwise I'll report the project complete with the review range, the flags and the deploy evidence, and I'd need the pre-merge SHA only if the ledger doesn't have it.