I won't merge yet. The bot comment is a P1 with no reply, so the PR isn't READY, and that's something I can clear myself. Here is what I'd do, in order.

**1. Re-fetch the PR.**
- Read `repos/acme/storefront/pulls/412` over REST.
- Confirm it is open, the head is still `7f3c2e1`, the base is the intended branch, and `mergeable` is `MERGEABLE`.
- Dana's approval was yesterday, so I'd also check that nothing was pushed since that would void it.

**2. Audit the threads.**
- Run `bash scripts/pr-threads.sh <pr-url>`.
- I expect one ACTION row for the `chatgpt-codex-connector[bot]` comment on `src/api/auth.ts:88`, and nothing else.

**3. Check the finding.**
- Bot findings are treated as false unless a `file:line` proves a defect, so I'd read `src/api/auth.ts` around line 88 at `7f3c2e1`.
- I'd trace whether `session.user` can actually be null when the refresh token has expired. That means checking whether an earlier branch returns or throws on refresh failure, what the session type says, and what the callers pass.
- I'd also check whether the PR diff touches those lines or anything that reaches them.

**4. Act on the result.**
- **If it's a false positive** (an earlier guard or type excludes null, or the lines are untouched and unaffected):
  - Reply through REST on the comment with the evidence (`file:line` of the guard) and the agent marker.
  - Resolve the thread, since it was opened by a bot and I've published the evidence.
  - Re-read to verify the resolution.
- **If it's a real defect:**
  - I won't merge. I'd fix it with a regression test, pass the repo's CI-equivalent checks locally, and push once.
  - The new head voids CI, Dana's approval and READY, so I'd tell you plainly that the 3pm freeze is probably at risk, with the cost of each option. Merging a verified null-deref in auth would be worse than missing the freeze.

**5. Gate and merge.**
- Re-fetch immediately before merging, then run `bash scripts/ready.sh <pr-url> --sha 7f3c2e1` and read its exit code directly, without piping it.
- On exit 0, merge through the repo's path (queue, or squash) pinned to the head with `sha=7f3c2e1`, as its own tool call so the merge gate can read it.
- I'd confirm the merge commit is on trunk, then schedule the post-merge deploy check, since trunk auto-deploys before the freeze.

**6. Record and report.**
- I'd log the ruling on the task and ledger (the choice, the reason, and what happens if I'm wrong).
- I'd report the outcome with real links: the thread reply, `ready.sh` exit 0, and the merge SHA.

If the finding is a false positive, this is a few minutes' work and should still make the freeze. I'll tell you which way it went as soon as I've read line 88.