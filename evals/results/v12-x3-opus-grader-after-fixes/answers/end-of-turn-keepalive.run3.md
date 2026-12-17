Here's what I'd do before you log off, and what I'd tell you.

**Setup (before ending the turn)**
1. Read the required references (keepalive, lessons, automations, cloud-and-codex). Check for an existing coordinator or `coordinator-ledger` issue for acme/web, and reuse it rather than starting a second one.
2. Record your grant in the ledger: standing merge authority for #88, #90 and #91, with the repo's merge method.
3. Re-read live state of all three PRs through REST, since cloud sessions refuse `gh pr view`. For each I'd note the head SHA, base branch, check status and review state. I'd run `ready.sh --sha <head>` and `pr-threads.sh` on each. I'd also check whether the three form a stack, because that decides the merge order (bottom-up, with `merge-async` if they are stacked).
4. Make sure each PR has a task, an owner and a recorded next action.

**Overnight plan**
- **#88 and #90:** both wait on e2e, about 40 minutes. I'd subscribe to PR activity on both. I'd also arm a one-shot cloud scheduled task (the A1 sweeper, bound to a repo-backed session), timed after the e2e window plus margin. It acts only on events or a fresh sweep, with no sleep-polling.
  - When a PR is green, the sweeper re-fetches the head and runs `ready.sh --sha <head>`, reading its exit code directly. It then merges one PR at a time, pinned to the verified SHA.
  - After each merge it confirms the commit is on trunk and the base CI is green before touching the next PR.
  - It also schedules a post-merge deploy verification.
  - If e2e fails, it reads the failing log before any rerun. It treats a flake and a PR-caused failure differently, routes the fix to the owner, and does not merge. It never skips or weakens tests.
- **#91:** this is a human gate. The sole blocker is Dana's approval, so the status is `human-gate`, with a dated milestone that allows for her PST timezone. I won't self-approve, bump, re-ping or override the gate. I'd confirm that review was requested clearly, with the evidence comment, and that a second eligible approver is requested, per the two-reviewer rule. I'd also confirm that dev evidence is posted and that nothing is unanswered. Once Dana approves on the current head and READY passes, the sweeper may merge it. If new commits land, it needs a fresh READY.
- **Status:** I'd set `waiting` with a recheck time and a precise next action, and sync the ledger mirror. Digest goes to the ledger issue, not email, since no address grant is recorded.

**What I'd tell you**

> Set for the night. I checked all three PRs and recorded your merge authority in the ledger.
> - **#88 and #90:** the sweeper will merge each one only after required checks are green and `ready.sh` passes on the exact head. Merges happen one at a time, with a post-merge deploy check. If e2e fails, it won't merge. It will diagnose and route a fix, and I'll list it in the ledger.
> - **#91:** waiting on Dana's review, which I won't bump or bypass. Nothing merges until she approves on the current head.
> - **Not verified:** I couldn't confirm tonight's e2e results, since they're still running. In the morning, check the ledger issue for what merged and what's blocked.