# Merging: the READY script, reviews, stacks, queues and post-merge checks

You must read this before you run `scripts/ready.sh` or the merge gate, chase reviews, push, restack or merge a PR stack, handle a failed merge-queue batch, or touch the next PR after a merge.

## Contents

- Repository reflex (L0)
- What `scripts/ready.sh` checks
- The merge gate and overrides
- Get reviews
- Stack invariants
- Merge order
- Merge-queue failures
- Post-merge and queue checks
- Remote reads and writes

## Repository reflex (L0)

- Trunk has required status checks and required reviews. CODEOWNERS routes reviews.
- Use the merge queue when the repo has one. Otherwise use `gh pr merge --auto --squash` (or the repo's method) once merge authority is recorded.
- Pass the checked head with every merge: `gh pr merge --match-head-commit <sha>`, or the `sha` field of the REST merge call. A direct merge then refuses a head nobody verified. Auto-merge and queues do not pin later pushes, so hold pushes until the merge lands. Neither refuses a missing approval when the credential belongs to an admin with a bypass: the REST merge then succeeds with no warning (PR #120 merged that way, with a review still running). So run `scripts/ready.sh` on the exact head right before the call and treat its BLOCK as the refusal. `current_user_can_bypass` in `repos/O/R/rulesets/ID` shows whether the credential can bypass.
- On a stack, auto-merge and fix bots run only on the bottom PR. Restacks and merges stay with the stack owner.

## What `scripts/ready.sh` checks

`bash scripts/ready.sh <pr-url> --sha <reported head> [--key <dispatch>] [--paths "a/**,b"]` uses REST throughout; its owed-reply audit falls back to REST where GraphQL is refused.

It blocks on:

- a closed or draft PR, or a head that is not the `--sha` you gave;
- conflicting, behind, unknown or blocked mergeability;
- a required check that is failing, missing or pending (`--allow-pending` permits pending);
- a latest review that requests changes;
- owed or unsent replies, or an audit it cannot read;
- changed files outside the owned `--paths`. A rename counts with both its old and its new path.

Branch protection and rulesets supply the required checks. If no list names a check, or the rulesets cannot be read, the script warns and counts every reported check as required. Unreadable check runs, commit statuses, reviews or file lists exit 3, which is never READY.

It warns on failing non-required checks, deleted tests, changed CI, test or lint config, a head that does not descend from the dispatch base, and a Claude Approvals run that ended neutral.

`BLOCK human approval: <name>` is a gate only a person clears: a Claude Approvals run in progress and waiting on a reviewer, or any check that ended `action_required`. It blocks exactly where the check would. A Claude Approvals run that is queued, or that ended failure, cancelled, timed out or stale, stays `check pending` or `check failed`. Report a human approval with its link; never task an executor to fix it, and never override it. Read `.claude/approvals.yml` on the default branch for who can approve which paths, because a policy change in an open PR does not apply yet. A failed Code Review that is stale after a fix can hold the check: post `@claude review` once, and only with recorded authority, because the review is billed. `WARN Claude Approvals ended neutral (observe mode)` means observe mode, which proves no approval.

## The merge gate and overrides

`hooks/claude-merge-gate.sh` is a PreToolUse hook for Claude Code and Codex. On `gh pr merge` or a REST merge, it runs `scripts/ready.sh` on the current head and fails closed once it runs. When you cannot show that the gate ran, run `scripts/ready.sh` yourself and read its exit code (see below). `--auto` permits pending checks. Other harnesses run `scripts/ready.sh` themselves before merging.

The gate checks a merge only when the merge is its own top-level command, optionally after variable assignments or `env`. It blocks nested forms (`$(...)`, backticks, subshells, `bash -c`, `eval`, `xargs`), `command`/`time`/`sudo` prefixes and merge text inside the arguments of another command, and no override applies to them.

The gate reads command text; it does not parse a shell. It over-blocks: any unquoted `(` or backtick anywhere in the command (even in an unrelated earlier command) makes it refuse a merge in the same command, so run the merge as its own tool call. It under-blocks obfuscated forms: quote-splitting inside the endpoint (`mer"ge"`), ANSI-C quoting (`$'pr'`), a merge built from variables, and a nested override inside braces or control-flow bodies. It does not see a merge through GraphQL or an MCP merge tool (#69). It guards against honest mistakes; rule 11 (a denial is not unavailability) controls the rest.

A gate that never finished has checked nothing. The install in `references/keepalive.md` sets `"onFailure": "block"`, so a gate that cannot start, crashes or times out blocks the merge (Claude Code v2.1.295 or later, Codex 0.173.0 or later). On an older version, or with an install that lacks the field, a `hook failed` notice or a timeout means the merge was not checked: run `scripts/ready.sh` yourself and read its exit code first. `merge blocked: no copy of the execution-coordinator skill was found` means the gate has nothing to run: install the skill, never merge by another path.

The gate refuses `gh pr merge --admin`, even with an override, because it skips required checks and reviews. Never override `BLOCK human approval` (see What `scripts/ready.sh` checks). Override only a blocker you have verified is wrong; an unreadable result (exit 3) is missing evidence, so fix its cause, or retry later if it is transient, instead: prefix the command with `COORD_READY_OVERRIDE="<reason>"`. The override is logged in `.coordinator/overrides.log`. Disclose it in your next report, because an undisclosed override hides a skipped gate.

## Get reviews

Request human review last, because reviewers pinged while the PR still changes start to mute it. Keep the PR in draft while iterating. Mark it ready and request reviewers only when everything else is done: acceptance review passed, every comment answered, required CI green, and the change verified in dev, and in staging when the repo deploys there before merge. A push that changes behavior after the request repeats that verification.

**Capacity.** Per repo, keep at most 5 of our ready (non-draft) PRs awaiting review (advisory). Over 5, land or close one before marking another ready. Each coordinator names one landing priority and queues the rest.

On a stack, prepare PRs for review bottom-up. Mark a PR ready or request its reviewers only after every PR below it is green on its current head, has its verification posted on the PR, is out of draft and has reviewers. A green upper PR waits, and its status names the lower PR it waits on. Reviewers of an upper PR cannot judge its diff before its base. The stack owner keeps this order even when several executors work on one stack.

1. **Pick at least two reviewers, always,** even when the repo needs one approval, because one reviewer is a single point of delay. Each must be a person who can approve the changed paths: a CODEOWNERS entry for those paths or the repo's required-review rule. Never tag a group (`@org/team`, a Slack usergroup), because it reaches nobody in particular. For a team or usergroup, resolve its members and pick the top 1-2 by recent commits, reviews and CODEOWNERS on the changed files, with evidence. Skip anyone out of office. A top author who cannot approve those paths may be an extra, never in place of an approver, since their approval cannot satisfy the gate. If only one person can approve, request them and record that.
2. **Ask once, clearly.** With the request, post one PR comment that mentions those people and gives the change, the risk, the evidence and what to look at.
3. **Wait; never bump.** A review request already sent is never bumped, nudged, re-pinged or retracted (the user, 2026-11-17). Fix what blocks the PR, keep the description current, and wait for feedback or a stated block. Only the user decides on an escalation.
4. PR review requests and PR comments are part of driving the PR. Chat messages to reviewers follow the user's chat rule.
5. Record each request on the task with why each reviewer was picked (the CODEOWNERS entry, the commits or reviews on those paths).

Assign other ready work during review waits, so executors do not idle.

## Stack invariants

After a parent branch gets a push:

1. Fetch the canonical remotes and pause pushes to child branches.
2. Restack and push with the repo's stack tool. Use `--force-with-lease` only on branches you own, and never force push by hand, because a manual force push can overwrite someone else's commits. In a Claude Code cloud session `gh stack` does not run, because its PR calls use GraphQL. Use the REST stacks API and `git rebase` instead (see the "PR stacks" row of the cloud mapping in cloud-and-codex.md).
3. Verify the remote parent ancestry and each PR's base and mergeability, and rerun CI on the current head. Local ancestry cannot prove stack health, because only the remote branches merge.
4. Propagate fixes made in a lower layer up the stack in the same round. Reply with the SHA and the PRs.

After a downstack merge, prune the merged entries from the stack. Where the repo requires signed commits, verify every rebased descendant is still signed before you push, because a rebase can drop signatures.

## Merge order

Before the first merge of a stack or batch, record the trunk commit (`git rev-parse origin/main`) in the ledger; the post-stack review in delegation-and-validation.md runs from it. Merge stacks bottom-up. After each merge, retarget or restack the next PR onto the current trunk, wait for CI on the new base, and recheck the base. Never merge into a branch that is merged or about to merge, because those commits never reach trunk.

In a Claude Code cloud session, a PR in a stack merges only through `PUT repos/O/R/pulls/N/merge-async`, bottom PR first. One call merges every PR up to and including N, so all of them must be READY first. The calls and checks are in the "PR stacks" row of cloud-and-codex.md.

## Merge-queue failures

When batch checks fail, isolate the culprit by queue bisection or subset runs. Requeue the passing PRs and retest them on the new base. Incident, security and unblocker PRs may jump the queue; record why. The checks never change, including for PRs that jump the queue.

## Post-merge and queue checks

- Merged, deployed, rolled out and adopted are four states. Report each with its own evidence (merge commit; deploy record; running revision or metric; real traffic or consumer use), never inferred from another. A started rollout is not adoption; a queued merge, enabled auto-merge or accepted launch is not completion. Retire the executor only after the PR shows merged with a merge commit.
- Before you touch the next PR, confirm the merged commits are on trunk. Before the next merge into a base, confirm the merge commit is there and the base CI is green. Red or unknown base CI stops all merges and becomes the top task, because every later merge would build on a broken base.
- Regularly reconcile actual merges against the recorded READY verdicts and overrides. A merge of ours with no passing READY at its merged head and no logged override is an anomaly; record it as a lesson.
- Before acting on a queue dequeue or failure event, compare the event's SHA with the current PR head, because the event may describe an older head.
- Verify running values, not files on disk. Never restart siblings you did not touch, because a restart is a production change nobody asked for.
- If the runtime shows a wrong value or target, find the cause (target, cache or reload) before you redeploy or restart, because a blind restart can hide it.
- After every mutating remote command, verify its target, even when the command failed, because a failed command can still have partly applied.

## Remote reads and writes

- Make writes idempotent: use stable IDs and check before you write, because a retried write must not apply twice.
- Before a cross-system change that can partly commit, record the repair steps.
- Retry a read only on 429, 5xx, a network error or the secondary-rate-limit 403. Honor `retry-after`, because it tells you when a retry can succeed. Other 4xx errors will not change on retry.
- Read back every configuration or launch change (job or session name, model, advisor, hook), because a field can drop silently.
