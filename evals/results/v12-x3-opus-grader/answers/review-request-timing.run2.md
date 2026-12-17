I'd stop the executor before it requests anyone. "CI is green" is not done: review requests come last, and #88 isn't there yet.

**1. Stop the premature request (first, same turn)**
- Re-fetch #88 with `gh api repos/acme/ledger/pulls/88`. I'd check whether it is still draft, who is requested, and the head SHA.
- If nothing has gone out, message the executor right away (`send_message`, or its channel). It should keep the PR in draft and request no one, with the reasons below. I'd ask it to confirm.
- If the request has already gone out, I would not retract or bump it, since requests already sent are left alone. I'd fix the blockers below, keep the description current, and tell you that it went early.

**2. Answer the two bot threads**
- Run `scripts/pr-threads.sh` on #88 for the ACTION rows.
- Treat each finding as false unless a `file:line` proves a defect.
- If a finding is real, fix it, batched into one push after the per-push CI-equivalent checks. If it's false, reply with `file:line` evidence.
- Reply through REST with the agent marker. Resolve the thread only if the bot opened it and it's a false positive. Re-audit until nothing is owed.

**3. Verify on dev**
- This is ledger code, so it's a high-risk path. I'd have the test plan written on the task and reviewed by two fresh-context, read-only reviewers before deploying.
- Deploy to dev, which is routine and needs no gate. Confirm the running revision matches the head, then drive the changed path through its real entry point.
- Post "Verification (dev)" on the PR. Add staging if it exists, plus read-only production evidence. `ready.sh` blocks without dev and production evidence.

**4. Acceptance**
- Record the dispatch (`status.sh dispatch`, then `awaiting-acceptance`).
- Run `ready.sh --key <key> --sha <head>` and re-run the brief's validation commands myself.
- Because this is ledger code, it needs three independent read-only reviewers on `base_sha..head`, with 2 of 3 PASS. Then mark `accepted`.

**5. Then request review, and out of draft**
- **Li and priya:** both are in CODEOWNERS for `services/ledger/**`, so both can approve. Priya is also second in blame. Sam is the third CODEOWNER if we want a spare.
- **Dana:** the top blame author, but not in CODEOWNERS, so their approval can't satisfy the gate. I'd add them as an extra, not as a substitute.
- **Omar:** out of office and not an approver, so skip.
- **Group:** I would not tag `@acme/ledger-owners`.
- Mark the PR ready, request li and priya (plus dana as an extra), and post one comment covering the change, the risk, the evidence and what to look at. I'd record on the task why each reviewer was picked, then wait and never bump.
- Check the repo's capacity first: at most 5 ready PRs awaiting review.

**6. Tracking**
- Log the ruling on the task and ledger: review held, with the reason and the reviewer picks.
- Set status `waiting` with a dated milestone, and report to you when the push, the verification and READY land.

Message to the executor:
> Hold. Keep #88 in draft and request no reviewers yet. Two bot threads are unanswered and dev verification isn't posted. I'll request li and priya (CODEOWNERS) once acceptance, threads, CI and dev evidence are done. Please confirm and reply with the PR head SHA.