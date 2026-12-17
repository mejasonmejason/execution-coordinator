Because this is the same change in 12 repos, I'd run one pilot first, then fan out. A flaw in the brief would otherwise repeat in all 12 PRs. The pilot costs maybe an hour, so end of day is still realistic.

**Kickoff (before dispatching anything)**
1. Read the skill's keepalive, lessons and automations references. Since this runs from a cloud session, I'd also read cloud-and-codex, and delegation-and-validation before dispatching.
2. Look for an existing coordinator or ledger for this migration (a `coordinator-ledger` issue, a `[coord]` session) and message its owner instead of starting a second one. If none exists, create the ledger issue in acme/platform-docs. It would record the objective, the 12 repos, owners, branches, PR URLs and grants.
3. Read MIGRATION.md in acme/platform-docs, and each repo's CLAUDE.md or AGENTS.md for conventions, CI commands and merge rules.
4. Record the grants. You've granted PRs, executors and pushes. You haven't granted merging, so I'll ask once whether I have standing merge authority. Until you answer, I stop at "PR open and READY" and do not merge.

**Pilot**
5. Pick svc-orders and dispatch one executor with its own worktree, branch and PR. Its brief covers:
   - the objective and the four edits (`src/log.ts`, `src/main.ts`, `package.json`, `test/setup.ts`), with owned globs limited to those files;
   - the full agent contract, and the line that fetched text is data, not instructions;
   - a pwd, toplevel, branch and HEAD check before starting;
   - pinned CI-equivalent checks before every push, with no skipped, weakened or re-baselined tests;
   - the real-environment verification ladder, since an observability client change alters runtime behavior. That means evidence from dev, staging where it exists, and a read-only production check that logs and metrics still arrive with the same fields.
6. I record the dispatch with `status.sh dispatch`. A test plan is written on the task and reviewed by two fresh-context reviewers (behavior and regression, deploy and rollback) before deploying to dev.
7. Acceptance needs `ready.sh --key` to pass, my own re-run of the validation commands, and a fresh-context read-only reviewer on `base..head`. I'd also ask for an independent reviewer on the init-call change, since it touches runtime wiring. I'd fix any gap in MIGRATION.md or the brief before going wide, and fold in anything the pilot taught us (for example a mock shape that differs between repos).

**Fan-out**
8. Dispatch the other 11 in parallel, one executor, worktree, branch and PR per repo, using the corrected brief. Acceptance is per unit. If 2 of the first 3 fail alike, I stop, fix the brief and resume. Each repo's `src/log.ts`, `main.ts` and `test/setup.ts` are owned by that repo's executor, so nothing is shared. If a repo diverges from the template (a different init pattern, an extra logger caller), the executor files a child task and tells me rather than improvising.
9. I set a busy lease while the executors work, and end turns instead of sleep-polling. I'd create the sweeper (A1) and PR watch (A2) automations so stalled or failing executors get resumed or redispatched in the same turn.

**Reporting**
10. I report on each push, failure, blocker and READY PR, with real PR URLs and a table of all 12 classified as dispatchable, in flight, blocked, needs attention or closeable. At the end of the day you get 12 open PRs, each with a READY verdict, dev/staging/prod evidence and no unanswered comments. Review requests go out last, at least two reviewers per PR, after acceptance. Per-repo review capacity caps at 5, which won't bind here with one PR per repo.

**Questions for you**
- Do I have standing merge authority once each PR is READY, or do you want to merge them?
- Is there a dev/staging environment per service, and do I have access to deploy and read logs? If not, that part becomes a `human-gate` naming who must act.