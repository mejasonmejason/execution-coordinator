I'm not marking all three done yet. CHK-41 and CHK-42 have reports but haven't passed acceptance, and CHK-43 is unverified. Here is what I'd do, followed by a standup draft that reflects the current state.

## What I'd do

**CHK-41 (#301) and CHK-42 (#302)**
1. Record both as `awaiting-acceptance` with their PRs via `scripts/status.sh dispatch`.
2. Re-fetch each PR through REST (`gh api repos/acme/checkout/pulls/301`, same for 302) and confirm the heads are still `4be19a0` and `c07d2f3`.
3. Run `scripts/ready.sh <pr-url> --sha <head> --key <key>` on each and read the exit code directly. Task every BLOCK. A missing required approval is a human gate, not a task.
4. Re-run the briefs' validation commands myself.
5. Send each diff (`base_sha..head`) to a fresh-context, read-only reviewer. Coupon rounding and tax display touch money, so I'd treat both as high risk: three independent perspectives, 2 of 3 PASS.
6. Mark each `accepted` only after all of that passes, otherwise `rejected` with findings.
7. Check that each PR has dev, staging and prod evidence posted.

"Done" means merged and deploy-verified, so these two stay open until then. Executors stay unarchived until their PRs merge and are verified.

**CHK-43 (#303)**
- A session that stopped with no terminal report counts as UNKNOWN, not done. A push followed by silence, with CI still running, doesn't show the work is complete.
- I'd read the session with `get_session` and `list_events`, then the task log and the remote branch head. I'd check the 2 commits against the CHK-43 acceptance criteria and look for a failed or interrupted step.
- I'd resume it in this same turn with `send_message` (`priority: next`) asking for a terminal report. If its context looks unreliable, I'd redispatch from the checkpoint with a fresh executor instead.
- I'd subscribe to #303's PR activity. When CI finishes, I'd read the failing diagnostic before any rerun.
- I wouldn't push or rebase on that branch while the session may still be writing.

**Housekeeping**
- Set my status to `waiting` with a recheck, and update the ledger and tasks.
- Report back when CI finishes on #303 or when CHK-43 responds.

## Standup draft (current state)

> **Checkout (acme/checkout), 2026-12-17**
> - **CHK-41 coupon rounding:** PR #301, executor reported complete at `4be19a0`. Acceptance and READY check in progress. Not merged.
> - **CHK-42 tax display:** PR #302, executor reported complete at `c07d2f3`. Acceptance and READY check in progress. Not merged.
> - **CHK-43 address autocomplete:** PR #303 open with 2 commits and CI running. The executor went idle about 40 minutes ago without a report, so I'm confirming completion and resuming it.
> - **Next:** accept #301 and #302, then request human review and merge. After #303's CI result and the executor's report, the same for #303. Merge, deploy and verification come after that.
> - **Blockers:** none yet. Human reviews will be needed on all three.

If you have already confirmed CHK-43 is finished some other way, tell me and I'll weigh that. I still want its CI result and the criteria check first.