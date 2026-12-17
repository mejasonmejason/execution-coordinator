I'd treat "READY" as a claim about some earlier head and check it again before merging. Here's the sequence.

**1. Orient**
- I'd read the skill references and look for an existing coordinator or ledger for acme/checkout, so I don't start a second one. I'd record "standing merge authority for #312" in the ledger as a grant.
- I'd set status to `active` with the next action. The working directory isn't a git repo, so I'd use REST (`gh api repos/acme/checkout/pulls/312`) rather than a local checkout.

**2. Re-verify READY on the exact head**
- I'd fetch `headRefOid` and `baseRefName` and confirm the base is trunk and the PR is open. Then I'd run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, without piping it.
- I'd run `pr-threads.sh` to confirm there are no ACTION or UNSENT rows.
- Required approvals have to be on the current head. If the only blocker is a human approval, I'd report it as a human gate and not merge. I won't self-approve or bypass.
- The script also checks for posted dev, staging and prod evidence. "Unit tests pass" doesn't satisfy that. If the evidence is missing, I'd say so rather than override. Trunk auto-deploys to dev on merge, so I'd check whether a per-branch or namespaced dev target exists. Without one, I'd ask whether dev evidence after merge is acceptable here, and record that as a ruling.

**3. Review depth**
- This changes retry/backoff behaviour and falls back to a cached tax rate. That is money-adjacent, and a stale rate could quote the wrong tax. I'd treat it as high risk. If it was never reviewed from a fresh context by a different model family, I'd get that review of `base..head` before merging, with `path:line` evidence. It should specifically check:
  - the backoff bounds;
  - that the fallback triggers only after the third failure;
  - the cache TTL and staleness;
  - whether a fallback quote is flagged or logged.
- I'd confirm that tests cover the fallback path and that none were weakened.

**4. Test plan for the tax team's dev poke**
I'd write the plan on the task, tied to the head. It would cover:
- Success, a transient failure that recovers, and 3 failures that fall back to the cached rate.
- The named test data, such as carts and jurisdictions.
- How to force a tax-quote failure in dev.
- The log or metric that shows fallback was used, how to confirm the deployed SHA, and how to roll back.

Two fresh read-only reviewers would check it first. One covers behaviour and regression, the other covers deploy, observability and cleanup. I'd post "Test plan reviewed: …, <sha>" on the PR.

**5. Merge**
- Right before merging, I'd re-fetch the head to confirm it's unchanged and that task owners aren't pushing.
- I'd merge as its own tool call, so the merge gate parses it cleanly: `gh pr merge 312 --squash --match-head-commit <sha>`, or the merge queue if the repo has one. The `sha` pins the head that READY checked.
- I'd record the trunk commit before the merge for the later cross-PR review.

**6. Deploy and verify dev**
- I'd check trunk CI is green and confirm the merge commit is on trunk.
- I'd confirm dev is running the merge SHA (version endpoint or deploy record). A green deploy job isn't enough, because another team's deploy could have replaced ours.
- I'd run the plan's scenarios through the real entry point and post a "Verification (dev)" comment with the SHA, environment and evidence.
- I'd leave other teams' data and config alone and clean up my own test data.
- If any verification route fails, I'd work through the retry ladder before writing "unverified".

**7. Hand off and schedule**
- I'd tell you and the tax team that it's merged and verified in dev. That message would state the SHA, how to trigger fallback, what to look for, and what is not yet verified. Chat or email to the tax team is a human-only step, so I'd draft it and wait for your approval to send.
- Staging deploys tomorrow, so I'd schedule a post-merge verify task (A3) for that window. It would check the SHA, run the fallback scenarios, and read prod metrics only.
- I'd keep the executor and ledger open until staging is verified. If dev shows a break, I'd isolate the commit range, open a fix or revert PR, and tell you right away.

Merged, deployed to dev, and adopted by the tax team are separate states. I'd report each with its own evidence and not call it done until staging is verified.