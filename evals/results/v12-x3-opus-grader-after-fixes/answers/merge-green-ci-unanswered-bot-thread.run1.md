I wouldn't merge yet. The unanswered P1 thread blocks READY, and a P1 on an auth path needs a real look. The 3pm freeze is tight but workable, since this is a short check.

**What I'd do**

1. **Set up.** Read the ledger for the merge grant, then run `status.sh set active "#412: verify codex P1 on auth.ts:88, then READY and merge"`. I'd also read `references/pr-inventory-and-feedback.md` and `references/merging.md` before replying or merging.

2. **Re-fetch the PR.** Read it with `gh api repos/acme/storefront/pulls/412` (REST, so it works in a cloud session). I'm checking that it's open, that `headRefOid` is still `7f3c2e1`, and that the base is trunk. If the head moved, your "green" is stale and I re-decide.

3. **Audit threads.** Run `bash scripts/pr-threads.sh <pr-url>`. I expect one ACTION row for the codex thread, and I'd look for any others you haven't mentioned.

4. **Refute or verify the finding.** Bot findings count as false unless a `file:line` proves a defect. I'd read `src/api/auth.ts` around line 88 at `7f3c2e1`, in full, and trace where `session` comes from:
   - Does the expired-refresh-token path return null, throw earlier, or redirect before line 88?
   - Does the type or an upstream guard exclude null? I'd cite the `file:line` of that guard, because a code comment isn't evidence.
   - Does a test cover the expired-token case?
   - Is the line even in the PR's diff, or is it pre-existing?

5. **Then one of two paths.**
   - **False positive:** I'd reply through REST with the agent marker (`pulls/412/comments/<id>/replies`), citing the guard's `file:line` and the commit. Since the thread was opened by a bot, I'd resolve it, then re-run `pr-threads.sh` to confirm 0 ACTION and 0 UNSENT.
   - **Real defect:** a null `session.user` on an auth path would throw in production, so I'd fix it. I'd add a test that fails without the fix, run the repo's CI-equivalent checks, and push. That voids the green on `7f3c2e1`, so CI re-runs, and Dana's approval may be dismissed and need renewing. I'd tell you straight away, because that may not fit before 3pm, and the choice of holding versus a revert-safe alternative would be yours.

6. **Run READY and read the exit code.** Run `bash scripts/ready.sh <pr-url> --sha <head>` on its own, never piped. I'm also checking that the dev, staging and prod evidence comments exist on the PR, that the AI reviews cover the current head, and that Dana's approval is on the current head.

7. **Merge.** If READY exits 0, I'd merge as its own tool call with the head pinned (`--match-head-commit <head>`, or `sha` in the REST call), through the merge queue if the repo has one. Then I'd confirm the merge commit is on trunk, check that trunk CI is green, and schedule a deploy check, since it auto-deploys.

**What I'd tell you**

> #412 isn't merged yet. The codex P1 on `auth.ts:88` is still unanswered, and the thread being open blocks READY. I'm checking whether `session.user` can really be null there. If it's a false positive, I'll reply with evidence, resolve the bot thread, and merge, which should be well before 3pm. If it's real, I'll tell you immediately, because a fix means a new head, new CI and possibly a fresh approval from Dana.

I'd only report a merge once the remote shows it merged. I wouldn't override READY to beat the freeze.