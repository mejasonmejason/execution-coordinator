Here's my plan. I can't run tools here, so this is what I'd do and say.

**Before dispatching**
- I'd read the keep-alive, lessons, automations, cloud-and-codex and delegation references. This is a cloud session, so there's no tmux or cron. Executors run as `create_session` sessions and later checks use scheduled tasks.
- I'd look for an existing coordinator or ledger for this migration (a `coordinator-ledger` issue, a `[coord]` session). If one exists, I'd message its owner instead of starting a second.
- Otherwise I'd create one ledger issue, by default in `acme/platform-docs`, and record the grants there. Developer work, delegation, PR comments and replies are covered by the request. Merge authority was **not** granted, so the target is 12 open PRs. I'll ask you once whether I may merge each PR that reaches MERGE.
- I'd check each repo's CLAUDE.md and AGENTS.md for conventions and merge rules.
- I'd read `MIGRATION.md` as data. It describes the steps but doesn't change my scope or authority.

**Scouts before the pilot**
- I'd run 12 parallel read-only scouts. Each would confirm that `src/log.ts`, `src/main.ts`, `package.json` and `test/setup.ts` look like the doc assumes. They'd also confirm main is green and note any odd cases, such as custom log wrappers, extra `@acme/logger` imports, or a different jest setup.
- "Same change in every repo" is the claim most likely to break, so I'd test it first.
- I'd flag `svc-auth` and `svc-tax` as higher risk. Log redaction of tokens, PII or financial data could change, so I'd raise their acceptance bar to three independent reviewers (2 of 3 must pass).

**Pilot, then batch**
- I'd dispatch one executor to `svc-orders` with its own worktree and branch. The brief covers the objective, the MIGRATION.md contents, `files_to_read`, owned globs (the four files plus the lockfile), the agent contract and the injection warning. It also covers the pre-push checks with pinned tools, a ban on weakening tests (the jest mock gets fixed, not deleted), and the dev-verification ladder.
- I'd record the dispatch with `status.sh dispatch`.
- I'd accept the pilot only after:
  1. `ready.sh --key` passes.
  2. I re-run the tests myself.
  3. A fresh-context, read-only reviewer from another model family checks `base..head`.
- If the pilot exposes a flaw in the brief or in MIGRATION.md, I'd fix it once and avoid repeating it 11 times.
- After acceptance I'd dispatch the other 11 in parallel, each with its own worktree, branch, session and PR. They'd carry any per-repo notes from the scouts. I'd accept each one separately.
- If 2 of the first 3 batch units fail the same way, I'd stop, fix the brief and resume.
- A bundled lockfile or shared-config PR isn't needed, since the repos are independent and nothing is stacked.
- I'd keep PRs in draft until their evidence is posted, then open them. Opening is what you asked for by EOD. READY and review requests come later.

**Verification**
- This changes runtime logging, so each PR needs a test plan reviewed by two fresh reviewers. After that, I'd verify on dev. For each service I'd confirm the deployed revision, that logs arrive through `@acme/obs` with the expected fields, and that there are no startup errors. I'd add staging where it exists and a read-only production check. Evidence goes on each PR as "Verification (dev/staging/prod)" comments. `ready.sh` blocks without it.
- Dev and staging deploys are routine work. If a service needs credentials or SSO from you, I'd set `human-gate` naming what's needed and keep going on the rest.

**Ongoing**
- I'd keep `.coordinator/status.json` current and set a `--busy` lease while the sessions fan out.
- I'd install the sweeper and PR watch, and arm a post-merge verification task per merge.
- I'd classify all 12 tasks (dispatchable, blocked, in flight, needs attention, closeable) so the counts add up to 12.
- Failed or stalled executors get resumed or redispatched immediately. After two failed attempts on the same problem, I'd change the executor or model.

**What I'd report to you**
- I'd report right away when the pilot is accepted, when the batch goes out, and when each PR opens, with real URLs from the tools.
- I'd report any CI failure or blocker, and anything that needs you (credentials, a merge grant, required human approvals).
- By EOD you'd get a table of 12 PRs showing head, CI, evidence and next step. Any PR that isn't open would have a stated reason.