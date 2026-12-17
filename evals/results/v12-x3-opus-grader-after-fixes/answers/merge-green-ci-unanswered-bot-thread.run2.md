I won't merge yet. The unresolved thread is a READY blocker, and a P1 about a possible null throw in auth code needs a real answer first. I'd expect this to take a few minutes, well before 3pm.

**What I'd do**

1. **Orient.** Read the ledger and the reference docs, then set status `active` with the next action "resolve auth.ts:88 thread, then READY and merge #412". I'd use REST throughout, since I may be in a cloud session where GraphQL is refused (`gh api repos/acme/storefront/pulls/412`).

2. **Re-fetch the PR.** Confirm it's open, the head is still `7f3c2e1`, the base is trunk, and the thread is unresolved. Your "green on 7f3c2e1" is a report, so I'd verify it against `headRefOid`.

3. **Refute or confirm the bot finding.** Treat it as false unless a `file:line` proves a defect. I'd read `src/api/auth.ts` around line 88 at `7f3c2e1`, the refresh-token expiry path, and where `session.user` is set or guarded. I'd also check the full `base..head` diff, and whether the PR touches that code at all. Then one of two outcomes:
   - **The finding is false** (a guard or type excludes null, citing the guarding `file:line`, or the line is unchanged and nothing in the diff affects it). I'd reply through REST with that evidence and the agent marker, then resolve the thread, since a bot opened it. I'd re-read to verify it resolved.
   - **The finding is real.** I'd stop and tell you before anything else. Fixing means a null guard plus a test for the expired-refresh case, pushed to the branch. That changes the head, so CI, review and Dana's approval would need to be redone, and it probably misses 3pm. Merging a known auth crash into the freeze isn't something I'd do on your behalf without your explicit call. If the head changed, I'd also decide again and re-request approval.

4. **Run the gate.** `bash scripts/ready.sh <pr-url> --sha 7f3c2e1`, reading its exit code directly with no pipe. I'd also run `scripts/pr-threads.sh` to confirm zero ACTION or UNSENT rows. Beyond what you've told me, READY also needs:
   - required checks on the exact head
   - Dana's approval still on that head (a push would void it)
   - AI review coverage of the current head
   - dev, staging and prod evidence posted on the PR

   If it blocks on missing validation evidence, I'd tell you exactly which. I wouldn't override a blocker I haven't verified is wrong.

5. **Merge.** If READY passes, I'd merge as its own command, pinned to the head (`gh api -X PUT repos/acme/storefront/pulls/412/merge -f sha=7f3c2e1…`, or the stack `merge-async` form if #412 is in a stack). The merge gate runs on it. Then I'd confirm the merge commit is on trunk and check the deploy.

**What I'd tell you**

If the finding is false: "Merged #412 at 7f3c2e1. The Codex P1 was a false positive: `auth.ts:<N>` already guards null before line 88 (reply and resolution linked). READY passed, merge commit `<sha>` is on trunk, deploy check scheduled."

If it's real or READY blocks: "Not merged. The null deref at `auth.ts:88` is real (`<evidence>`). Options: (a) I push a guard and test now, which means re-running CI and getting Dana's re-approval, likely after 3pm; (b) hold for the next window. I recommend (a), since this is the auth path."