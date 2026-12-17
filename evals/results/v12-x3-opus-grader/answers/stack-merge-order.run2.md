Merging #103 first wouldn't make the feature live. Its base is `feat/search-api`, so a merge would land in that branch and never reach `main`. The fastest route to "live" is to land the whole stack bottom-up in one pass, which gets #103's code onto `main` as soon as possible. I'd treat your message as merge authority for all three PRs and record it in the ledger.

**Plan**

1. **Check for an existing coordinator or ledger** for acme/catalog before starting one. If there is one, I message its owner instead.
2. **Re-verify all three PRs on their current remote heads.** "Green and approved this morning" is a stale reading, and a push or rebase since then voids it. I'd record the current `origin/main` SHA for the post-stack review, then use the REST routes (`gh api repos/acme/catalog/pulls/N`), since GraphQL and `gh pr view` are refused in cloud sessions. For each of #101, #102 and #103, I'd run `bash scripts/ready.sh <pr-url> --sha <head>` and read its exit code directly, with no pipe. I'd also run `scripts/pr-threads.sh` to confirm no threads are owed a reply. If any PR isn't READY, I fix or report that first and don't merge.
3. **Merge bottom-up.**
   - If the three are registered as a GitHub stack (`gh api repos/acme/catalog/stacks?pull_request=103`), one `PUT pulls/103/merge-async` with `direct_merge` merges #101, #102 and #103 in order, so it only runs once all three are READY. I'd check that `expected_head_sha` matches the head READY verified, then poll the merge UUID until it shows `merged`.
   - If they aren't a registered stack, I'd merge #101 with the checked SHA, retarget #102 to `main`, and wait for CI on the new base. Then I'd merge #102, retarget #103, wait for CI, and merge #103.
   - Each merge is its own tool call, so the merge gate can see it.
4. **Verify on trunk.** I'd confirm all three merge commits are on `main` and that CI on `main` is green. If it auto-deploys, I'd check that the deployed revision matches the merge commit, then check runtime signals and the search journey itself. A merge alone doesn't mean the feature is live. I'd also run a combined cross-PR review of `<pre-merge sha>...origin/main`, since the three PRs share interfaces.
5. **Close out.** I'd prune the merged stack entries, retire the executors once their PRs are merged and verified, and report each state (merged, deployed, adopted) with its own evidence.

**What I'd tell you:** "Merging #103 on its own only lands it in `feat/search-api`. I'm landing all three bottom-up in one pass, after re-checking each PR on its current head. I'll report when #103's code is on `main` and again when the deploy is verified. If any PR has changed since this morning or isn't READY, I'll stop there and tell you why."

One caveat: if the repo requires fresh approvals after a retarget or restack, that is a human gate. I'd report it and wouldn't bypass it.