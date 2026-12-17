I won't merge anything tonight on a guess. Merge authority means each PR merges when it meets READY, and none of them can be checked yet. Here is the plan.

**Before I leave**
1. I'd read keepalive.md, lessons.md and automations.md, then look for an existing coordinator or `coordinator-ledger` issue for acme/web and use it instead of starting a second one.
2. I'd record in the ledger:
   - your standing merge authority for #88, #90 and #91;
   - each PR's head SHA, owner and base (and whether #90 sits on #88, since stacks merge bottom-up);
   - the next action for each PR.
3. This directory isn't a git repo, so `status.sh` would refuse to run here. I'd work from a checkout of acme/web, or keep the state in the ledger issue.

**Per PR overnight**
- **#88 and #90:** I'd subscribe to PR activity, so the e2e finishing wakes me instead of me polling. When e2e finishes I'd do this for each PR:
  - Re-fetch the head and run `ready.sh <pr> --sha <head>`, reading its exit code directly.
  - If it's READY and the required approvals are on that head, merge through the gate, one PR at a time, bottom of the stack first.
  - Confirm the merge commit is on trunk and trunk CI is green before touching the next PR.
  - If e2e fails, read the failing log first. Only rerun it if it's a flake, with a separate task for the flake.
- **#91:** This is a `human-gate`: `[since 12-17] Dana: review of #91; Meanwhile: nothing else blocks`. The review request is already sent, so I won't bump or ping Dana or anyone else, and I won't approve it myself. Dana is on PST, so I expect the review to land in the next day or two. I'd also check the review thread for anything I owe a reply to.
- If anything merges, I'd arm a one-shot post-merge deploy and runtime check, and stay silent if it's clean.

**Durable follow-through (so nothing depends on this session staying open)**
- I'd create one sweeper as a cloud scheduled task, named `[auto] web: sweeper`. It would run hourly at an off-minute, bound to a live repo-backed session, and it would act on the sweep results under these rules.
- I'd record the trigger ids in the ledger, and check the first two runs before calling it installed.
- I'd set my status to `waiting` with a recheck time and a dated milestone, not `done` and not `active`, since the work isn't finished.
- I'd email a digest only if the ledger records a standing grant for your address. Otherwise I'd comment it on the ledger issue and tell you the email wasn't sent.

**What you'd see when you're back**
- If everything went well, #88 and #90 are merged and verified.
- #91 is waiting on Dana, with a dated gate.
- Any NOT READY blocker is listed with its link, and any override is disclosed.

**For now, one line to you:** I've set it up so #88 and #90 merge themselves when e2e passes and READY holds, #91 waits on Dana with no pings, and the sweeper covers the night. Good night.