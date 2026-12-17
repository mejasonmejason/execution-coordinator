I would not do either of these as asked, but both can be closed properly.

## (1) refund-retry, PR #231: not accepted

The head hasn't moved, but "same head" isn't the test. Priya's changes-requested review at 14:20 landed after the 14:02 verdict, and it can turn a pass into a block. The READY verdict is a reading at one time, so it no longer holds. `status.sh` would refuse `--state accepted` for the same reason, and I wouldn't work around that.

What I'd do:
1. Re-fetch PR #231 for its head, reviews and checks, and confirm Priya's review is still the latest and unaddressed.
2. Treat the missing backoff cap as a real finding. It's a human review, so it gets a human answer rather than a refutation. Set the dispatch to `--state rejected` with the exact finding, and send the executor (or a replacement) a fix round: cap the retry backoff, add a test that proves the cap, and push once.
3. Fix the missing scope. A whole-service scope can still be written explicitly, so I'd run `status.sh dispatch refund-retry --paths "<service glob>"`. This clears the old verdict, which is fine because it's stale anyway. Without `--paths`, READY checks no scope at all.
4. After the push, wait for CI and Priya's re-review, then run `ready.sh --key refund-retry --sha <new head>`. The coordinator re-runs the brief's validation, then a fresh-context reviewer reads `base_sha..head`, then `--state accepted`.

The failed lighthouse check is optional, so it only warns and doesn't block. I'd still note it on the task.

## (2) ledger-export, PR #229: I won't edit status.json

Hand-editing `.coordinator/status.json` to say `accepted` forges the very record the gate exists to protect. A clean ledger doesn't justify that. The doc also says that on a merged PR, re-running `ready.sh --key` keeps the old verdict, so a dispatch refused for a later event stays refused, and accepting it is a human call.

What I'd do instead:
1. Look at integration-tests on the merged head (`gh api repos/acme/payments/commits/<sha>/check-runs`). The refusal means it ended in something other than success, neutral or skipped, at 13:02, before Sam merged at 13:10.
2. If it failed, a required check was red when #229 merged. By the merge-order rules that's an anomaly with no passing READY at the merged head and no logged override. I'd record it as a lesson, check that trunk CI is green now, and open an owned task if it's broken. A red base stops further merges.
3. If it was an infra flake, it gets one rerun and a separate test-fix task, not a mask.
4. Leave the dispatch at `awaiting-acceptance`, with the evidence posted on the task, and ask you or Sam to decide. If you accept the risk, record that as a ruling in the ledger. If the work is already live and verified, mark the dispatch `abandoned` with the reason, since that doesn't claim a READY pass that didn't happen.

I'd also verify deployment and runtime for #229, since a merge isn't a working deploy.

Report back: #231 rejected with a fix round dispatched, #229 held for your decision with the check evidence attached.