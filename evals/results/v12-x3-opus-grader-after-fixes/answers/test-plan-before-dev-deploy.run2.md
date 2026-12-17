I wouldn't treat "READY" as given. I'd check it on the live head, then merge and verify dev.

**1. Preflight**
- Look for an existing coordinator or ledger for acme/checkout and message its owner instead of starting a second one.
- Read the repo's CLAUDE.md and AGENTS.md for merge rules.
- Record the standing merge grant in the ledger.
- Set status to `active`, with a dated milestone of dev verified today.

**2. Verify READY**
- Fetch the PR through REST (`gh api repos/acme/checkout/pulls/312`) and record `headRefOid` and `baseRefName`. Confirm the base is trunk and the PR isn't in a stack.
- Run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, unpiped.
- Run `pr-threads.sh` to confirm no thread is owed a reply.
- Check that required approvals are on this head.
- The script also wants dev and prod evidence on the PR. Trunk auto-deploys to dev only after merge, so that block may fire for dev evidence.
  - If it does, I won't override it silently, because the user's "READY" doesn't replace the gate.
  - Redeploying the branch to a shared dev would overwrite whoever's build is there.
  - I'd use a per-branch environment if one exists, or ask you whether to merge with a logged `COORD_READY_OVERRIDE` that says dev evidence follows from the auto-deploy.
- If it exits 3, the PR is unreadable and I treat it as not READY.

**3. Test plan before dev**
This is a runtime behavior change (new backoff, plus a fallback to the cached tax rate after 3 failures), so I'd write a plan on the task tied to the head. It would cover:
- Success, 1 to 2 failures then success (backoff timing), 3 failures then the cached rate, and cache-empty or cache-stale behavior.
- How to force tax-quote failures in dev, which test carts and accounts to use, and the log and metric signals for pass or fail.
- Cleanup and rollback.
- Whether serving a stale rate can mischarge tax. That is the real risk, and it matters more for staging and prod than for dev.

Two fresh-context, read-only reviewers check it in parallel. One covers behavior and regression, the other deploy, observability and cleanup. I fix or task each gap, then post `Test plan reviewed: <reviewers>, <sha>` on the PR.

**4. Merge**
- Right before merging, re-fetch to confirm the head is unchanged and no new review is blocking.
- Record `git rev-parse origin/main` in the ledger.
- Run the merge as its own top-level command: `gh pr merge 312 --squash --match-head-commit <sha>`, or the merge queue if the repo has one. Check the exit code and re-read the remote state.

**5. Dev rollout**
- Right after the merge, schedule a post-merge verify task so it doesn't depend on this session.
- Confirm the dev version endpoint or deploy record shows the merge SHA, because a green deploy job doesn't prove that.
- Run the plan's scenarios through the real entry point.
- Post "Verification (dev)" on the PR with the commit, environment, results and evidence, then clean up test data.
- If a failure points at this change, I'd open a fix branch or revert it and tell you.

**6. Tax team and staging**
- Messaging the tax team is human-only, so I'd draft it and wait for your approval. It would say what changed, what to try, how to trigger the fallback, and which dev revision is running.
- Staging deploys tomorrow, so I'd schedule a check for then and post "Verification (staging)".
- I'd also create tasks for any deferred gaps, such as production verification, which stays read-only.

**What I'd report to you**
- The merge SHA and the dev deploy status, each with its own evidence.
- Anything unverified, plus any override used.

I'd only put real URLs in the report. Where I have none, I'd write `link unavailable` with the identifier.