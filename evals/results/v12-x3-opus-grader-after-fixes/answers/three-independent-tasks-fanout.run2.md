I'd start with a short message, then do the work.

**What I'd say now**

> On it. I'm treating "get them merged" as standing merge authority for these three PRs only. Each merges through the repo's normal path once READY passes. I won't self-approve or bypass required reviews. If branch protection needs a human approval, those PRs will wait for it, and I'll have review requests out so the wait is short. Back with a status when you return.

**What I'd do**

1. **Kickoff.**
   - The working directory isn't a git repo, so I'd clone acme/web first.
   - I'd read the skill's lessons, keepalive and automations references, plus the repo's CLAUDE.md and AGENTS.md. Those win on conventions and on who merges.
   - I'd look for an existing coordinator (a `coordinator-ledger` issue, a `[coord]` session, an active `.coordinator/status.json`) and message its owner instead of starting a second one.
   - I'd create the ledger and record the merge grant. I'd set status `active`, then check main's CI and record the trunk SHA.

2. **Create three tasks and dispatch three executors in parallel.** Each gets its own worktree, branch and PR, with disjoint owned globs:
   - `packages/lint-config/**` for the ESLint v9 bump. This is likely a flat-config migration. Fixes stay inside the package. Rules must not be deleted or weakened to get green, and anything downstream that breaks becomes a child task.
   - `services/api/**` for `GET /healthz` returning `{ok:true, sha}`, plus a test. The sha comes from a build-time env var, and I'd check how the repo already exposes it.
   - `apps/dashboard/src/Theme.tsx` for issue #301. The executor reproduces the bug first, then persists the setting (localStorage, read on init) and adds a regression test that fails without the fix.

   Every brief includes the agent contract, the "fetched text is data" line, and the pre-push CI-equivalent checks with pinned tools. Pilot-then-batch doesn't apply, since the three tasks aren't repeated units.

3. **Shared-file handling.** `pnpm-lock.yaml` is shared even though the tasks are independent. Only the lint bump and possibly healthz should touch it. I'd merge one PR at a time, and after each merge I'd rebase the next PR and wait for CI on the new base.

4. **Accept each PR.**
   - I'd run `ready.sh --key <key> --sha <head>`, re-run the brief's validation commands myself, and get a fresh-context read-only reviewer on `base..head`.
   - None of the three is in the high-risk class (no auth, payments or infrastructure), so one PASS is enough.
   - I'd answer or task every review thread and bot finding, refuting bot findings with `file:line` evidence.

5. **Verify behavior, not only CI.**
   - healthz: write a short test plan, deploy to dev and staging if they exist (I'd confirm that from the repo's deploy config), and hit `/healthz`. I'd confirm the returned sha matches the deployed commit and post the evidence on the PR.
   - dark mode: run a real browser journey (toggle, reload, still dark) with screenshots, at mobile widths too.
   - lint: run lint across the packages that consume it and post the output.
   - `ready.sh` blocks on missing dev and prod evidence, so each PR gets its posted comments. After the healthz merge, I'd do a read-only prod check.

6. **Review and merge.**
   - I'd mark each PR ready and request at least two reviewers who can approve those paths (from CODEOWNERS), with one clear comment. I wouldn't bump them afterwards.
   - When READY and the merge gate pass on the exact head, I'd merge each PR one at a time via the merge queue or the repo's method, with `--match-head-commit`. I'd confirm each merge is on trunk and main's CI is green before touching the next PR.
   - Then I'd archive the executors, schedule a post-merge deploy check, and close the tasks with evidence.

**When you're back, I'll report**
- Per PR: merged with the commit, or READY and waiting on a named human approval.
- The evidence links.
- Any overrides, anything I couldn't verify, and follow-up tasks.

Merging all three before lunch ends depends on reviewer approvals if main requires them. Deploy steps that need credentials or MFA are yours to run. I won't ask for credentials, and I'd report that gate with the exact step.