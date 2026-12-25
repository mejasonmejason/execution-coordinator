# PR inventory, routing and feedback

You must read this before you discover the open PR portfolio (at start and on every sweep), read one PR's deep state, send a message to a PR's owner, follow a PR feedback procedure, refute a bot finding, audit review comments, or post a reply on a PR.

## Contents

- Discover PRs
- Find an owner for every PR
- Deep state per PR
- Watch each PR
- Route a message to the owner
- Feedback procedures
- Refute bot findings
- Audit comments
- Reply through REST

## Discover PRs

Run both searches once per sweep. Bot-authored and hosted-agent PRs may be assigned to you rather than authored by you, so the second search is not optional.

```bash
# Your PRs and roster authors (repeated author: qualifiers are ORed), plus bot-authored PRs assigned to you
gh api -X GET search/issues --paginate -f per_page=100 \
  -f q='is:pr is:open archived:false author:@me author:<teammate>' \
  --jq '.items[] | [.html_url, .title, .updated_at, .draft] | @tsv'
gh api -X GET search/issues --paginate -f per_page=100 \
  -f q='is:pr is:open archived:false assignee:@me -author:@me' \
  --jq '.items[] | [.html_url, .title, .updated_at] | @tsv'
```

- Test discovery against each new class of PR before you trust a zero result, because a search that misses a class also returns zero.
- Get details from `gh pr view` or GraphQL, not from more searches, because the search API has a tighter rate limit.
- On a 403 `secondary rate limit`, back off for at least 2 minutes and continue from the ledger. This is the one 403 worth retrying.
- Claude Code cloud sessions refuse both searches and `gh pr view`. Use `gh api 'repos/O/R/pulls?state=open'` and `gh api repos/O/R/pulls/N` there.

## Find an owner for every PR

Every open PR from discovery (authored or assigned) needs a live owner that drives it toward merge or toward a close the user approves. Sessions end, and bot-opened PRs often never had one, so an ownerless PR waits forever. Check on every sweep:

1. Match each PR to its owner: the ledger, the session whose branch or worktree it is, or a session whose status or ledger names it. A repo-wide default owner that has not touched the PR in 14 days counts as weak; ask it whether it is driving the PR.
2. For a PR with no live owner, rank the live sessions by context on it, most first: it opened the PR or pushed the branch; its transcript, status or ledger names the PR, the branch or the linked ticket; it owns sibling PRs in the same project or repo; it worked the linked ticket or doc. Offer the PR to the top session with that reason, and record the owner once it accepts.
3. If no session has real context, or the best one declines or stays silent for a day, adopt the PR yourself or give it to one standing coordinator for unowned PRs. Never leave it unowned.
4. The owner drives it: rebase, fix CI, answer threads, get reviews, check READY. If the PR is superseded, abandoned (30 days with no activity or intent) or obsolete, ask the user to close it with the reason and any replacement link. Never close without the user's go.
5. When a better owner appears, hand over with a one-line summary and update the ledger.

## Deep state per PR

```bash
gh pr view <url> --json headRefOid,baseRefName,mergeable,reviewDecision,statusCheckRollup,isDraft
```

## Watch each PR

Each PR has one watcher. Prefer L3 events. Otherwise check threads and checks on each sweep.

- An unchanged `updatedAt` never excuses a missing required check or comment audit, because new checks and comments do not always change it.
- Never run duplicate `gh pr checks --watch` loops, because they burn rate limit and report the same thing twice.
- Watch PRs that wait on humans rarely, or only on events, and back off when the remaining GraphQL budget is low. The hourly budget is shared by every session on the account, and a watcher polling 26 PRs every 30 s used about 7,300 of 5,000 points an hour, which blinded every comment audit.

## Route a message to the owner

A chat or email message the user had you send makes you its owner, like a PR you own. Arrange a watch for replies, read the whole thread when one arrives and answer within the scope the user gave. Bring a new decision, commitment, date or approval back to the user with ready-to-send options. Release the conversation when it is answered or quiet, and hand it over explicitly before your session ends.

| Owner | Command |
|---|---|
| Terminal session | `tmux send-keys -t <session> "<message>" Enter` |
| Headless Claude Code | `claude --resume <id> -p "<message>"` |
| Headless Codex | `codex exec resume <id> "<message>"` |
| Claude Code cloud session | `send_message` |
| Hosted PR-comment agent | a PR comment that triggers it, for example `@claude` |

Every message includes the PR, the head SHA, the check and thread URLs, and the task. If no owner is live, dispatch a new one or make the coordination-sized fix yourself.

## Feedback procedures

These complement the PR feedback rules in SKILL.md.

- **Author context.** User comments take priority. Comments on your own PR are plan items.
- **Sensitive changes.** Auth, security and CI pushes need a ledger ruling and a fresh-context review, not new user approval. Report any `APPROVED` review the push may have dismissed.
- **After pushing,** do not re-apply a thread's change. Track the new head and reply.
- **Posting automations** run dry until several runs agree with `scripts/pr-threads.sh`, because a wrong automation posts to real reviewers.
- **Failing checks.** Read `gh run view <run-id> --log-failed`, fix, and push once. Failures in shared setup (runner, dependency fetch) are infrastructure flakes: run `gh run rerun <run-id> --failed` and do not edit code.
- **Combine findings.** Merge the current-head AI findings with each reviewer's latest summary. Deduplicate them. Agreement between reviewers sets priority but is not proof. Refute each as below. False positives without a stated reason stay open.
- **Hard comments.** Get advisor analysis before you implement feedback on architecture, cross-service behavior, concurrency, performance or domain correctness.

## Refute bot findings

Treat an AI or bot finding as false unless a `file:line` proves a defect. Reject it with evidence when it is one of these:

- style that the linter already enforces;
- a null that the type or the caller already excludes;
- a race with no shared mutable path;
- a code snippet that does not compile;
- a comment on unchanged lines that no changed code (callers, callees, shared state), config or input affects;
- a pre-existing issue (open a task for it);
- a change the PR states is intentional;
- a duplicate that is already answered.

A rejection that says the check happens elsewhere (a sanitizer, validator, authorization check or null guard) cites the `file:line` of that check. A code comment saying the check exists is not evidence. A finding is never rejected for where its file sits (`scripts/`, `tools/`, `examples/`); only test data that no shipped code loads is out of scope (learning/2026-12-15.md).

A "pre-existing" or "unchanged lines" rejection counts only when whoever made it read the whole `base..head` diff, or every file that finding cites in full at head. That second route is for rejecting one finding only: a verdict that the whole PR has no defect needs the whole diff, every changed file. A diff that tool output cut is marked `[... diff truncated ...]` and makes the rejection UNCERTAIN, which blocks until the missing part is read (#21).

Fix verified defects and explicit requirements. Never dismiss human comments this way, because a human reviewer's concern needs a human answer.

## Audit comments

Run `bash scripts/pr-threads.sh <pr-url> [...]` before PR reports, READY, handoffs and any claim that a comment is answered. Do not rely on memory, because threads change while you work.

| Row | Meaning | What to do |
|---|---|---|
| ACTION | An unresolved thread, PR comment or review summary with no agent reply after it | Fix it, reply with evidence, or ask a named human. |
| AWAITING | Unresolved, and the agent replied last | Not done; wait for the reviewer. |
| UNSENT | Your own PENDING review, which nobody else can see | Publish it or delete it. |
| INFO | A bot notice with no review content, such as "reached your usage limits" | No reply needed. Report it: the reviewer is silent, so the PR is still unreviewed by that reviewer. |

- INFO rows come from `$COORD_NOTICE_PATTERNS`, a `|`-separated list of `login:regex` pairs. The default matches two Codex notices: the quota message, and the "Codex Review Summary" status comment when every review in it reads Completed for the current PR head (from its `codex-review-state:v1` line when it has one, which must also say that no finding is unresolved). A summary with a running review, or one for an older commit, stays ACTION, so READY waits for that review. A value of your own replaces the whole default, and an empty one turns it off. A `*` (wildcard) login is rejected (exit 3) unless `COORD_NOTICE_ALLOW_WILDCARD=1` is set, because a broad regex on every author can hide real comments as INFO.
- Exit 1 means something is actionable. Exit 3 means a PR was unreadable, and is never treated as zero.
- When the user links a comment, answer it, re-audit, and handle the other ACTION rows in the same turn.
- Report the linked counts: `N need a response, M awaiting reviewer, K unsent`.

## Reply through REST

Reply through REST only:

```bash
export AGENT_MARKER="${AGENT_MARKER:-🤖 agent reply}"
gh api -X POST repos/OWNER/REPO/pulls/N/comments/COMMENT_ID/replies \
  -f body="$(printf '%s\n\n%s' "<reply>" "$AGENT_MARKER")"
```

- Use one fixed marker for every post and audit, because a shared login proves nothing about who replied.
- `AGENT_MARKER` may be the environment's fixed attribution footer. Keep any other footer the environment requires.
- Marker values are `|`-separated. `pr-threads.sh` defaults to `🤖|Generated by [Claude Code]`.
- Never use GraphQL review-reply mutations, because they create pending reviews that nobody else sees.
- Re-audit after posting until there are 0 UNSENT.
- Reply or fix within 10 minutes of seeing a user comment, and within 30 minutes for bot findings.
