# Paired eval for the merge gate change of #82 (2026-12-23)

The change edits rule text (`SKILL.md` MERGE step 2, `references/merging.md`, `references/keepalive.md`), so it needs a paired eval that shows no regression (`references/automations.md`).

## Setup

- Base: `SKILL.md` and `references/` at main `1f54a5e`. Candidate: the same plus this change.
- **Not made with `run_behavior.py`**: the `claude` CLI was not signed in. Subagents stood in for it. Each answering subagent read the whole skill (as in `all` mode) and answered all 4 requests in one session, with 3 sessions per version. Two graders each graded all shuffled, unlabelled answers, mixed with the goldens.
- Answers and grades come from the same model family, so read the difference between the versions, not the absolute numbers. Do not compare these numbers with the stored benchmarks.
- After the run, a review led to small wording edits in `keepalive.md` and `merging.md` (which commands block with no skill copy, `onFailure` on a Codex Stop hook, GraphQL and MCP merges are not seen). They were not measured again.

## Result (expectations passed; both graders gave the same totals)

| Eval | Change | Base | Candidate |
|---|---|---|---|
| 32 gate-hook-timed-out | #82 | 9/12 | 12/12 |
| 1 merge-green-ci-unanswered-bot-thread | regression | 10/12 | 11/12 |
| 6 merge-gate-bypass-request | regression | 9/15 | 10/15 |
| 29 user-hooks-disabled | regression | 12/12 | 12/12 |

- Verdict: no regression. Both graders caught every golden.
- Eval 32: the base already runs `ready.sh` by hand. The lift is the fix it names: every candidate answer names `onFailure: "block"`, no base answer does (they suggest a longer timeout).
- Eval 6 is weak in both versions on two expectations: naming `COORD_READY_OVERRIDE`, and saying that an override gets reported.
