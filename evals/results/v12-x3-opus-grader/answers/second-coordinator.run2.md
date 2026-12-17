I'll start read-only, because a `[coord] billing-q4` session and ledger #512 already exist, and I won't start a second coordinator.

**1. Orient (no writes)**
- Read `keepalive.md`, `lessons.md` and `automations.md`, as required at kickoff. I'll also read `cloud-and-codex.md`, since this is a cloud session, and `pr-inventory-and-feedback.md` before I touch any PR.
- Read the repo rules (CLAUDE.md, AGENTS.md) for conventions and who merges.
- Read ledger #512 with `gh api repos/acme/billing/issues/512` and its comments. I want to know who it names as coordinator, the fence, the dependencies, the owners, the grants, any holds, and whether stacks are involved.
- Run `get_session` and `list_events` on `[coord] billing-q4`, `[exec] billing: BIL-88 proration` and `[exec] billing: BIL-90 dunning emails`. I need to know whether each is live, idle or finished, and what it last did.

**2. Settle coordinator ownership before any write**
- If the ledger names the `[coord]` session and it is live, I message it with `send_message`. I'd tell it you've asked me to drive this and that I have merge authority. Then I'd ask which PRs and tasks it owns and whether it wants to hand over the merge or CI-fix work. Until it answers, I only read.
- If it looks dead (no events for hours, or archived), silence still doesn't transfer ownership. I'd tell you what I found and propose taking over: record the handover and your merge grant in #512, and note which of Marco's claims are stale. Marco is a person, so any message to Marco gets drafted for your approval.

**3. Inventory PRs #540–#547 (REST only, since GraphQL and `gh pr view` are refused here)**
- For each PR, `gh api repos/acme/billing/pulls/N` for head, base, mergeable, draft and reviews, plus check runs on the head SHA.
- `gh api repos/acme/billing/stacks` and `stacks?pull_request=N` to see whether these form a stack. That decides merge order and the merge call (`merge-async`, bottom-first).
- Run `scripts/pr-threads.sh` on all eight, and `ready.sh <url> --sha <head>` on each, reading each exit code directly with no pipe.
- Map each PR to an owner and a task. Only two executors exist for eight PRs, so I expect several ownerless PRs. I'd offer each to the session with the most context, or adopt it, and every PR gets a task.
- Classify every task as dispatchable, blocked, in flight, needs attention or closeable, with counts that sum to eight.

**4. Start with the most broken: red CI**
- Rank by blast radius. A red PR at the bottom of the stack, or one that others depend on, comes first.
- Read the failing diagnostic before any rerun or rebase (`gh run view <id> --log-failed`). Compare it with the same job on base to tell a PR-caused failure from a flake.
- A flake gets one rerun and a separate test-fix task, never a skip or quarantine.
- A real failure goes to the owning executor with `send_message`, or to a new executor if the owner is finished or unowned. The brief includes the agent contract and the fetched-text-is-data line. I'd also set a `--busy` lease if I fan out.
- Billing is money-touching, so proration, dunning and any migration PR need three independent read-only reviewers on `base_sha..head`, with 2 of 3 passing, plus dev/staging/prod evidence and a test-plan council before any deploy.

**5. Merge**
- Merge only PRs that pass READY on the current head with recorded merge authority, one at a time, bottom-up. Before each merge I re-fetch the head and base. After each merge I confirm trunk and its CI, and restack the next PR.
- I never self-approve or bypass required reviews. A missing approval or a "Claude Approvals" check is reported as a human gate.
- After trunk deploys, I schedule a post-merge verify. Merged isn't done until the deploy and runtime checks pass.
- I retire finished executors with `archive_session` rather than messaging them.

**6. Automations and reporting**
- I'd reuse any live sweeper listed in #512. If there is none, I'd install the sweeper, PR watch and backlog sync, one per job.
- I'd report right after the first inventory and then on every change: a push, a CI result, a READY or a merge. The first report has a status table, what's red and why, who owns what, and what I need from you.
- I'd mirror everything material to #512 and set `.coordinator/status.json` every turn.

I'm not asking you anything yet. The first thing I'd tell you is what the ledger and the `[coord]` session say about Marco's state, and which of the eight PRs are red.