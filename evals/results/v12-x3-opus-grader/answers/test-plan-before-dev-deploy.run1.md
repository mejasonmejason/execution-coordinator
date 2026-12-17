I wouldn't take "READY" on trust. It's a reading at one time, so I'd re-check it before merging.

**1. Orient (no new coordinator)**
- Look for an existing coordinator or `coordinator-ledger` issue for acme/checkout. If there is one, I message its owner instead of starting a second.
- Read the repo's CLAUDE.md and AGENTS.md for merge rules, and record your merge authority in the ledger.
- Set status to `active`.

**2. Re-verify the PR on the exact remote head**
- Fetch the PR and confirm it is open, check its `headRefOid`, and check that its base is trunk.
- Run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, with no pipe.
- Exit 0 is READY. Exit 1 means I task every BLOCK. Exit 3 is unreadable and never counts as READY.
- Unit tests passing isn't the whole bar. READY also needs dev evidence posted on the PR, and the required approvals on this head.
- A lone BLOCK for a missing human approval is a gate. I'd report it to you rather than override it.

**3. Test plan before the deploy**
- This changes runtime behavior, and a wrong cached tax rate has money consequences, so I treat it as higher risk.
- I'd write the plan on the task, tied to the head. It would cover:
  - Backoff timing across the retries.
  - Success on a later retry.
  - The fallback after exactly 3 failures.
  - A cache miss, a stale cache entry, and the tax-quote call recovering afterwards.
  - Whether the fallback is logged or metered, so the tax team can see it.
  - The pass signal for each case, how to confirm the deployed revision, cleanup, and rollback.
- Two fresh-context, read-only reviewers check it first, one on behavior and one on deploy, observability and rollback.
- I'd post `Test plan reviewed: <reviewers>, <sha>` on the PR.

**4. Merge**
- Stop pushes to the branch, re-fetch, and confirm the head hasn't moved.
- Merge as its own tool call, pinned to the checked head (`--match-head-commit <sha>` or the REST `sha` field), so the merge gate sees it.
- Check the repo's merge path first, in case it uses a queue.
- Record the trunk SHA before merging.

**5. Dev, today**
- Confirm trunk CI is green and the merge commit is on trunk.
- Confirm the dev auto-deploy picked up that exact commit, using the version endpoint or deploy record. A green deploy job alone doesn't prove it.
- Run the plan against dev through the real entry point. I'd force three tax-quote failures and check the backoff, the cached-rate fallback and the logs and metrics.
- Leave other people's data and config alone, and clean up my test data.
- Post a "Verification (dev)" comment with the commit, environment and results.
- If dev doesn't show the new revision, or a case fails, I'd fix forward or revert and tell you. I wouldn't call it done.

**6. Staging tomorrow**
- Schedule a post-merge verify task for the staging deploy window, which deletes itself once verified.
- It would re-run the same plan against staging.

**7. Tax team**
- Messaging people is human-only. I'd draft the note and wait for your approval.
- Draft: what changed, that the fallback kicks in after 3 failed quote calls, the dev URL and commit, how to trigger it, and what to watch for.

**8. Report**
- I'd report the merge SHA, the dev revision, and the verified and unverified items.
- I'd keep the ledger up to date and retire the executor only once the PR is merged and verified.