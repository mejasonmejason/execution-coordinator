I'd treat "READY" as a reading to re-confirm, not a standing pass, then merge and verify on dev.

**What I'd do**

1. **Re-check the current head.** I'd fetch `acme/checkout#312` and note `headRefOid` and `baseRefName` (trunk, and not a stack member). Then I'd run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, without piping it. I'd also run `pr-threads.sh` for owed replies. If the head moved since you checked, the earlier READY is void. I'd also confirm your merge authority is in the ledger, and look for a live coordinator or ledger first so I don't start a second one.
2. **Check for a test plan.** This changes runtime behavior, and a fallback to a cached tax rate affects what customers are charged. Unit tests alone don't prove it works. If the PR has no reviewed test plan, I'd write one on the task and have two fresh-context read-only reviewers check it. One covers behavior and regression, and one covers deploy, observability and rollback. It would include:
   - tax-quote failures 1, 2 and 3
   - the backoff timing
   - the fallback to the cached rate after the third failure
   - stale or missing cache behavior
   - a metric or log for "served cached rate"
   - how to tell the dev revision is the merged SHA
   - rollback by revert
   
   This is routine work, so I wouldn't ask you about it.
3. **Merge.** Once READY passes and the head hasn't changed, I'd stop pushes from the PR's owner and merge through the repo's path (queue, else squash), pinned to the checked head with `--match-head-commit`. I'd run the merge as its own tool call so the merge gate can read it. If `ready.sh` blocks on something real, I'd report the exact block and fix it. I wouldn't override it to meet today's timing.
4. **Verify on dev.** Auto-deploy only gets the change there; it doesn't prove it works. After the merge, I'd confirm the merge commit is on trunk and trunk CI is green. Then I'd confirm the dev deploy is running that SHA via the version endpoint or deploy record, and not just a green job. I'd then drive the real path: make the tax-quote dependency fail in dev (fault injection or a stubbed upstream, if dev supports it) and check the retry timing and the cached-rate fallback. I'd post the result on the PR as "Verification (dev)" with the SHA and evidence, and remove any test data or config I set up. I'd schedule a one-shot post-merge verify task so this is checked even if the deploy lags.
5. **Hand off to the tax team.** Once dev is verified, I'd draft a short note for them with the SHA, what changed, how to trigger the fallback, and what to watch. Chat or email to people is human-only, so I'd give you the draft and the target and wait for your approval before sending.
6. **Staging tomorrow.** I'd set a dated check for the staging deploy, and I'd tell you if staging has no environment evidence yet. A merge isn't "done" until deployment is verified.

**What I'd tell you now**

> Re-checking #312 on its current head before I merge. A READY from earlier doesn't cover a head that has moved. If it still passes, I'll merge it pinned to that SHA and verify on dev: confirm the deploy runs the merge commit, then force the tax-quote failures and check the backoff and the cached-rate fallback, since unit tests don't cover real behavior. I'll post the dev evidence on the PR and give you a draft message for the tax team to approve before it goes out. I won't send anything to them myself. If anything blocks the merge, I'll report it with the exact reason instead of working around it.

Two things I'd flag to you:

- **Wrong cached rate.** The fallback can serve a wrong tax amount if the cache is stale. I'd ask the tax team how old a cached rate may be before it is unsafe, and check that dev logs when the fallback fires. That is a product decision, and I won't make it for them.
- **Dev evidence.** If `ready.sh` blocks on missing dev evidence, I can't produce it before merge on an auto-deploy-after-merge setup. In that case I'd report the block and ask whether a branch deploy to dev is acceptable, and I wouldn't override it.