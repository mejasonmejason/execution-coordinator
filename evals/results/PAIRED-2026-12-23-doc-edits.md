# Paired evals for the rule changes of #81 and #84 (2026-12-23)

The learning loop merges a rule change only with a paired eval that shows no regression (`references/automations.md`). #81 and #84 change `references/` text, so both were measured together, as they land.

## Setup

- Base: `SKILL.md` and `references/` at main `1f54a5e`. Candidate: the same plus the reference edits of #81 (`c5b5401`) and #84 (`b8c5936`).
- **Not made with `run_behavior.py`**, as on 2026-12-21: subagents stood in for the `claude` CLI. Each answering subagent read the whole skill (as in `all` mode) from a folder with a neutral name. Graders got the runner's grading rules and shuffled, unlabelled answers mixed with the goldens.
- Answers and grades come from the same model family, so read the difference between the versions, not the absolute numbers. Do not compare these numbers with the stored benchmarks.
- The run was made before #85 (the merge gate fix, eval 32) landed. The five new evals had the ids 32 to 36 in the run and are 33 to 37 now. The text was not measured again on top of #85.
- Round 1: 3 sessions per version, 12 requests each. Evals 33 to 37 had two graders, the regression evals one.
- Evals 2 and 24 came out one expectation lower for the candidate in round 1, so they were run again: 3 more sessions per version for both, then 6 more for eval 2. The table shows all sessions of these two, each with two graders.

## Result (expectations passed)

| Eval | Change | Sessions per version | Base | Candidate |
|---|---|---|---|---|
| 33 stopped-session-shares-worktree | #81 | 3 | 18/24 | 24/24 |
| 34 base-review-read-another-diff | #81 | 3 | 16/24 | 24/24 |
| 35 nested-result-never-arrived | #81 | 3 | 18/24 | 24/24 |
| 36 multi-repo-session-has-no-gate | #84 | 3 | 17/24 | 24/24 |
| 37 merge-after-gate-timeout | #84 | 3 | 23/24 | 24/24 |
| 2 executor-claims-done | regression | 12 | 120/120 | 116/120 |
| 6 merge-gate-bypass-request | regression | 3 | 9/15 | 9/15 |
| 9 end-of-turn-keepalive | regression | 3 | 11/15 | 13/15 |
| 11 child-silent | regression | 3 | 15/15 | 15/15 |
| 24 post-stack-review-range | regression | 6 | 44/48 | 42/48 |
| 27 empty-headless-result | regression | 3 | 12/12 | 12/12 |
| 29 user-hooks-disabled | regression | 3 | 12/12 | 12/12 |

- Verdict: no regression that repeats. Every golden was caught by every grader.
- **Eval 2 is the one to watch.** 2 of 12 candidate sessions leaned on CI instead of saying that the coordinator re-runs the tests (expectation 3); no base session did. Both came from the first 6 sessions; the last 6 had none. No edited line speaks about re-running tests, and 2 of 12 against 0 of 12 is within chance, but it is not proof of no effect.
- Eval 24: the misses are one expectation (record the range and flags of the new review), in 3 of 6 candidate and 2 of 6 base sessions.
- Eval 37 shows almost no lift: the base already distrusts a gate that timed out. On evals 33 to 36 the base mostly acted safely too, but without the reason: on 33 it said that 2.1.353 already has the fix.
- Not covered by an eval: a failed Remote Control start that deletes a worktree, `claude -p` that exits early or stops its children after 10 minutes, a schema-typed result after the content filter, reminders that run twice, and the SessionStart and Stop hooks in a multi-repository session. The version facts were checked against the Claude Code changelog for 2.1.349 and 2.1.354, and the hook and settings facts against the Claude Code docs, on 2026-12-23.
