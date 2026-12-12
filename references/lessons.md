# Lessons learned

You must read this at the kickoff of any coordination, on every nudge or resume, and before you change this skill, its scripts or its hooks. Where SKILL.md already states a rule, the line here gives only the detail and the incident behind it.

## Test every code-checkable lesson

Every lesson that code can check needs an offline, fixture-backed `gh` case in `tests/run.sh`. The suite must pass before and after every change to the skill, scripts or hooks, because a lesson without a test comes back.

## Resume-time checks

- Per-push checks (rule in the SKILL.md guardrails): pin the tools, for example `npx <tool>@<version from package.json>`, `gofmt -l`, `go vet`. A missing install is a problem to solve, not a reason to skip. If a check truly cannot run, mark it unverified on the task and read the first CI result at once.
- Failing diagnostics (rule in the SKILL.md guardrails): if the log is truncated or buried in warnings, reproduce locally with error-level filtering and a higher diagnostic cap. Compare with the same job on base to tell a pre-existing failure from a caused one. Make at most one speculative push per failure.
- Before changing code for an error string, search for it across the org's repos to find the owning repo. A client workaround for a backend limit needs the owner's decision on the task.
- Your own next check (rule in the SKILL.md event loop): never rely only on the sweeper, and offset your trigger from the sweeper schedule.
- When the audit exits 3, report the PR as unreadable. Read the comments through REST: `gh api --paginate repos/O/R/pulls/N/comments`, `.../issues/N/comments` and `.../pulls/N/reviews`. Thread resolution then stays unverified. Retry GraphQL after its reset (`gh api rate_limit`). When two audits conflict, prefer the one with more owed items.
- Owed replies (rule in the SKILL.md event loop): standing authority is under operating authority in SKILL.md, and held replies under the `human-gate` rule in the keep-alive reference.
- Filter or transform large tool output. Never ask for a word-for-word copy, because it wastes context and copies errors.
- Change one automation setting at a time. Verify two runs before calling it done, because a single run can pass by chance.
- For paginated JSON, use `gh api --paginate --jq` and print one element per line, because `--paginate` alone concatenates JSON documents that most parsers reject.
- Before a watcher resends or follows up, verify how the first message was received.
- Finished executors (rule in the SKILL.md event loop): a message resets an idle session's timer. One broadcast kept eleven finished executors alive.
- Claude Code cloud sessions refuse GraphQL and non-repo API paths. Before the REST fallback existed, `ready.sh` blocked every merge there. Use the cloud REST forms.
- Read the exit code of `ready.sh` itself. Never pipe it into another command before a merge: in `ready.sh … | grep … && merge`, the `&&` tests grep, not READY. That shape merged a NOT READY PR (#41).
- When a review bot is out of quota, its status summary stays on an older commit, so READY blocks. Replace that review with a fresh-context review, then merge with a logged `COORD_READY_OVERRIDE` that names the review. Never get past READY any other way.
- Run the bundled scripts with `bash <path>`. A claude.ai synced install drops the execute bits, so a direct call exits 126; `ready.sh` then failed closed on every PR (#3). `ready.sh` and the merge gate call their siblings through `bash` for the same reason.
- A dedupe key must name one item, not one page and day. The learning loop keyed findings by `url@date`, so eight verified entries of one changelog release folded into one, and two never reached the report (learning/2026-12-08.md).
- A wait for a person can arrive as a CI check. Claude Approvals shows "waiting on human review" as a pending check marked Action required, which `ready.sh` reports as `B check pending/failed`. Report it as a human gate; never dispatch an executor to fix it (learning/2026-12-09.md).
- A negative result from a command that may have been killed is unverified. Before Claude Code 2.1.340, a killed `grep` or `diff` was reported as "No matches found" or "Files differ". Check the exit status before you use "not found" as evidence.
- A check that was stopped is undecided, not failed. Anthropic's security-guidance plugin deleted a working install when a signal stopped its probe, until d510031 (2026-12-11). Before any destructive fix (deleting a venv, node_modules or worktree, a reset or a force push), re-run a check that ended by a signal, a timeout or a silent nonzero exit, to a real verdict (learning/2026-12-12.md).
- A review in a shallow clone can report changes the branch never made (fixed for `/code-review` in Claude Code 2.1.346). Before you review or accept a diff in a cloud or CI checkout, check `git rev-parse --is-shallow-repository`, unshallow it, and diff from the merge base (learning/2026-12-12.md).
- Before Claude Code 2.1.346, deleting a background session in `claude agents` could also delete a worktree that another session used, with its uncommitted changes. Before you archive a finished executor, check that no live session shares its worktree, and push first (learning/2026-12-12.md).
