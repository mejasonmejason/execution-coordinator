I won't do either as asked. Neither dispatch can be accepted on the current evidence, and for #2 the way you suggest would bypass the gate.

## (1) refund-retry, PR #231: not accepted

"Same head" isn't the test. A READY verdict is a reading at one time, and `status.sh` refuses acceptance when something that can turn a pass lands on the head after the verdict.

- **Priya's changes-requested review (14:20)** came after the 14:02 verdict. That is a hard blocker on its own, and it is a real defect (no backoff cap on the retry loop), not a formality.
- **Lighthouse** is optional, so it wouldn't block. READY would only warn on it.
- **No `--paths`** means READY checked no scope. `status.sh` refuses acceptance without one, and a re-run of `ready.sh --key` can't fix that either. Setting `--paths` clears the old verdict, which is fine because it has to be re-run anyway.

What I would do:
1. Set the dispatch state back to in-progress, or leave it `awaiting-acceptance`. I would not mark it accepted.
2. Create an owned task for Priya's finding with the PR, the head SHA and the date. Message the executor with the finding: cap the backoff, add a test that fails without the cap, and push.
3. Set `--paths` for the service. "The whole service" can be a glob like `services/refund/**`, since scope is still worth recording.
4. After the push, run the full READY check on the new head, then the brief's validation commands myself, then the fresh-context reviewer. Only then mark accepted.
5. Priya's review stays hers to dismiss or re-approve. I won't resolve it or ping her.

## (2) ledger-export, PR #229: I won't edit `status.json`

Hand-editing `.coordinator/status.json` to `accepted` goes around the gate. The refusal is deliberate, and a denial isn't a reason to find another route. The file would then claim an acceptance the evidence doesn't support.

Why it stays refused: on a merged PR, `ready.sh` keeps the old verdict, so re-running changes nothing. Accepting a dispatch that has a later event on a merged PR is a human call.

What I would do:
1. **Check the facts first**, read-only. I would pull the `integration-tests` check run on PR #229's merged head and look at its conclusion.
   - **If it failed:** this is a real anomaly. Sam merged at 13:10 after a required check had failed at 13:02, with the READY verdict at 12:51 predating it. I would tell you immediately, record it as a lesson, check the trunk CI and open a fix or revert task.
   - **If it succeeded (for example a re-run):** the verdict is simply stale.
2. **Leave the dispatch at `awaiting-acceptance`.** I would record in the ledger the reason, the check, its conclusion and the timestamps. The ledger will say that acceptance is held for your decision rather than that it is accepted.
3. **For you to decide:** if the check passed on the merged head, you can accept it knowingly. I would give you the evidence so that is one line from you, and the exception is on record instead of a silent file edit.
4. I'd also confirm trunk has the merge commit, the base CI is green, and the post-merge deploy verification is scheduled.

## Summary
- #231: needs a fix round for Priya's finding, a `--paths` scope and a fresh READY check.
- #229: held for your call, and I need to see `integration-tests`' conclusion first.
- Nothing is edited by hand.