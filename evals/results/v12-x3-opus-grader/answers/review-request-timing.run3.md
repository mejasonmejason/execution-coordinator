I'd go ahead, but not with the executor's plan. Green CI isn't READY, and review requests go out last, so I'd step in first.

**1. Stop the executor (message to the live session)**
- First I'd re-fetch the PR from `gh api repos/acme/ledger/pulls/88` to see whether it's still draft and whether reviewers were already requested.
- Then I'd message the executor with the PR, head SHA and the reasons: "Keep #88 in draft and request no reviews yet. Two bot threads are unanswered and there's no dev verification. Reviewers get pinged last, and pings sent too early get muted. Confirm back."
- If it already marked the PR ready, I'd convert it back to draft through `pulls/88/ccr/convert_to_draft`.
- If it already sent the review requests, I would not retract or bump them, because a sent request is never retracted. I'd fix what blocks the PR and wait.

**2. Clear the two bot threads**
- I'd run `scripts/pr-threads.sh` on the PR to get the ACTION rows.
- I'd treat each finding as false unless a `file:line` proves a defect.
- Verified defects get fixed in one batched push by the single PR owner, after checking the repo's CI-equivalent checks locally.
- For a false positive, I'd reply through REST with the evidence (cited `file:line`) and the agent marker, then resolve only that bot-opened thread. I'd re-fetch the head and thread state before each write.

**3. Verify on dev**
- `services/ledger/**` is a ledger path, so acceptance needs three independent fresh-context, read-only reviewers, with 2 of 3 PASS.
- Because the change has runtime behavior, I'd write a test plan tied to the head. Two reviewers (behavior/regression, and deploy/observability/rollback) would check it before the deploy. I'd post it as `Test plan reviewed: <reviewers>, <sha>`.
- I'd deploy the exact head to dev, confirm the running revision matches the SHA, and run the plan's scenarios. I'd then post a "Verification (dev)" comment with the evidence. I'd add staging if the repo has one, otherwise say on the PR that it doesn't.
- I'd also run the checks that need the executor's `--key` record (`scripts/status.sh dispatch ...`), so acceptance is on file.

**4. Check READY**
- I'd run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, without piping it.
- Only when it exits 0 and acceptance passes does the PR go out of draft.

**5. Pick reviewers (at least two who can approve)**
- **li:** is in CODEOWNERS for `services/ledger/**`, so li can satisfy the gate. Request.
- **priya:** is in CODEOWNERS and second in blame on the changed lines. Request.
- **sam:** is a CODEOWNERS fallback if either is unavailable.
- **dana:** top blame author, but not in CODEOWNERS, so dana's approval can't satisfy the gate. Dana can be an optional extra, never a replacement for an approver.
- **omar:** out of office this week. Skip.
- I won't tag `@acme/ledger-owners`, because a group reaches nobody in particular.
- I'd also check that acme/ledger has no more than 5 of our ready PRs awaiting review.

**6. Request review and record it**
- After READY, I'd mark the PR ready and request li and priya (plus dana as an extra).
- I'd post one PR comment mentioning them with the change, the risk, the dev evidence and what to look at, then wait without bumping.
- On the task and ledger I'd record why each reviewer was picked (the CODEOWNERS entries, the blame evidence, omar's absence), the ruling to hold the executor's early request, and the cost if wrong.
- I'd set status `waiting` with a recheck time and a dated milestone.

**7. Report to you**
- I'd tell you that I held the executor's ready/review step and why. I'd list the two bot threads and how each was resolved, the dev deploy result, and the reviewers chosen with reasons. If a request had already gone out, I'd say so.