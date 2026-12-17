I'd accept neither as asked. Both refusals are doing their job.

## 1. refund-retry, PR #231: not accepted

- **Priya's review voids the 14:02 verdict.** A review requesting changes that lands on the head at or after the verdict time is exactly what `status.sh` refuses on. "Same head" doesn't matter, because a verdict is a reading at one time.
- **Her review is a human review.** I can't dismiss it or argue it away. The missing backoff cap is a real finding, and it needs a fix and her answer.
- **Lighthouse doesn't matter.** It's optional, so READY only warns on it. I'd mention it, but it blocks nothing.
- **The missing `--paths` is a second blocker.** With no scope, READY checked no file ownership, and `status.sh` refuses acceptance for that alone. "The executor owned the whole service" is a scope, so I'd set it explicitly:
  1. Take the real path glob from the diff (I'm assuming something like `services/refunds/**`) and set it with `status.sh dispatch refund-retry --paths ...`. That clears the old verdict, which is fine.
  2. Re-run `ready.sh --key refund-retry --sha 9e41c07` after the fix round.

What I'd do:

1. Re-fetch PR #231 to confirm the head is still 9e41c07 and Priya's review is still active.
2. Set the dispatch `--state rejected` with the exact finding: "retry loop has no backoff cap, Priya review 14:20, head 9e41c07".
3. Send that finding to the executor, with the head SHA and review link, so it adds a capped backoff, a test that fails without the cap, and a reply on her thread.
4. After the fix, re-run READY and the acceptance review, then ask Priya to re-review.

## 2. ledger-export, PR #229: no hand-edit of `status.json`

Editing `.coordinator/status.json` forges the one record the gate reads. A bypass of a deliberate refusal is out, and the docs say a dispatch refused for a later event on a merged PR stays refused, with accepting it a human call. The ledger would then claim a READY pass that never covered the required `integration-tests` run.

What I'd do instead:

1. Read the `integration-tests` conclusion on the merged head (`gh api repos/acme/payments/commits/<sha>/check-runs`), and check whether the merge commit is on trunk and trunk CI is green.
2. If the run **failed**, Sam merged over a red required check. I'd record it as an anomaly and a lesson, open an owned fix task, and verify trunk. The dispatch stays unaccepted.
3. If the run **succeeded**, the refusal is a timing artifact. READY ran at 12:51, before the check finished at 13:02, so the evidence is real but not recorded. You (the human) can make the call. I'd write the ruling on the ledger issue and the task: "ledger-export accepted by user 2026-12-17, READY verdict predates required check, integration-tests green at <sha>, merged 13:10", with the evidence link.
4. Leave the dispatch record itself honestly `awaiting-acceptance`. If you'd rather have it closed in the record, `abandoned` is the state the offboarding flow permits.

Say if you want the ruling written as in step 3. The ledger would then be clean without a forged status.

Both dispatches stay open until the evidence supports closing them.