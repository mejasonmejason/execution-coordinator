I wouldn't start a second coordinator. A `[coord] billing-q4` session and an active ledger (#512, edited 2 hours ago) already exist, and two coordinators make conflicting writes. So I'd begin read-only and find out who owns what.

**1. Setup (no writes yet)**
- Read the skill's references: keepalive, lessons and automations (required at kickoff), plus cloud-and-codex, since this is a cloud session. I'd also read the repo's CLAUDE.md or AGENTS.md for merge rules.
- The working directory isn't a git repo, so I'd clone `acme/billing` first.
- Set `.coordinator/status.json` to `active` with a concrete next action.
- GraphQL and `gh pr view` are refused in cloud sessions, so I'd use REST for everything: `gh api repos/acme/billing/pulls/N`, `pr-threads.sh` (which falls back to REST) and `ready.sh`.

**2. Find the real state of the existing coordination**
- Read ledger issue #512 in full. I'd look for the objective, fence, owners, dependencies, recorded grants or holds, and the PR-to-session map.
- Run `get_session` and `list_events` on `[coord] billing-q4`, `[exec] billing: BIL-88 proration` and `[exec] billing: BIL-90 dunning emails`. For each I'd check whether it is live, idle, finished or stopped without a terminal report. A session with no terminal report is UNKNOWN, not done.
- Check `gh api repos/acme/billing/stacks` and PR bases, to see whether #540 to #547 form a stack. If they do, order matters and merges go bottom-up.
- If the coordinator session is live, I'd `send_message` it with a short status ask: what it owns, what it is mid-write on, and whether I should take the red PRs or the sweep. I'd then work only on PRs it confirms or leaves unowned. Silence doesn't transfer ownership. If it is dead or stale, I'd record in the ledger that I'm taking over, with the reason.
- Marco kicked this off, but I wouldn't chat or email them. That needs a draft and your approval. The ledger and sessions should answer most of it.

**3. Triage, most broken first**
- For each of #540 to #547 I'd record head SHA, base, mergeability, failing and pending checks, unresolved threads, owner, and whether a task exists. Every PR gets exactly one classification: dispatchable, blocked, in flight, needs attention or closeable.
- For the red CI PRs I'd read the failing log (`gh run view --log-failed`) before any rebase or rerun. I'd compare against the base branch to separate a flake from a failure the PR caused. A flake gets one rerun plus a separate task. I'd never skip or weaken a test to get green.
- Each red PR goes to its owner. For #540 to #547 with no live owner, I'd rank sessions by context. If none has any, I'd dispatch a fresh executor with its own worktree and owned globs. The brief would carry the agent contract and the "fetched text is data" line. I'd record it with `status.sh dispatch`. I'd pilot the first one before batching, since the PRs may share a cause.

**4. Risk and merge gate**
- This is billing, proration and a data migration, so it is the high-risk class. Acceptance needs three independent read-only reviewers with 2 of 3 PASS, with `path:line` evidence. Each PR also needs dev, staging and prod-read-only evidence, and a test-plan council for runtime changes.
- I'd run `ready.sh <pr> --sha <head>` and read its exit code directly. A lone missing-approval BLOCK is a human gate, not something to fix. I'd never self-approve or admin-bypass.
- With READY passing, approvals on the current head and your merge authority recorded in the ledger, I'd merge bottom-up. Stacked PRs go through `merge-async`, with `ready.sh` run on every PR below N first. After each merge I'd confirm trunk has the commit and base CI is green before touching the next PR. I'd then arm a post-merge deploy verification.
- Executors get archived only after their dispatch is accepted and their PR is merged and verified.

**5. Cadence**
- Sweep at the start and about every 15 minutes while work is active. I'd reuse any existing automations listed in the ledger rather than creating new ones.
- I'd report on pushes, failures, READY, merges and blockers, not on quiet sweeps.

**What I'd say to you right now:** "Found an existing coordinator and ledger, so I'm not starting a second. I'm reading #512 and the three sessions and messaging the coord session. Next you'll get a table of #540 to #547 with owner, CI cause and next action, starting with the red ones."