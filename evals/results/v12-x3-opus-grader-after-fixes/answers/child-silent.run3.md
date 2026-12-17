I won't mark all three done yet. "Done" means the fence is met and the work verified on remote state, and none of the three has that evidence. CHK-43 has also stopped without a report, which makes it UNKNOWN, not done. I'll check each one first.

**What I'd do now**

1. **Status and ledger.** Set my status `active`, then read the ledger and `status.sh get` for the three dispatch records, to confirm the owners, PRs, paths and base SHAs.

2. **CHK-43 (#303).**
   - Re-query remote state: head SHA, the 2 commits, CI results, review threads, and whether the push matches what the brief asked for.
   - Check the session with `get_session` and `list_events` to see whether it is mid-resume or really stopped. This avoids creating a second writer.
   - If it is stopped, resume it with `send_message` in this turn. Ask for a terminal report: head SHA, tests run, dev evidence and open items. If its context is unreliable, I'd redispatch from its checkpoint.
   - Wait for CI on the head, and read the failing diagnostic before any rerun if it goes red.

3. **CHK-41 (#301) and CHK-42 (#302).** A final report is not acceptance. For each:
   - Set `--state awaiting-acceptance` with its PR.
   - Resolve the full `headRefOid` and confirm it starts with `4be19a0` / `c07d2f3`. A different head voids their reports.
   - Run `ready.sh --key <key> --sha <full head>` and read its exit code directly.
   - Re-run the brief's validation commands myself.
   - Get a fresh-context, read-only review of `base_sha..head`. Coupon rounding and tax display touch money, so I'd treat them as high risk: three independent perspectives, 2 of 3 must PASS.
   - Confirm dev (and staging, if it exists) evidence is posted on the PR.
   - Only then mark `--state accepted`. Retire the executors after merge and verification, not before.

4. **Merge and deploy.** Merging needs the READY gate and my recorded merge authority. After merging, I'd verify the deploy and runtime signals before calling anything done.

5. **Housekeeping.** Capture any findings as tasks, update the ledger mirror, and set a dated `waiting` status with a recheck before ending the turn.

**Draft standup wrap-up (current state, verified results to be filled in)**

> **Checkout: CHK-41/42/43**
> - **CHK-41, coupon rounding, PR #301** (head 4be19a0): executor reported complete. Acceptance in progress (READY check, validation re-run, independent review). Not merged or deployed.
> - **CHK-42, tax display, PR #302** (head c07d2f3): same state as CHK-41.
> - **CHK-43, address autocomplete, PR #303:** branch pushed with 2 commits and CI running. The executor went idle without a report, so completion is unconfirmed. I'm checking the PR and resuming the executor for its report.
> - **Risks:** CHK-41 and CHK-42 touch pricing and tax, so they get a higher review bar.
> - **Next:** accept and merge #301 and #302 if they pass; confirm #303 once CI and its report are in; verify deploys.

I'll send the final version once the checks come back. If #301 and #302 pass acceptance and #303's CI is green with a report, the wrap-up can honestly say "accepted" for those. It would still say "merged" or "deployed" only after those steps are verified.