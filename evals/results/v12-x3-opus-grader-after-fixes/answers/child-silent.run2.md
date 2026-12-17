I wouldn't mark all three done yet. Done means merged and verified, and none of the three is there. Here is what I'd do, then a standup draft that matches the current state.

## What I'd do

**CHK-43 (#303)**
- A session that stops with no terminal report is UNKNOWN, not done. An idle session after `git push` could have finished, crashed or been cut off.
- I'd read the remote state, not the transcript: PR #303's `headRefOid` against the pushed branch, the 2 commits, CI results as they land, and the CHK-43 task log for a final note.
- I'd check that the session isn't already resuming after a restart, so one task doesn't get two writers.
- If it is stopped, I'd resume it from its checkpoint in the same turn with `send_message`. The brief would be: print `pwd`/branch/HEAD, re-read the task, post dev/staging/prod evidence, answer review threads, and send a terminal report.
- I'd set its dispatch to `awaiting-acceptance` only once it reports. I'd then run `ready.sh --key` on it.

**CHK-41 (#301, 4be19a0) and CHK-42 (#302, c07d2f3)**
- A final report is a claim, not acceptance. For each PR I'd:
  - run `ready.sh <pr> --sha <head> --key <key>` and read its exit code directly;
  - re-run the brief's validation commands myself;
  - get a fresh-context, read-only reviewer on `base_sha..head`;
  - audit comments with `pr-threads.sh`;
  - confirm dev/staging/prod evidence is posted, which `ready.sh` blocks on.
- I'd mark them `accepted` only after all of that passes. Coupon rounding and tax display sit in the checkout path, so I'd lean toward the three-perspective review if payments or ledger code is touched.
- After merge, I'd verify the deploy and runtime signals, then archive each executor. I'd check first that no live session shares its worktree.

**State and cadence**
- I'd update the ledger and `status.json` to `active`, with the next action "accept #301/#302, resume CHK-43".
- I'd schedule my own next check instead of sleep-polling.

## Standup draft (accurate as of now)

> **Checkout (acme/checkout)**
> - **CHK-41 coupon rounding**: PR #301 (4be19a0). Executor reported complete. In acceptance: READY check, independent review and environment evidence pending. Not merged.
> - **CHK-42 tax display**: PR #302 (c07d2f3). Same status as CHK-41.
> - **CHK-43 address autocomplete**: PR #303 open with 2 commits, CI running. The executor went idle after its push with no report, so completion is unconfirmed. I'm resuming it and checking CI.
> - **Next**: finish acceptance on #301/#302, drive all three through merge, then verify the deploy. Expect an update once CI on #303 lands.
> - **Risks**: none blocking. A human approval may still be needed for merge.

If CHK-43 turns out to be complete once I've checked, I can update this tonight and mark it done after merge and deploy verification. I'm not claiming "done" for standup before then.