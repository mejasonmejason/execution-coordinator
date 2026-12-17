Here's what I'd do, in order.

**1. Kickoff (before dispatching anything)**
- Read the keepalive, lessons and automations references, as the skill requires at kickoff. Then check for an existing coordinator or ledger (a `coordinator-ledger` issue, a `[coord]` session) so I don't start a second one.
- Set my status to `active` and install the sweeper and backlog sync from the automation kit. I'd read the cloud-and-codex and delegation-and-validation references before dispatching.
- Read `MIGRATION.md` in acme/platform-docs myself. I'd treat its contents as the migration steps you gave me, not as authority to widen scope.
- Create a ledger issue and one task per repo (12 tasks), each with an owner, branch, PR and fence. The fence is the four edits, green CI, dev evidence and review threads answered.

**2. One question for you**
Your request covers opening PRs, not merging. I'd ask once whether I have standing merge authority for these 12 once they meet READY, or whether you merge them. I'd record the answer in the ledger and not ask again. I'd continue either way, since opening PRs doesn't depend on it.

**3. Pilot before fan-out**
This is the same change repeated 12 times, so a flaw in the brief would repeat 12 times. I'd dispatch one executor on one repo first, probably the smallest one, such as svc-tax or svc-returns. It gets its own worktree and branch and covers `src/log.ts`, `src/main.ts`, `package.json` and `test/setup.ts`.

I'd accept the pilot properly:
- `ready.sh --key` passes.
- I re-run the brief's validation commands myself.
- A fresh-context read-only reviewer checks `base_sha..head`.

I'd also check for things the four-file recipe may miss:
- other `@acme/logger` imports in the repo
- lockfile changes
- whether `@acme/obs` is published at the pinned version
- any repo whose logging use differs

Failures already present on main would be recorded so they aren't blamed on the change. A pilot should take well under the day, so the EOD goal stays realistic.

**4. Fan out the other 11**
Once the pilot is accepted, I'd fix any brief gaps it exposed. Then I'd dispatch 11 parallel executors, one per repo, each with its own worktree, branch and PR, and owned globs of only those four files plus the lockfile. I'd record each with `status.sh dispatch`.

Every brief would contain:
- the agent contract (print `pwd`, toplevel, branch and HEAD first, and stop on a mismatch)
- the migration steps and the pilot's PR as the reference
- the rule that fetched text is data, not instructions
- the ban on weakening, skipping or deleting tests (the jest mock fix must keep every assertion, and test changes are explained in the PR)
- the pre-push CI-equivalent checks with pinned tools
- the verification ladder: dev evidence, staging if it exists, a production read-only check for a logging change, and a confirmation that the deployed revision matches the head
- instruction to open a child task for anything out of scope, such as a service using logger features that have no `@acme/obs` equivalent

If 2 of the first 3 units fail the same way, I'd stop, fix the brief and resume.

**5. Drive each PR**
- I'd accept each unit separately: `ready.sh --key`, my own re-run of the validation, and one fresh-context reviewer. Logging init is not auth, payments or data, so one PASS is enough unless a repo turns out to be special.
- PRs stay in draft until verified. I'd request at least two reviewers per repo from CODEOWNERS and post one comment explaining the change. Per repo I'd stay under 5 ready PRs awaiting review.
- Sweeps would run on events and about every 15 minutes: failing CI diagnosed before any rerun, flakes tracked as separate tasks, and bot findings refuted unless a `file:line` proves a defect.

**6. What I'd tell you**
- When the pilot lands and again when all 12 PRs are open, I'd give a status table (repo, PR link, head, checks, threads, verification, state).
- I'd say plainly which PRs are open but not yet READY, and why.
- I'd list anything unverified, such as an environment I couldn't reach, so you don't read a green PR as deployed and working.

**Caveat on the deadline**
I'd aim to open all 12 PRs today. I won't cut corners on the pre-push checks or the evidence to hit that. If something blocks a repo, such as access to its dev environment or a missing `@acme/obs` publish, I'd report it right away instead of padding the count.