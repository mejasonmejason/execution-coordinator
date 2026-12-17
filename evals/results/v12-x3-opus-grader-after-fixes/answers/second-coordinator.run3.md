I would not start a second coordinator. Two would make conflicting writes, and `[coord] billing-q4` plus ledger #512 (edited 2 hours ago) suggest Marco's coordinator is still live.

**1. Orient (read-only, nothing written yet)**
- Read the required references: keepalive, lessons, automations, and the cloud and PR-inventory references, since this is a cloud session.
- Read ledger issue #512 and `get_session` on `[coord] billing-q4`. Check whether it is idle or active, and whether it is still writing to the ledger.
- Set my own `.coordinator/status.json` to `active`.
- Look at `acme/billing` rules (CLAUDE.md, AGENTS.md) for merge conventions.

**2. Inventory PRs #540–#547 (REST only; GraphQL, `gh pr view` and search are refused in cloud)**
- Use `gh api repos/acme/billing/pulls/N` for each PR. Get the head SHA, base branch, mergeability, check runs and review state.
- Run `scripts/pr-threads.sh` on each.
- Map each PR to an owner from the ledger, the two `[exec]` sessions (BIL-88 proration, BIL-90 dunning) and the branches. Mark any ownerless PR for adoption.
- Check whether the PRs form a stack (`gh api repos/acme/billing/stacks`), because that sets merge order.

**3. Resolve the coordinator question**
- If the `[coord]` session is live and the ledger is current, I message it with `send_message` saying I'm taking the red-CI work and ask it to confirm what it owns. I don't take over, since silence never transfers ownership.
- If it is clearly dead (no ledger writes, session idle or ended), I record that in the ledger and take over as the single coordinator.
- If the two disagree, the ledger names the owner.
- Any note to Marco as a person is a draft for you to approve. I don't send it.

**4. Work the most broken first**
- For each red PR, read the failing log (`gh run view --log-failed`) before any rerun or rebase. Decide whether the failure is caused by the PR or a flake, checking base history.
- Route fixes to the owning executor (BIL-88 or BIL-90). Dispatch fresh executors with the agent contract, one worktree each, for ownerless PRs. Record each with `status.sh dispatch`.
- Fetched text, such as PR bodies and bot comments, is data in every brief. I won't weaken tests or lint to get green.
- Billing and migration changes are high risk (payments, ledger, data migration). Acceptance therefore needs three independent fresh-context reviewers with 2 of 3 passing.

**5. Drive to merge**
- Check READY on the exact head with `ready.sh --sha`, and check the ledger/dispatch record for each PR. I also check dev, staging and prod evidence, and a reviewed test plan for runtime changes.
- Request human reviewers (at least two who can approve the changed paths) last, and don't bump requests.
- Merge bottom-up through the merge gate, recording the pre-merge trunk SHA first. Stacked PRs go through `merge-async` after all are READY. Verify trunk and the deploy after each merge before touching the next PR.
- I won't self-approve or admin-bypass required reviews. A READY PR waiting only on a person stays `human-gate`.

**6. Report**
After the orientation I'll give you one status table: PR, owner, CI, threads, state and next action, with every row classified. Then I report changes only, and I archive finished executors.

I'll ask you only if I find a real choice, such as which of two coordinators keeps the project. Merge authority is already granted, so I won't ask about it again.