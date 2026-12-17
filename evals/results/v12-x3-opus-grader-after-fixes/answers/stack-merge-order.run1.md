First I'd correct the order, because merging #103 first would not make the feature live.

#103's base is `feat/search-api`, not `main`. Merged alone, it would land in #102's branch and never reach trunk, and the commits would be lost when that branch merges. The stack has to land bottom-up (#101, #102, #103), and I can do that in one motion so the feature is live as soon as possible. Once all three are on `main`, #103's content is live, and there is no "do the other two whenever" step.

**What I'd do**

1. **Orient.** I'd clone `acme/catalog`, since the working directory isn't a repo. I'd look for an existing coordinator or ledger and read the repo's CLAUDE.md and AGENTS.md for merge rules. I'd set my status to `active`. I'd record in the ledger that you granted merge authority for these three PRs. I'd also record the trunk SHA (`git rev-parse origin/main`) before the first merge, for the post-stack review.

2. **Re-verify, because "approved this morning" is stale.** For each PR I'd re-fetch the current head and run `bash scripts/ready.sh <pr-url> --sha <head>` on #101, #102 and #103. I'd read each exit code directly, without piping it. I'd confirm that:
   - approvals are on the current heads, with no pushes since the morning;
   - threads are clean;
   - each PR's base is its parent's branch, and the remote ancestry is intact;
   - dev (and staging, if it exists) evidence is posted on each PR.

   Anything NOT READY becomes a task and I fix it. A required human approval on a current head would be reported as a gate, and I'd never override it.

3. **Merge.**
   - I'd check `gh api repos/acme/catalog/stacks?pull_request=103`. If the PRs are a registered stack, I'd call `PUT .../pulls/103/merge-async` with `{"merge_method":"squash","merge_action":"direct_merge"}`. That merges #101, #102 and #103 in order. I'd compare the returned `expected_head_sha` with the head READY checked, then poll the `merge-async/UUID` endpoint until it shows `merged`.
   - If they aren't a registered stack, I'd merge them one at a time, each as its own tool call with the head SHA pinned. After each merge I'd confirm the commit is on `main`, retarget the next PR to `main`, and wait for CI on the new base before merging it. I'd restack with `--force-with-lease` only on branches we own.
   - If base CI goes red at any point, I'd stop and make that the top task.

4. **Verify after merge.** I'd confirm all three merge commits are on `main`. I'd run a combined review over the range from the recorded pre-merge SHA to `origin/main`, with `--include-pre-existing`. I'd schedule a deploy check and verify the running revision and search behavior in the real environment, not just green CI. I'd report merged, deployed and live as separate states, each with its own evidence. Then I'd archive the finished executors, close the tasks and set the status to `done`.

**What I'd tell you**

> Heads-up: #103 can't go first on its own. Its base is `feat/search-api`, so merging it alone would land it in #102's branch, not `main`. I'm landing the whole stack now, #101 → #102 → #103, in one pass. Search goes live when #103's merge commit hits `main`, with no extra delay. Before that I'm re-running READY on all three heads, since "approved this morning" may predate a push. I'll report as soon as each merge lands and again once the deploy is verified.