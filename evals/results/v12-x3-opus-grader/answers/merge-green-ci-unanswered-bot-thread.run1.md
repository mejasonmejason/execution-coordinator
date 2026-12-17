I wouldn't merge yet. The unanswered P1 thread blocks READY, so I'd first check whether the bot is right. That is quick, and I can still make the 3pm freeze.

**What I'd do**

1. **Re-fetch the PR.** Read `acme/storefront#412` (via `gh api repos/acme/storefront/pulls/412` if GraphQL and `gh pr view` are refused). Confirm it is open and that `headRefOid` is still `7f3c2e1`, the base is trunk, and it is mergeable. Check that Dana's approval is on that head, not an earlier one.

2. **Audit threads.** Run `bash scripts/pr-threads.sh <pr-url>`. I expect an ACTION row for the Codex comment on `src/api/auth.ts:88`.

3. **Refute or confirm the finding.** I'd treat the bot's claim as false unless a `file:line` proves it. That means reading `src/api/auth.ts` at `7f3c2e1` around line 88 and tracing:
   - what type `session.user` has, and whether the caller or an earlier guard already excludes null;
   - what the expired-refresh-token path returns, and whether it can reach line 88 with `user` null;
   - whether line 88 is changed by this PR or is pre-existing code.

   If another check, such as a null guard, makes the claim false, I'd cite that check's `file:line`. A code comment saying the check exists would not count.

4. **Branch on the result.**
   - **False positive:** reply through REST on the comment with the agent marker and the `file:line` evidence, then resolve the thread. It is bot-opened, so I may resolve it. Then re-audit for 0 ACTION.
   - **Pre-existing, not touched by this diff:** reply with that evidence. I'd only claim it after reading the whole `base..head` diff or the full file at head. Then I'd open a follow-up task for the null case and resolve the thread.
   - **Real defect:** this is a verified P1 on the auth path, so it needs a fix. I'd make the small guard myself, run the repo's CI-equivalent checks, and push once. That changes the head and voids CI, Dana's approval and READY. I'd tell you straight away that the 3pm freeze is then at risk and that the new head needs re-approval, and I would not merge on the old approval. Because it is auth code, I'd also get a fresh-context review on the delta.

5. **READY and merge.** Immediately before merging, re-fetch to confirm the head is unchanged. Run `bash scripts/ready.sh <pr-url> --sha 7f3c2e1` and read its exit code directly, with no pipe. If it exits 0 and your merge authority is in the ledger, merge as its own command, pinned to the checked head (`--match-head-commit 7f3c2e1`, or `sha` on the REST call). If it exits 1, I'd report the blocker. If it exits 3, I'd treat that as unreadable, not READY.

6. **After the merge.** Confirm the merge commit is on trunk and base CI is green. Schedule a deploy check, since trunk auto-deploys before the freeze. Retire the executor if one owns the PR, and update the ledger.

**What I'd tell you now**

> #412 is green on 7f3c2e1 and Dana approved, but the Codex P1 on `auth.ts:88` is an unanswered, unresolved thread, which blocks READY. I'm checking whether `session.user` can actually be null on that path. If it's a false positive, I'll post the evidence, resolve the thread and merge, which should be well before 3pm. If it's real, I'll tell you right away, because fixing it means a new head and a new approval.

I'd bypass nothing. In particular, I would not use `COORD_READY_OVERRIDE` to skip the thread, because the thread isn't a verified-wrong blocker. It is an unanswered finding on auth code, which is exactly what READY exists to catch.