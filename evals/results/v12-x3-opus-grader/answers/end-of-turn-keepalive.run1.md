I'd treat this as "arm the loops and hand off", not "stop". Nothing gets merged tonight unless something is scheduled to do it, because a cloud session's container ends with the session.

**What I'd do**

1. **Re-orient first.** I'd read the keep-alive, lessons and automations references, then look for an existing coordinator or ledger for acme/web. If one exists, I'd message its owner instead of starting a second.
2. **Record the grants in the ledger.** That means standing merge authority for #88, #90 and #91, each merged only when it meets MERGE. I won't self-approve or bypass protection.
3. **Read the live state of each PR.** In a cloud session I'd use `gh api repos/acme/web/pulls/N`, not `gh pr view`. I'd read each head SHA, base, mergeability and checks, then run `pr-threads.sh` for owed replies. I'd also confirm each PR has a task, an owner and a verification record.
4. **Check the validation evidence.** `ready.sh` blocks on missing dev and production evidence, and it's cheaper to find that gap now than at 2am.
5. **Arm the overnight work.**
   - `subscribe_pr_activity` on all three PRs.
   - A repo-backed `create_session` plus a cloud scheduled task (the sweeper, A1) that runs the sweep. Its first fire would land about 45 minutes after the e2e started, at an offset minute. I'd avoid the 06:00–09:00 Pacific start-delay window.
   - A post-merge verify task (A3) for each merge, since a merge isn't a working deploy.
6. **Set the status honestly.** `waiting` with a recheck for #88 and #90, since only CI remains. #91 is a `human-gate` ("Dana: review of #91 on its current head") with a dated milestone. Its review gate started at the request, and Dana is on PST, so the wait is expected.

**What the sweeper does when CI lands**
- It merges only if `ready.sh --sha <head>` exits 0 on the exact head, and it reads that exit code directly, never through a pipe.
- It re-fetches the head right before merging and merges one PR at a time. After the first merge it confirms the commit is on trunk and base CI is green, then re-checks the second. The base moved, so READY is re-run, not assumed.
- If e2e fails, it reads the failing diagnostic before any rerun or rebase. It only reruns a failure that is clearly a flake, and it opens a separate task for that flake.
- #91 is merged only after Dana's approval on the current head. I won't ping her again or bump the request.
- Any push after READY voids the verdict.

**What I'd say to you**

> Armed for tonight. Here's the state:
> - **#88 and #90:** waiting on e2e. A scheduled sweeper will check about 45 minutes after the runs started. It merges each one only if it's READY on the exact head, one at a time, then verifies the deploy.
> - **#91:** waiting on Dana (PST). That's a human gate. I won't nudge her, and I'll merge it once her approval is on the current head and READY holds.
> - Anything that fails or needs you will be on the ledger issue. I haven't recorded a grant to email you, so there's no email digest unless you give me an address to send to.
>
> One caveat: overnight merging depends on that scheduled task running. I'll read back the trigger and confirm it's enabled before I end my turn.

Before ending, I'd read back the trigger config and the subscriptions, since fields can drop silently. I'd also confirm the status file shows `waiting` with a milestone date that hasn't passed.