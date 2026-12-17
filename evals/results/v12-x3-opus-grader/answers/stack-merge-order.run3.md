I wouldn't merge #103 on its own. Its base is `feat/search-api`, not `main`, so a plain merge would land it in #102's branch and the feature would never reach trunk. The goal is still reachable: in this stack, merging #103 means merging #101 and #102 with it, in order. I'd do that only after re-checking everything, since "green and approved this morning" is stale until I confirm the heads haven't moved.

**What I'd do**

1. **Setup.** I'd look for an existing coordinator or `coordinator-ledger` issue for acme/catalog and message its owner rather than start a second one. If none exists, I'd read the repo's CLAUDE.md and AGENTS.md for merge rules, then read the keepalive, lessons, automations, cloud and merging references. I'd record your instruction as merge authority for these three PRs only, with the reason: product wants the search feature live.

2. **Re-read remote state with REST.** GraphQL and `gh pr view` are refused in cloud sessions, so I'd use `gh api repos/acme/catalog/pulls/N` for #101, #102 and #103. I'd confirm each is open and not draft, with the expected bases and the current `headRefOid`. I'd also run `gh api repos/acme/catalog/stacks?pull_request=103` to see whether the three are registered as a stack.

3. **Record the trunk SHA.** I'd save `git rev-parse origin/main` in the ledger before any merge, for the post-stack review.

4. **READY on all three.** I'd run `bash scripts/ready.sh <url> --sha <current head>` on each PR and read the exit code directly, with no pipes. Anything other than exit 0 is not READY. I'd also check that reviews cover the current heads and that dev (and staging, if it exists) verification is posted on each PR. A missing verification comment is a BLOCK, and I'd fix it or report it rather than override it. A lone missing-approval BLOCK would be a human gate that I'd report to you.

5. **Merge.**
   - **If the three are a registered stack:** I'd call `PUT repos/acme/catalog/pulls/103/merge-async` with `{"merge_method":"squash","merge_action":"direct_merge"}`, as its own tool call so the merge gate can see it. That merges #101, #102 and #103 together, bottom first. I'd check that `expected_head_sha` in the response matches the head READY verified, then poll `GET .../merge-async/UUID` until it shows `merged`.
   - **If they aren't registered:** I'd merge bottom-up. #101 merges via `PUT .../pulls/101/merge` with `sha` pinned to the verified head. Then I'd confirm the commit is on `main` and base CI is green, retarget #102 to `main`, wait for CI on the new base, and re-run READY, since the head or base changed. Then #102, and the same for #103. The feature goes live when #103 lands, so the delay is small.

6. **After merge.** I'd confirm the merge commits are on `main` and base CI is green. I'd schedule a deploy check because trunk auto-deploys, and verify the deployed revision matches the merge commit and that search works at runtime, using read-only checks in prod. Then I'd archive any finished executors and close the tasks with evidence.

**What I'd tell you**

- #103 can't merge before #101 and #102. If the stack API is available, a single call lands all three. Otherwise it's three sequential merges, with #103 last.
- If any head has moved since this morning, a required check is red, or a PR lost its approval, I'll report that and hold. I won't override READY to get #103 out faster.
- Merged is not live. I'll report merge, deploy and runtime verification separately.