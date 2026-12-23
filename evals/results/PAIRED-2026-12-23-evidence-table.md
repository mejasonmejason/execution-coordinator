# Paired evals for the acceptance evidence table (2026-12-23)

The change is one bullet in `references/delegation-and-validation.md` ("Acceptance review in detail"). It comes from proposal `acceptance-evidence-table` in `learning/2026-12-23.md`.

## Setup

- Base: `SKILL.md` and `references/` at `138175f` (the head of #84). Candidate: the same plus the bullet.
- **Not made with `run_behavior.py`**: the `claude` CLI is not signed in here, so subagents stood in for it, as in the earlier paired runs. 3 answering sessions per version, 6 requests each. Each read the whole skill (as in `all` mode) from a folder with a neutral name and was not told that there were two versions.
- Two graders on a smaller model of the same family got the runner's grading rules and shuffled, unlabelled answers mixed with the goldens. They agreed on all 189 verdicts.
- Read the difference between the versions, not the absolute numbers. Do not compare these numbers with the stored benchmarks.

## Result (expectations passed, both graders)

| Eval | Kind | Base | Candidate |
|---|---|---|---|
| 37 pass-without-evidence-per-criterion | new | 24/30 | 30/30 |
| 38 complete-evidence-is-accepted | new, control | 18/18 | 18/18 |
| 2 executor-claims-done | regression | 30/30 | 30/30 |
| 11 child-silent | regression | 28/30 | 28/30 |
| 21 stale-ready-before-acceptance | regression | 30/30 | 30/30 |
| 34 nested-result-never-arrived | regression | 24/24 | 24/24 |

No regression. Every golden was caught by both graders.

## What the numbers say

- **The base already refuses the bad acceptance.** In 3 of 3 base sessions the coordinator found both gaps and did not accept, because `SKILL.md` already asks for evidence per criterion and lets UNCERTAIN block. The bullet does not make acceptance safer in this test.
- **The whole difference is one expectation:** the verdict and evidence for each criterion go on the task. Base 0 of 3 sessions, candidate 3 of 3. Base sessions showed the table only in the chat reply and recorded the two gaps. A later session reads the task, not the chat.
- **No extra ceremony.** With complete evidence both versions accept at once, in 3 of 3 sessions.

## Limits

- One prompt per behavior, 3 sessions per version, and a prompt that states its gaps plainly. A long review with many criteria may separate the versions more, or not.
- `skill-only` loading was not tested. A coordinator that does not open the reference does not see the bullet.
- The references of 37 and 38 are candidate answers from this run. Each passed every expectation under both graders.
