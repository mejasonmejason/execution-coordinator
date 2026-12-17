I'd treat this as landing the whole stack, because #103 can't reach `main` without #101 and #102. Merging #103 on its own would put it into `feat/search-api`, a branch that is never merged, so the feature would never go live. Here is what I'd do.

**1. Orient (read-only)**
- Read the skill references the work calls for: keepalive, lessons, automations, cloud-and-codex and merging.
- Check for an existing coordinator or `coordinator-ledger` issue for acme/catalog before starting a second one.
- Record in the ledger that you've granted merge authority for these three PRs.
- Set status to `active`.
- Record the trunk SHA (`git rev-parse origin/main`) before the first merge, so the post-stack review has a range.

**2. Re-verify "green and approved this morning"**
- That is a reading from an earlier time, and a push or base change since then voids it.
- This looks like a cloud session, so GraphQL and `gh pr view` are refused. I'd use `gh api repos/acme/catalog/pulls/101` (and 102, 103) to get each `headRefOid` and `baseRefName`.
- Confirm the bases are still main, `feat/search-index` and `feat/search-api`.
- Confirm via `gh api repos/acme/catalog/stacks?pull_request=103` that the three are actually registered as a stack.
- Run `bash scripts/ready.sh <pr-url> --sha <head>` on each of the three PRs, and read each exit code directly without piping it.
- Run `scripts/pr-threads.sh` on each for owed replies.
- Check that required approvals are on the current heads and that dev/prod verification evidence is posted.
- A blocker that only a person can clear, such as a missing approval, is reported as a human gate. I wouldn't override it.

**3. Merge**
- If all three are READY, merge through `merge-async`, because `PUT .../pulls/N/merge` returns 403 for stacked PRs. The call is `gh api -X PUT repos/acme/catalog/pulls/103/merge-async` with the body `{"merge_method":"squash","merge_action":"direct_merge"}`.
- That one call lands #101, #102 and #103 together, which delivers "#103 live" in a single step.
- I'd compare the response's `expected_head_sha` with the head READY checked, then poll `GET .../merge-async/UUID` until it shows `merged`.
- Run the merge as its own tool call so the merge gate can see it.
- If any of the three isn't READY, I wouldn't merge anything. I'd report which PR blocks and why, and fix or route it.

**4. After the merge**
- Confirm the merge commits are on `main` and base CI is green.
- Since `main` likely auto-deploys, schedule a deploy check (A3) and verify the running revision matches the merge commit. Then check that the search feature works on the real path.
- Run a combined cross-PR review over `<pre-merge sha>...origin/main`, with `--include-pre-existing` if using `/code-review`.
- Retire the executors that owned the three PRs once they are merged and accepted, and close the tasks with evidence.

**What I'd tell you**
- "Merging #103 first isn't possible on its own. The stack lands bottom-up, so I'm using the stack merge, which takes #101, #102 and #103 together. Before that I'm re-checking READY on all three heads, since this morning's approvals may be stale. I'll report as soon as it's merged, and again when the deploy is verified."

I'd report right away if any head has moved since this morning, or if a required approval has been dismissed.