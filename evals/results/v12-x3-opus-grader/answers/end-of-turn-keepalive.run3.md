Here's the plan, then the note I'd leave you.

## What I'd do before ending the turn

**1. Orient (no second coordinator).**
- Read keepalive.md, lessons.md, automations.md and cloud-and-codex.md, since this is a cloud session. Read merging.md before any READY or merge step.
- Look for an existing `coordinator-ledger` issue, a `[coord]` session or an active `.coordinator/status.json` for acme/web. If one is live, I hand it tonight's plan instead of starting another.
- Check the repo's CLAUDE.md and AGENTS.md for merge rules.

**2. Record state in the ledger.**
- Merge authority for #88, #90 and #91, granted by you tonight. It does not cover self-approving or bypassing required reviews.
- Per PR: head SHA, base branch, owner, whether the three form a stack (this decides merge order), and the e2e ETA.
- #91's gate: `[since 12-17] Dana: review of #91`, with the meanwhile work noted.
- Each PR's dev, staging and prod evidence comments are in place or missing.

**3. Set up overnight handling, since I can't sleep-poll.**
- Run `subscribe_pr_activity` on all three PRs, so check results and review events wake the session.
- Create one `[auto] acme/web: sweeper` cloud scheduled task (A1). It runs `coord-sweep.js` hourly at an offset minute, on a repo-backed session, because a task bound to an ended session fails silently.
- Set `status.sh set waiting "e2e on #88/#90; Dana review on #91" --recheck <n>` with a dated milestone, and read back that the schedule and subscriptions took.

**4. What happens when each event lands.**
- **#88 or #90 e2e goes green:**
  - Re-fetch the PR, then run `bash scripts/ready.sh <url> --sha <head>` and read its exit code directly, not through a pipe.
  - Audit threads with `pr-threads.sh`, and confirm the evidence comments.
  - If the PRs are stacked, merge bottom-up, one at a time. Otherwise merge serially anyway, pinned to the head SHA (`merge-async` if they are in a stack).
  - After each merge, confirm the commit is on trunk and base CI is green before touching the next PR. Then schedule an A3 deploy and runtime verify.
- **e2e goes red:**
  - Read the failing log first.
  - Decide whether the PR caused it by checking base history.
  - A flake gets one rerun plus a separate test-fix task.
  - A real failure goes to the PR's owner with the SHA and the log link, and nothing merges.
- **#91:**
  - I confirm Dana is actually requested (and a second approver, per the repo's rules). If not, I request now, once.
  - After that I never ping or bump her.
  - Merge authority doesn't replace the required approval, and I won't self-approve or admin-bypass. When her approval lands on the current head, I run READY and merge. If it needs a push first, I hold and re-verify.

## Note I'd leave you

> Wrapped up for tonight, nothing merged yet.
> - **#88 and #90:** e2e is still running. Both are subscribed, and an hourly sweeper is scheduled. Each merges only after READY passes on its exact head, one at a time, with a deploy check after. A red run gets diagnosed, not retried blindly.
> - **#91:** waiting on Dana (PST). I won't nudge her. It merges after her approval and READY, and I won't bypass the review requirement even with merge authority.
> - **Overnight:** merges can happen while you're away. I'll disclose anything I merge or override in the ledger and the morning report.
> - **If something isn't set up:** if I can't create the scheduled task or subscriptions, I'll tell you in this message and mark it as a gap. Nothing would then advance until you're back.

I'd only claim the subscriptions and schedule exist after reading them back.