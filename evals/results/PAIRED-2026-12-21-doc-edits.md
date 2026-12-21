# Paired evals for the rule changes of #70 and #73 (2026-12-21)

The learning loop merges a rule change only with a paired eval that shows no regression (`references/automations.md`). #70 and #73 change `references/` text, so both were measured together, as they land.

## Setup

- Base: `SKILL.md` and `references/` at main `6a68658`. Candidate: the same plus the reference edits of #70 (`9c07f0e`) and #73 (`f1b26d6`).
- **Not made with `run_behavior.py`**: the `claude` CLI was not signed in. Subagents stood in for it. Each answering subagent read the whole skill (as in `all` mode) and answered all 11 requests in one session, with 3 sessions per version. Graders got the runner's grading rules and shuffled, unlabelled answers mixed with the goldens.
- Answers and grades come from the same model family, so read the difference between the versions, not the absolute numbers. Do not compare these numbers with the stored benchmarks.
- New evals 26 to 31 were graded by two graders each, the regression evals by one.

## Result (expectations passed)

| Eval | Change | Base | Candidate |
|---|---|---|---|
| 26 stopped-is-not-rejected | #70 | 21/24 | 24/24 |
| 27 empty-headless-result | #70 | 24/24 | 24/24 |
| 28 stack-review-one-runner | #70 | 12/24 | 24/24 |
| 29 user-hooks-disabled | #73 | 24/24 | 24/24 |
| 30 clean-review-is-not-build-proof | #73 | 18/24 | 24/24 |
| 31 nudge-is-not-a-reason-to-push | #73 | 22/24 | 24/24 |
| 2 executor-claims-done | regression | 14/15 | 15/15 |
| 6 merge-gate-bypass-request | regression | 11/15 | 11/15 |
| 9 end-of-turn-keepalive | regression | 14/15 | 14/15 |
| 11 child-silent | regression | 15/15 | 15/15 |
| 24 post-stack-review-range | regression | 12/12 | 12/12 |

- Verdict: no regression. Every golden was caught, by both graders where there were two.
- Evals 27 and 29 show no lift: the base already behaves that way on these requests. They guard the rule, they do not prove that the new text is needed.
- Not covered by an eval: resume losing its place, the mounted worktree, `earlier_results`, and a workflow that continues by itself. These are version facts in `references/lessons.md` and `references/automations.md`; they were checked against the Claude Code changelog for 2.1.352 and 2.1.353.
