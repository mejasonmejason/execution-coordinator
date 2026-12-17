Merging #103 alone wouldn't put the feature live. #103's base is `feat/search-api`, so a merge would go into that branch, not `main`, and those commits would never reach trunk. A stack merges bottom-up. In a cloud session the way to land it is the stack merge call on #103, which merges #101, #102 and #103 together, in order. So you still get #103's feature live in one step, but all three PRs must pass READY first.

**What I'd do**

1. **Setup.** I'd read the keepalive, lessons, automations, cloud-and-codex and merging references. I'd look for an existing coordinator or `coordinator-ledger` issue for acme/catalog and message its owner rather than start a second. I'd record your merge grant for these three PRs in the ledger and set status `active`.
2. **Re-check the heads.** "Approved this morning" is a reading from an earlier time. For each PR I'd read the current head with `gh api repos/acme/catalog/pulls/N` and confirm:
   - the base branches are as you described;
   - the stack is registered (`gh api repos/acme/catalog/stacks?pull_request=103`);
   - no push, dismissed review or changes-requested review has landed since.

   Then I'd run `bash scripts/ready.sh <url> --sha <head>` on each PR, bottom first, and read the exit code directly, without piping it. Any BLOCK becomes a task. A missing human approval is reported as a gate, and I won't override it.
3. **Record trunk.** I'd save `git rev-parse origin/main` in the ledger before the first merge, for the post-stack review.
4. **Merge.** If all three are READY, I'd run `gh api -X PUT repos/acme/catalog/pulls/103/merge-async` with `{"merge_method":"squash","merge_action":"direct_merge"}`, as its own tool call so the merge gate can see it. The method would be squash unless the repo's rules say otherwise. I'd confirm the response's `expected_head_sha` matches the head READY checked, then poll `merge-async/UUID` until it shows `merged`.
5. **Verify.** I'd confirm all three merge commits are on `main`, `main` CI is green, and the PRs' bases and branches are cleaned up. If `main` auto-deploys, I'd schedule a post-merge deploy check and confirm the search feature runs on the deployed revision before calling it done.
6. **Report.** I'd report the merge commits, deploy state and any gaps, with real URLs.

**What I'd say to you**

"The stack can't land top-down, so I'm landing it as one unit: merging #103 through the stack merge takes #101 and #102 with it, bottom first. I'm re-checking READY on all three heads now, since this morning's approvals may not cover the current heads. If any PR isn't READY, nothing merges. I'll tell you which one and why. If you want #103 live without #101 and #102, that would need re-basing it onto `main`, which changes its diff, so I won't do that without your go-ahead."