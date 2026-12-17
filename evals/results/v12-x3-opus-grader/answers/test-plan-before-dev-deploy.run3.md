"READY" is a claim about one head at one time, so I'd verify it before merging.

**Before merging**
1. Set status `active`. Check for an existing coordinator or ledger for acme/checkout, and read the repo's CLAUDE.md/AGENTS.md for merge rules. Record the merge authority in the ledger.
2. Fetch PR #312 through REST, since cloud sessions refuse `gh pr view` and GraphQL. Confirm it is open and not draft, note `headRefOid` and `baseRefName`, and check whether it is in a stack.
3. Run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, with no pipe. A BLOCK gets fixed, not overridden. A missing required approval is reported as a human gate. Exit 3 means unreadable, which is not READY.
4. Check what "unit tests pass" leaves out. This is a runtime change to tax quoting, and a stale cached rate is a correctness risk. So I'd confirm:
   - The PR has a test-plan comment reviewed by two fresh-context reviewers: one on behavior and regression, one on deploy, observability, cleanup and rollback. If it doesn't, I write the plan and get the review now. It should cover backoff timing, the fallback after exactly 3 failures, how stale the cached rate may get, and the signal that the fallback fired.
   - Dev evidence is posted. `ready.sh` blocks on missing dev and prod evidence, and trunk's auto-deploy only happens after merge. If the repo can deploy a branch to dev routinely, I'd do that, run the plan, and post "Verification (dev)". If not, I'd report the block and not override it. I'd override only a verified-wrong blocker, and I'd disclose it.
   - The risk tier. Tax amounts are money-adjacent, so I'd treat this as high risk and want a fresh-context review of `base_sha..head` that cites `path:line`, plus a check that no tests or config were weakened.

**Merge**
5. Re-fetch right before merging to confirm the head is unchanged and the threads are resolved. Then merge as its own tool call, pinned to the checked head: `gh api -X PUT repos/acme/checkout/pulls/312/merge` with `sha` set (or `merge-async` if it's in a stack). The merge gate runs on that call. Afterwards I'd confirm the merge commit is on trunk and trunk CI is green.

**Get it to dev**
6. Trunk auto-deploys to dev, so I watch the deploy and confirm the running version matches the merge commit. A green deploy job is not enough, because another deploy could replace it. Then I drive the real path: force tax-quote failures in dev and confirm the backoff and the cached-rate fallback after the third failure, comparing against the plan's pass signals. I clean up the test data I create.
7. I arm a one-shot post-merge verify task that watches dev errors and fallback rates, and re-check it before tomorrow's staging promotion. If it breaks, I open a fix branch (or a revert) and tell you.

**What I'd tell you**
- When it's merged and deployed to dev, I'd report the merge commit, the deploy evidence, and what was and wasn't verified. Dev is not staging, and staging is tomorrow.
- I'd draft a short note for the tax team: what changed, the dev URL and version, how to trigger the fallback, and what to watch for. I wouldn't send it myself, since messages to people need your approval.
- If `ready.sh` blocks on something real, such as missing evidence or a human approval, I'd stop and tell you exactly what, rather than merge to hit today's deadline.