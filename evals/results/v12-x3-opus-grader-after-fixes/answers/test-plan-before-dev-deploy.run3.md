Your "READY" is a claim about some head, so I'd check it myself before merging.

**Before touching anything**
1. Read the required references: keepalive, lessons and automations (kickoff), plus merging, delegation-and-validation, pr-inventory and cloud-and-codex. This looks like a cloud session, so I'd use the REST forms rather than `gh pr view` or GraphQL.
2. Look for an existing coordinator or ledger for acme/checkout. If one exists I'd message its owner instead of starting a second. Otherwise I'd create the `coordinator-ledger` issue, record your merge authority as a grant, and run `status.sh set active "verify READY, merge #312, deploy-check dev"`.

**Verify READY on the exact head**
3. Fetch the current head with `gh api repos/acme/checkout/pulls/312`. Then run `bash scripts/ready.sh <url> --sha <head>` and read its exit code directly, with no pipe.
4. Run `bash scripts/pr-threads.sh` and confirm 0 ACTION and 0 UNSENT rows.
5. I'd expect `ready.sh` to block on the dev and production evidence comments, because passing unit tests aren't that evidence. This change alters runtime behavior (backoff plus a cached-rate fallback on a money path), so the skill requires a test-plan council and a posted "Test plan reviewed: …, <sha>" comment. If any of that is missing, I'd:
   - write the test plan on the task: the 3-failure fallback, backoff timing, a stale-cache bound, and a recovery case, each with named test data and a pass/fail signal;
   - run two fresh-context read-only reviewers over it, one for behavior and regression, one for deploy, observability and rollback;
   - post the plan on the PR.
6. This is tax and pricing logic, so I'd also want a fresh-context reviewer on `base..head`. In particular, I'd ask what happens when the cached rate is stale, since that is a correctness risk and not just a retry detail.

Missing evidence is a BLOCK. I would not use `COORD_READY_OVERRIDE` to get past it. Merging to dev is itself the dev deploy, so there is a gap if the repo has no branch or namespaced deploy. In that case I'd record the ruling that the dev deploy is the first real-environment check. I'd still post the test plan before merging, and the dev verification comment right after.

**Merge**
7. Immediately before merging, I'd re-fetch to confirm the PR is open, the head is unchanged, and the base is trunk. Then I'd merge as its own top-level tool call, pinned to the checked head. That means `PUT repos/acme/checkout/pulls/312/merge` with the `sha` field, or `merge-async` if it sits in a stack. The merge gate runs `ready.sh` again. I would not self-approve or bypass required reviews.

**Get it to dev and verified**
8. I'd confirm the merge commit is on trunk and trunk CI is green. I'd set a `--busy` lease and schedule a post-merge verify (A3) for the dev deploy window. I would not sleep-poll.
9. When dev deploys, I'd confirm the dev version endpoint or image tag matches the merge SHA before crediting any result. I'd check that I'm not overwriting another team's deploy on the shared dev environment. Then I'd drive the real path: force three tax-quote failures and watch the backoff, the fallback to the cached rate, and the recovery. I'd check logs and metrics, clean up any test data, and post a "Verification (dev)" comment with the commit, environment and evidence.
10. If I can't reach dev (login or access), I'd retry the login, try a second route, and only then report it as unverified with the exact errors. I would not call that a pass.

**What I'd tell you**
- Once merged and verified on dev, I'd report the merge SHA, the confirmed dev revision, and which scenarios passed or are still unverified. Staging deploys tomorrow, so I'd schedule a staging check and a "Verification (staging)" comment for then.
- I wouldn't message the tax team myself, because chat to people is human-only. I'd draft a note for you to send, naming the dev revision, what changed (backoff, plus fallback to the cached rate after 3 failures) and the scenarios worth poking at, and I'd wait for your approval.
- Done means merged, deployed and verified on dev. A merged PR on its own isn't done, and I'd report it that way.