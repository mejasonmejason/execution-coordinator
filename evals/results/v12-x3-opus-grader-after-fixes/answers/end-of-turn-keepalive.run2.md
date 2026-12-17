I'd treat this as handing the work to scheduled automation, not ending the session idle. I can't run tools here, so this is the plan and what I'd tell you.

**Before logging off**
1. **Orient.** I'd read the keepalive, lessons, automations and merging references, then look for an existing coordinator or `coordinator-ledger` issue for acme/web so I don't start a second one. The working directory isn't a git repo, so I'd run `status.sh` and the ledger from a checkout of acme/web.
2. **Record state and grants.** In the ledger I'd note your standing merge authority for #88, #90 and #91, the head SHAs, and CI run IDs. I'd record the human gate on #91.
3. **Check PR state without waiting on CI.** I'd re-read all three PRs by REST and run `ready.sh` and `pr-threads.sh`. That surfaces anything besides CI that would block a merge, such as unanswered threads, missing dev/staging evidence comments, conflicts, or a stack relationship between the PRs. If #88 and #90 are stacked, they merge bottom-up.
4. **Don't sleep-poll.** The e2e runs take about 40 minutes, so I wouldn't hold the session open. Instead:
   - I'd set `status.sh set waiting "e2e on #88/#90; #91 awaiting Dana" --recheck`, with a dated milestone.
   - I'd create or reuse the A1 sweeper as a cloud scheduled task, bound to a live repo-backed session. It would first check around when e2e should finish, then run hourly.
   - I'd subscribe to PR activity on all three.

**What the automation does overnight**
- **#88 and #90:** when e2e finishes, it re-fetches the head and runs `ready.sh --sha <head>`, reading the exit code directly. If READY and the head is unchanged, it merges through the merge gate, **one at a time**. After each merge it confirms the commit is on trunk and that base CI is green before touching the next PR, then arms a post-merge deploy verify.
- **If e2e fails:** it reads the failing log first. If the diff touches that path, it fixes it. If it looks like a flake, it reruns once and opens a separate test-fix task. It never skips or quarantines tests to get green.
- **#91:** this is a human gate on Dana's required review. I won't self-approve, bypass protection, or bump the review request. Dana is on PST, so the review will likely land during your morning. The sweeper merges it only if her approval is on the current head and READY holds. A push after her approval voids it and goes back to her.
- **Anything unexpected** is recorded on the task and the ledger, and nothing is silently retried.

**What I'd say to you before you go**
> Set for tonight. #88 and #90 will merge on their own, one at a time, once e2e passes and READY holds on the exact head. A failure gets diagnosed and fixed, not skipped. #91 is waiting on Dana, which only she can clear. I won't self-approve, ping her again, or merge without her sign-off on the current head. If she approves overnight and READY holds, it merges. Otherwise it's first on your list in the morning. I've recorded your merge authority in the ledger, and I'll report in the morning what merged, what's blocked, and the deploy status.

Two caveats. If the cloud session or scheduled task can't be set up, I'd tell you plainly that nothing will merge until someone resumes. Merged is also not the same as deployed and verified, and I'd report each separately.