`ready.sh` is right. This PR is held by a human gate, and merge authority does not clear it.

**Reading the output**
- `BLOCK human approval: Claude Approvals` is a check that waits on a person. Its run (771) is `in_progress` with "Waiting on human review from any person (1/2)", so it needs one more approval.
- The `branch protection blocks the merge` line is almost certainly the same missing approval seen from the mergeability side. I'll confirm that below.
- I will not override with `COORD_READY_OVERRIDE`, approve it myself, or admin-bypass. I will not task the idle executor to "fix" it either, since there is nothing in the code to fix.

**What I'd do (read-only checks first)**
1. Re-fetch PR #91 through REST to confirm it is still open and the head is still `4f2a9c1d0`.
2. Check the PR's reviews and requested reviewers. If this is the only blocker, the PR should show 1 of 2 approvals.
3. Read `.claude/approvals.yml` and CODEOWNERS on the default branch to see who can approve the changed paths.
4. If fewer than two eligible approvers have been requested, that is our slip. I'd request two approvers named from CODEOWNERS or approvals.yml, with evidence for each pick. I'd also post one PR comment covering the change, the risk, the evidence and what to look at. If requests are already out, I do nothing more, because a review request that has been sent is never bumped or re-pinged.
5. Run `scripts/pr-threads.sh` and confirm 0 ACTION and 0 UNSENT rows. I'd also confirm that the dev and production evidence comments (and staging, if it exists) and the "Test plan reviewed" comment are on the PR for this head. If any of these is missing, I'd task the idle executor with that specific gap. That is real remaining work, unlike the approval.
6. Run `ready.sh` again, reading its exit code directly and not piping it. The only remaining BLOCK should be the approval.

**Status and ledger**
- Set `status.sh set human-gate "[since 12-17] <approver(s)>: second approval on acme/ledger#91 (Claude Approvals run 771); Meanwhile: evidence and threads audit"`, with a milestone dated within 5 working days.
- Record the gate and the head SHA in the ledger and mirror it.
- Schedule my own recheck. I'll also pick up any `pull_request_review` event on the PR.
- The executor stays as is. It owns an unmerged PR, so it is not retired, and I won't message it just to wake it.

**What I'd tell you**
> acme/ledger#91 is NOT READY at 4f2a9c1d0. It is waiting only on a human approval: Claude Approvals ([run 771](https://github.com/acme/ledger/runs/771)) shows "Waiting on human review from any person (1/2)". The branch-protection block is that same missing approval. I haven't overridden or bypassed anything. Reviewers requested: [names, or "I requested X and Y because …"]. Threads: [counts]. Evidence comments: [present/missing]. Once the second approval lands on this exact head, I'll re-run `ready.sh`, merge through the repo's path pinned to that SHA, and verify the deploy. Any push before then voids the approval, so I'm holding pushes.

If the approval is still pending at the milestone date, I'll put that at the top of your next plan with a recommendation. I won't bump the reviewers myself, because that is your call.