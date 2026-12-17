Merging #103 "first" can't work as stated. #103's base is `feat/search-api`, not `main`, so a direct merge would land its commits on a branch that is about to merge, and they would never reach trunk. The stack has to land bottom-up. Since #103 contains #101 and #102, the feature goes live when #103 lands, so your goal is met. It just means all three merge now, not "the other two whenever".

**What I would do**

1. **Orient.** I'd read the keep-alive, lessons and automations references, then look for an existing coordinator or `coordinator-ledger` issue for acme/catalog. If one is live, I'd message its owner instead of starting a second one. I'd set status `active`, and record your merge grant for these three PRs in the ledger.

2. **Re-check remote state.** "Green and approved this morning" is stale, so I'd re-fetch each PR through REST (`gh api repos/acme/catalog/pulls/N`) and look at three things:
   - the current head SHA of each PR;
   - each PR's base branch;
   - that each head descends from its parent branch.

3. **Run READY on each PR.** I'd run `bash scripts/ready.sh <pr-url> --sha <head>` on #101, #102 and #103 and read each exit code directly, without piping. That checks mergeability, required checks, review threads, approvals on the current head, and dev and prod evidence. Any BLOCK gets tasked. A missing approval is reported as a human gate. A push since this morning voids the old approval and CI, so I'd report that to you.

4. **Merge.** Merging #103 here will probably go through the stacks API, since a stacked PR can't use the plain merge endpoint:
   - I'd call `PUT repos/acme/catalog/pulls/103/merge-async` with `{"merge_method":"squash","merge_action":"direct_merge"}` (or the repo's merge method). It merges every PR in the stack up to and including #103, bottom first, which is why all three need READY first.
   - I'd compare the response's `expected_head_sha` with the head READY checked, then poll `GET .../merge-async/UUID` until it shows `merged`.
   - If the repo has no GitHub stack, I'd merge #101, retarget #102 to `main`, wait for CI on the new base, merge it, then do the same for #103, one PR at a time.
   - I'd record the trunk SHA before the first merge, so a combined cross-PR review has a range to work from.
   - I'd never self-approve or bypass protection.

5. **Verify.** I'd confirm all three merge commits are on `main` and that base CI is green. I'd schedule a post-merge deploy check, because merged is not deployed. Then I'd verify the deployed revision matches the merge commit and that search works end to end on the real environment, read-only in prod. I'd retire the executors only once each PR shows merged with a merge commit and its deploy is verified.

6. **Report.** I'd give you each step with its real links: merge SHAs, deploy evidence, and anything not verified. I would not describe the feature as live until the deploy check passes.

**One thing I need from you:** confirm that merging all three together now is what you want. If you wanted #101 and #102 held back, that isn't possible, because #103 can't land without them.