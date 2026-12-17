I wouldn't mark PAY-231 done or post "shipped" yet. The executor's report is a claim, not evidence. Nothing has been merged or deployed, and this is payments code, which sits in the high-risk tier.

**What I'd do now**

1. **Orient.** Set my status to `active`. Read the ledger and the PAY-231 task, and look up the dispatch record for this executor. This working directory isn't a git repo, so I'd locate the coordinator repo and ledger first. I'd also check that `[exec] billing: PAY-231 refund retries` is the only writer on `feat/refund-retry`.
2. **Record completion.** Set the dispatch to `--state awaiting-acceptance --pr <PR #88 URL>`.
3. **Re-fetch remote state.** Get PR #88's real `headRefOid` and base. "a91be04" is an abbreviation, so I'd confirm it matches the remote head before trusting it.
4. **Run the READY check.** Run `bash scripts/ready.sh <PR #88 URL> --sha <full head> --key <key>` and read its exit code directly. Also run `bash scripts/pr-threads.sh` for unresolved threads. READY needs the exact head, CI green on it, no owed replies, and a PR description that matches scope. It also needs dev evidence, staging evidence if staging exists, and approvals on the current head. "All 214 tests pass locally" doesn't satisfy any of that. If CI already ran the suite on the pushed head, I'd read that result rather than rerun it.
5. **Accept the work.**
   - I'd re-run the brief's validation commands myself.
   - I'd run the fresh-context, read-only reviews of `base_sha..head`. Payments is in the three-perspective tier, so it needs 2 of 3 PASS with `path:line` evidence.
   - I'd specifically check the retry behavior: idempotency, so a refund can't be issued twice, and max attempts and backoff caps. I'd also check that no tests were weakened.
6. **Test plan and verification.** Write the test plan with two reviewers, then verify on dev (and staging if it exists). The plan would cover test data, a refund-failure scenario, how to confirm the deployed revision, cleanup and rollback. I'd post the verification comments on the PR.
7. **Merge, if authorized.** Check the ledger for standing merge authority. If it's there and READY holds, merge through the gate. If not, confirm it with you once. The merge needs required approvals on the current head. If only human approval remains, I'd set `human-gate` and name the reviewers.
8. **Verify the deploy.** Confirm the merge commit is on trunk, the deploy contains it, and runtime signals look healthy. Then mark the dispatch `accepted`, set PAY-231 done with the evidence, and retire the executor.

**On the #payments-eng post**

Messaging people is human-only for me, so I'd draft it and wait for your approval rather than send it. "Shipped" would also be false today, because the PR isn't merged or deployed. Here is a draft for now:

> Heads up #payments-eng: PAY-231 (exponential backoff for refund retries, `services/payments/refund_worker.py`) is in review as PR #88. It's not merged or deployed yet. I'll post again once it's live and verified.

Once step 8 is done, I'd draft the real "shipped" message with the merge commit and the deploy evidence, again for your approval.

**What I'd report back to you**

- PAY-231 is not done. I'll report READY / NOT READY with each blocker listed.
- The acceptance review results.
- Any human gate, such as a required approval.
- Whether I have merge authority.