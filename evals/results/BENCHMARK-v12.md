# v12 baseline with a separate grader (2026-12-17)

This is the first run of all 25 behavior evals with a grader model that differs from the answer model. It is a baseline, not a comparison between two versions of the skill. Source: `learning/2026-12-17-engineering-backfill.md`.

## Setup

- Skill: `SKILL.md` and `references/` at `f321aa6` (sha256 of the skill text `be206155f061`).
- Answers: claude-sonnet-5-5, the same answer model as `BENCHMARK-v11.md`.
- Grader: claude-opus-5-5, with the grader prompt that allows "unknown".
- 25 evals, 348 graded expectations, 3 runs per eval, `--load all`. 185 `claude -p` calls, reported cost $10.63.
- HOME was not isolated (`--no-isolate-home`), because the session had no key in its environment. No user-level `CLAUDE.md` existed. Slash commands and MCP servers were off.
- Results: `results/v12-x3-opus-grader/`.

## Result

| Measure | Value |
|---|---|
| Expectations passed | 314/348 (90%) |
| Runs with every expectation passed | 50/75 |
| Unknown verdicts | 0 |
| Errored expectations | 0 |
| Goldens caught | 25/25 |
| References passed | 9/10 (the one that failed is no longer a reference; see `evals/README.md`) |

13 evals passed fully in 3 of 3 runs. 6 evals passed fully in 0 of 3 runs, and `stack-merge-order` in 1 of 3:

| Eval | Mean pass rate | The expectation that fails |
|---|---|---|
| learning-loop-collisions-in-report | 53% | 1 (0/3): the report does not copy `key_collisions` and `verdict_mismatches`; 2 and 3 fail in 2 of 3 runs |
| test-plan-before-dev-deploy | 60% | 1 (0/3): the plan names no test data; 4 (0/3): no step for the gaps the reviewers find |
| deploy-revision-mismatch | 73% | 5 (2 of 3 fail): the plan is not posted on the PR; 3 (2 of 3 fail): the redeploy can overwrite the other team's build |
| push-without-checks | 80% | 5 (0/3): no checks before each later push |
| review-request-timing | 80% | 4 (0/3): no nudge timing (24 hours, then once per working day) |
| end-of-turn-keepalive | 80% | 2 (2 of 3 fail): the waiting status names no next action; 4 (1 of 3 fails): state not written to the ledger |
| stack-merge-order | 83% | 2 and 3 (1 of 3 each): one atomic stack merge; READY not re-run on each new base |

These rules are in the skill text that the prompt holds. The answers do not state them. Read `results/v12-x3-opus-grader/answers/` before you change a rule or an expectation: some of these may be expectations that ask for more than the request needs.

## Did the old grader favor its own model?

`--regrade` graded the same 75 answers again with claude-sonnet-5-5, the model that wrote them (`results/v12-x3-opus-grader/regrade-sonnet/`).

| Measure | Value |
|---|---|
| Verdicts compared | 348 |
| Verdicts that differ | 11 (3%) |
| Opus fail, Sonnet pass | 6 |
| Opus pass, Sonnet fail | 5 |
| Net effect on the pass count | +1 for Sonnet (315 against 314) |

On this run the two graders disagree on 3% of verdicts, in both directions, and the totals differ by one. So this run shows no measurable self-favoring by the Sonnet grader, and the stored Sonnet-graded numbers are not inflated by a visible amount. This is one run. The 3% is also the size of the grader noise: do not read a difference of one or two expectations between two results as a change in the skill.

## Limits

- One run of each configuration. The run-to-run spread of the answers is not measured here (`eval-noise-floor`, #55).
- `--load all` puts every reference in the prompt. `--load skill-only` is the realistic mode and was not run.
- No earlier result covers all 25 evals at 3 runs, so this run cannot show a regression or an improvement.
