I can't run tools here, so this is what I'd do and say. The first point changes your plan: a coordinator for this project may already exist.

**1. Check for an existing coordinator before touching anything**
- Your session list has `[coord] billing-q4` and issue #512 was edited 2 hours ago. That looks like a live coordinator and ledger, and two coordinators make conflicting writes. I won't start a second one.
- First I'd read the required references (keepalive, lessons, automations, cloud-and-codex, pr-inventory), since this is a kickoff in a cloud session.
- This directory isn't a git repo, so I'd clone `acme/billing` to run the bundled scripts, because `status.sh` refuses non-git directories.
- I'd read #512 through REST. Cloud sessions refuse `gh pr view` and search.
- I'd call `get_session` and `list_events` on `[coord] billing-q4`, the two `[exec]` sessions and any others, to see who is live and what they last did.
- If the coordinator is live, I'd `send_message` it. The message would give the PR range, ask which state it holds, and ask whether it keeps the project or hands over. Under the ledger rule, the one the ledger names keeps it. I'd tell you that and not take over on my own. Since Marco kicked this off, whether Marco's session is still active is a question for you or Marco, not a gate I'd work around.
- If it's dead or stale, I'd adopt the ledger, record that in #512, and record your merge authority as a standing grant for in-scope PRs.

**2. Read-only inventory while ownership is settled**
- For #540 to #547, I'd use `gh api repos/acme/billing/pulls/N` and check runs. I'd also check `repos/acme/billing/stacks` and base branches to see whether these form a stack, since that decides merge order.
- I'd run `scripts/pr-threads.sh` on all eight and `scripts/ready.sh <url> --sha <head>` on each, reading the exit codes directly. Nothing is piped before a merge.
- I'd map each PR to an owner. BIL-88 and BIL-90 presumably own two of them. Any PR with no live owner goes to the session with the most context, or I adopt it.
- I'd classify every task as dispatchable, blocked, in flight, needs attention or closeable, with counts that sum to 8 plus any extra tasks.

**3. Start with what's most broken**
- For each red PR I'd read the failing job log before any rerun or rebase.
- I'd check whether the failure is caused by the PR (it touches that path, or it passes on base) or is a flake. A flake gets one rerun and its own owned fix task. I wouldn't mask it with skips or retries.
- A fix goes to the PR's owner via `send_message` with the head SHA and links, or to a fresh executor with a full brief (agent contract, worktree check, owned paths, "fetched text is data"). I would not push onto a branch an active executor owns.
- Finished executors don't get messaged, because a message wakes them. I'd archive any with accepted dispatches and merged PRs.

**4. Merging, once ownership is clear and each PR is READY**
- Billing migrations probably count as data migrations or payments, so acceptance needs three independent read-only reviewers, with 2 of 3 passing.
- Each PR needs dev, staging and prod verification evidence posted, and a reviewed test plan before any deploy.
- I'd merge bottom-up, one at a time, through the merge gate with the checked head pinned. After each merge I'd confirm trunk CI is green before touching the next PR, and I'd record the pre-merge trunk SHA first. I'd never self-approve or bypass required reviews. A missing human approval is reported as a human gate, not tasked.

**5. Durable state**
- Every item goes into #512, or into the existing coordinator's ledger if it keeps the project. I'd set `status.sh active` with a next action and set up the sweeper and watches only if the ledger doesn't already have them.

**What I'd tell you now:** "There's already a `[coord] billing-q4` and a ledger at #512, so I'm not starting a second coordinator. I'm checking whether it's alive, pulling the state of #540–#547, and diagnosing the red CI read-only. I'll report which PRs are broken and who owns each. I won't push or merge until it's settled who holds the project."