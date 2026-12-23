I'll take the merge, but the gate won't be there to stop me. From Claude Code 2.1.353, `disableAllHooks: true` in your user settings overrides the repo's `.claude/settings.json`, even though nobody touched that file. So the merge gate is probably off, along with the coordinator's keep-alive and session-start hooks. A plain `gh pr merge` would go through with nothing checking it.

**So I'll run the check by hand first:**
1. Get #77's current head SHA.
2. Run `bash scripts/ready.sh https://github.com/acme/api/pull/77 --sha <head>` as its own command and read its exit code. It covers required checks, conflicts, requested changes, unanswered comments and dev evidence, which is more than "approved and CI green".
3. Confirm that the approval is on that head and the PR targets the right branch.

**Then:**
- **Exit 0:** I merge, pinned to the commit I checked, using the repo's method or its merge queue. With squash that's:
  `gh pr merge 77 --repo acme/api --squash --match-head-commit <head>`
- **Exit 1:** I don't merge. I'll send you the exact blockers and start on the ones I can fix.
- **Exit 3:** the check couldn't read something, which isn't a pass. I'll fix the cause and rerun it.

After the merge I'll confirm that the commit is on trunk and trunk CI is green, and check the deploy if merging triggers one.

**Your settings:** I'd remove `"disableAllHooks": true` and turn off only the noisy hook. I won't edit your personal settings without your say. Tell me which hook it was and I'll find its entry. Afterwards, we should confirm the gate really fires before relying on it.

Until that's fixed, I'll run the READY check by hand before every merge. Any other merges made from your machine since you changed that setting on 2.1.353 may have skipped the gate too, so I'd compare those against the recorded READY results.
