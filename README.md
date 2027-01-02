# execution-coordinator

A skill for Claude and Codex that acts as a control tower for multi-PR engineering work. It plans the work, sends tasks to executor sessions, checks every claim of "done" against git, and merges only what passes its gates.

**Diagrams:** [`docs/OVERVIEW.md`](docs/OVERVIEW.md) shows the skill's parts, its operating layers, the lifecycle of a task, the merge gate, keep-alive, the review audit, and how Claude Code and Codex differ.

## What is in this repository

| Path | What it does |
|---|---|
| `SKILL.md` | The skill. Claude or Codex reads it when the skill triggers. |
| `scripts/ready.sh` | Checks the READY fence for one PR on one head SHA. Exit 0 ready, 1 not ready, 3 unreadable. |
| `scripts/pr-threads.sh` | Lists review feedback as ACTION, AWAITING or UNSENT. Falls back to REST where GitHub GraphQL is refused. |
| `scripts/status.sh` | Keeps a session's status, busy lease and dispatch records. |
| `scripts/workstream.sh` | Keeps workstreams: the owner's direction, a headline metric with its parts and readings, tasks by tier, asks, the brief, the cross-repo inbox and the coordinator's own score. |
| `hooks/claude-merge-gate.sh` | PreToolUse hook for Claude Code and Codex. Blocks a merge unless `ready.sh` passes. |
| `hooks/claude-stop-hook.sh` | Stop hook for Claude Code and Codex. Keeps the owning session working while its status is active. |
| `hooks/session-start.sh` | SessionStart hook for Claude Code and Codex. While a coordination is in progress, it tells a new, resumed or compacted session the state and to read the skill and ledger first. Otherwise it prints nothing. |
| `references/` | Detail that `SKILL.md` loads only when a task needs it. `references/automations.md` is the automation kit every coordinator installs at kickoff. `references/learning-loop.md` and `references/version-notes.md` are read only by the sessions they name. `references/workstreams.md` is how a coordinator takes direction, proposes its own tasks and reports results against a metric. |
| `workflows/coord-sweep.js` | The sweep as a graph: discover, audit each PR, a fresh-context skeptic for every READY claim, a proposer per open workstream, actions computed in code, a completeness critic. Read-only. |
| `workflows/learning-loop.js` | The daily learning loop as a graph: one scout per source, a skeptic per source, a proposer and a critic. Read-only; the calling session writes the report, PR and email. |
| `AGENTS.md`, `CLAUDE.md` | Instructions for sessions that work on this repository. Not in the release zip. |
| `learning/` | Daily learning reports (`learning/<date>.md`), the index, and `state.json` (URLs already reported). |
| `tests/workflows.mjs` | Offline dry runs of `workflows/*.js` against a stub `agent()`. `tests/run.sh` runs it. |
| `evals/` | Model-behavior and trigger evals; see `evals/README.md`. |
| `tests/run.sh` | Offline test suite. `gh` is replaced by a stub, so nothing touches GitHub. |
| `docs/OVERVIEW.md` | Diagrams of the whole skill. GitHub draws them from Mermaid. |
| `tests/check-skill-goldens.sh` | Negative tests for `scripts/check-skill.py`. Each bad input must fail the check. |
| `scripts/check-skill.py` | Upload and drift checks: frontmatter, size budget, `references/` links, `agents/openai.yaml`, README test count. |
| `agents/openai.yaml` | Codex display name, short description and default prompt. |

## Release and install

Every merge to `main` runs `.github/workflows/skill.yml`. It runs the tests and the upload checks, unpacks a test build of the zip and runs the suite from it, builds `execution-coordinator.zip`, and publishes it as a GitHub Release with its sha256.

- **claude.ai:** download `execution-coordinator.zip` from the [latest release](../../releases/latest) and upload it on the Skills page in place of the current skill. claude.ai has no API for account skills, so this step stays manual.
- **Claude Code:** copy the folder into `~/.claude/skills/` or into a repository's `.claude/skills/`.
- **Codex:** copy the folder into `~/.agents/skills/` or into a repository's `.agents/skills/`. Start it with `$execution-coordinator`, or let Codex pick it from the description.
- **One copy per tool:** install it for your user or in the repository, not both. Codex lists two skills with the same name side by side, and the per-repo hook wrapper runs the first copy it finds, so update every copy you keep.
- **Hooks (optional):** add the three hooks to `.claude/settings.json` (Claude Code) or `.codex/hooks.json` (Codex). Both use the same JSON entries; `references/keepalive.md` has them. Codex hooks are on by default (`[features] hooks = false` turns them off). Codex loads project hooks only when the project is trusted.

## Change

1. Open a PR. The workflow runs the tests and the upload checks on it.
2. Merge the PR. The workflow publishes a new release.
3. Upload the release zip on claude.ai.

## Test

```bash
bash tests/run.sh   # 1285 cases, offline; exit 0 when all pass
```

Run the suite before and after every change. A rule that a script can enforce gets a test case.

## Version history

| Version | Change |
|---|---|
| v1 | Internal tools replaced by git, the GitHub CLI, GitHub Actions and cron. |
| v2 | `ready.sh`, the merge gate, clean-room acceptance, the test suite. |
| v3 | Claude Code cloud mapping and the `send_message` rules. |
| v4 | Risk floor from changed paths, read-only reviewers, flake versus caused, task buckets. |
| v5 | 20% shorter; one home per rule; contradictions fixed. |
| v6 | Scale process to risk, merge-queue bisection, idempotent writes, milestones, canaries. Plus the REST fallback for cloud sessions and archiving of finished executor sessions. |
| v7 | 12% shorter with the same rules. Plans and reports use the fewest plain steps the risk needs, with one worked example. In head-to-head tests this cut average answer length from about 165 words to 158. |
| v8 | Credentials stay with the owner, who is asked directly; decision issues only for real choices. Seven rules from the internal version: sweep after compaction, drift checks on long-running writers, 10-minute checkpoints, mobile widths, checking discovery before trusting zero, one heavy local job at a time, stack pushes through the stack tool. |
| v9 | Review effort scales with risk: advisors, scouts and extra reviewers only for high risk or real uncertainty; three-reviewer acceptance stays for auth, security, payments, ledger, data migrations, infrastructure and weakened gates. Bookkeeping is implied in plans. Restores rules a rule-by-rule audit found weakened, settles who keeps a project when two coordinators collide, and fixes the heavy-local-job contradiction. Same size. In head-to-head tests efficiency rose from 3.86 to 4.02 of 5. |
| v10 | Codex support. The hooks run unchanged under Codex hooks. `status.sh` takes the session owner from the nearest `claude` or `codex` process, so an id inherited from a parent agent does not win. `SKILL.md` §0a maps executors, resume, sandbox network, hooks and reply markers to Codex. CI checks `agents/openai.yaml`. Diagrams in `docs/OVERVIEW.md`. |
| v11 | The description is narrower and in the third person. `SKILL.md` fits the 5,000-token budget, and detail moved to `references/`. Section numbers no longer jump, and hard rules give their reasons. Model evals live in `evals/`. CI checks for drift: size budget, reference links, `agents/openai.yaml` limits and the README test count. |
| v12 | Prompts to loops to graphs. `references/automations.md` gives every coordinator, project ones included, an automation kit at kickoff: sweeper, PR watch, post-merge verify, backlog sync in GitHub Issues, daily email digest to the owner (never a team chat), weekly retro, and one account-wide daily learning loop that emails a report and opens proposal PRs. The sweep and the learning loop are workflow graphs in `workflows/` with typed node outputs and verifier nodes, dry-run tested offline. |
| v13 | Graphs to workstreams. The owner gives direction once per workstream; the coordinator proposes tasks, starts the ones inside that direction, keeps going when they finish, and brings back results and decisions in a morning brief and check-ins. Every workstream works toward one headline metric that can be composed from lower-level metrics, and the coordinator has its own score. `scripts/workstream.sh` keeps the records and enforces the tiers; the sweep graph has a proposer per stream. |
