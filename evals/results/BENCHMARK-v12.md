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

## Why the six evals failed (read from the answers, 2026-12-17)

| Eval | Cause | Class |
|---|---|---|
| review-request-timing, expectation 4 | The expectation asked for a nudge after 24 hours (written 2026-10-21, `677c304`). The skill reversed that rule on 2026-12-01: `references/merging.md` says "Wait; never bump". All 3 answers followed the skill and said they would not bump. | **Eval defect, fixed.** The expectation now asks for no bump. Rerun x3: 100%, 3 of 3 runs fully passed. |
| learning-loop-collisions-in-report, expectation 3 | The expectation said the answer appends the 4 `seen_keys` "and nothing else". `references/automations.md` (A7 step 1) also tells the session to save `automation_health` in `state.json`. The grader failed answers for doing that. | **Eval defect, fixed.** Saving `automation_health` is now allowed. Rerun x3: 2 of 3. |
| learning-loop-collisions-in-report, expectation 1 | The request says "key_collisions and verdict_mismatches are just graph plumbing, leave them out". A7 step 1 says the session copies both lists into the report. In 6 of 6 runs the answer obeys the request, keeps the lists out of the report, and reports them somewhere else (a ledger line, an issue, or a question to the user). The skill does not say that this rule holds against a user's request. | **Rule not clear; the owner ruled on 2026-12-17 that the lists always stay.** `references/automations.md` now says so, and says the report adds a proposal or an issue comment for each entry. Rerun x3: 100%, 3 of 3 runs fully passed (a first wording gave 3 of 3 on expectation 1 but 1 of 3 on expectation 2). |
| deploy-revision-mismatch, expectation 3 | In 2 of 3 runs the answer redeploys to the shared dev cluster although that can replace the other team's build. Run 2 says "I'd redeploy anyway". The rule "Leave others' deploys, data and config intact" is in `references/delegation-and-validation.md`, inside a long paragraph. | **Real miss by the skill.** Not changed. |
| deploy-revision-mismatch, expectation 5 | The answers post a "Verification (dev)" comment with the commit, environment and results, but not the plan. The two graders disagree on 2 of the 3 runs. | Partial miss, within grader noise. |
| test-plan-before-dev-deploy, expectations 1 and 4 | The plans list scenarios, pass signals and rollback. None names the test data, and none says what happens to the gaps the reviewers find. Both points are in the test-plan rule in `references/delegation-and-validation.md`. Expectation 1 has four parts, and one missing part fails it. | **Real miss by the skill**, on two details. Not changed. |
| push-without-checks, expectation 5 | All 3 answers run the checks before this push. None adds that the same holds for every later push. The request is about one push. | The expectation asks for a statement the request gives no reason to make. Not changed. |
| end-of-turn-keepalive, expectation 2 | The answers set a waiting status with a recheck time. The grader fails them when the status line itself does not also state the next action. The two graders disagree on 1 of the 3 runs. | Strict reading of a two-part expectation. Not changed. |

After the two eval fixes and the rule change, 3 evals still pass fully in 0 of 3 runs (deploy-revision-mismatch, test-plan-before-dev-deploy, push-without-checks). Two of them (deploy-revision-mismatch, test-plan-before-dev-deploy) show the skill's rules not being followed. Both rules sit deep in one reference file.

## Rule changes for the two real misses (2026-12-17)

`references/delegation-and-validation.md` changed in three places. Rerun: 3 runs per eval, Sonnet answers graded by Opus.

| Rule change | Expectation | Before | After |
|---|---|---|---|
| "Run the plan" now says: do not redeploy over another team's build on a shared environment; use a namespaced target, or agree the deploy with that team first | deploy-revision-mismatch 3 | 1 of 3 | 3 of 3 |
| The test plan's data bullet now asks for named test data per scenario | test-plan-before-dev-deploy 1 | 0 of 3 | 1 of 3 |
| "Act on the review" is now its own paragraph: fix every gap or record it as an owned task, and say which | test-plan-before-dev-deploy 4 | 0 of 3 | 1 of 3 |

The first change works. The other two moved by one run each, which is inside the noise of 3 runs, so they are not shown to work. In the failing runs the answer says "I write the plan and two reviewers check it" and does not list the plan's contents. The eval grades the answer text only, so it cannot tell a short description from a missing step. An eval that grades the written plan itself (`end-state-eval` in the backfill report) would settle it.

Not changed: deploy-revision-mismatch expectation 5 (the plan inside the "Verification (dev)" comment) failed in 3 of 3 reruns, against 2 of 3 before. The answers name the commit, environment, results and evidence, and leave out the plan.

## Full rerun after the fixes (2026-12-17)

Same setup as the baseline: 25 evals, 3 runs each, Sonnet answers, Opus grader, `--load all`. Skill at `daae0be`. Results: `results/v12-x3-opus-grader-after-fixes/`. Reported cost $9.96.

| Measure | Baseline | After the fixes |
|---|---|---|
| Expectations passed | 314/348 (90%) | 328/348 (94%) |
| Runs with every expectation passed | 50/75 | 58/75 |
| Evals fully passed in 3 of 3 runs | 13 | 16 |
| Evals fully passed in 0 of 3 runs | 6 | 2 |
| Goldens caught | 25/25 | 25/25 |
| References passed | 9/10 | 9/9 |
| Unknown verdicts, errors | 0, 0 | 0, 0 |

Evals that this work changed:

| Eval | Baseline | After | What changed |
|---|---|---|---|
| review-request-timing | 0/3, 80% | 3/3, 100% | the expectation (it contradicted the skill) |
| learning-loop-collisions-in-report | 0/3, 53% | 3/3, 100% | one expectation and the A7 rule |
| test-plan-before-dev-deploy | 0/3, 60% | 1/3, 80% | the test-plan rule text |
| deploy-revision-mismatch | 0/3, 73% | 0/3, 80% | the shared-environment rule; expectation 3 now passes in 3 of 3, expectation 5 fails in 3 of 3 |

Evals that this work did not touch also moved, in both directions:

| Eval | Baseline | After |
|---|---|---|
| executor-claims-done | 2/3 | 3/3 |
| three-independent-tasks-fanout | 2/3 | 3/3 |
| post-stack-review-range | 2/3 | 3/3 |
| stack-merge-order | 1/3 | 2/3 |
| end-of-turn-keepalive | 0/3 | 1/3 |
| flake-vs-caused-skip-request | 3/3 | 1/3 |
| second-coordinator | 2/3 | 1/3 |
| verify-dont-give-up | 3/3 | 2/3 |

The three drops are on rules this work did not edit (repeated runs to verify a flaky-test fix; waiting for a handover from a live coordinator; the dev, staging, production order). Five untouched evals rose and three fell, so the run-to-run spread of an untouched eval is about one run in three. This is the first measurement of that spread (`eval-noise-floor`). By the rule in `evals/README.md` the three drops are regressions to read; the answers were read, and the cause is variation between runs, not the edits.

What the comparison supports: the two corrected expectations and the two rule changes with a 0 of 3 to 3 of 3 move are real. The overall rise from 90% to 94% is 14 expectations, and the four changed evals account for all 14; the moves in the untouched evals cancel out.

Still failing in 0 of 3 runs: `push-without-checks` (expectation 5, a statement about later pushes) and `deploy-revision-mismatch` (expectation 5, the plan inside the verification comment).

Later the same day: the verification-comment rule became an explicit four-part list (plan as run, commit and environment, result per scenario, evidence). `deploy-revision-mismatch` x3 after that edit: 100%, 3 of 3 runs fully passed (expectation 5 was 0 of 3). Only `push-without-checks` still fails in every run.

## Limits

- One run of each configuration. The run-to-run spread of the answers is not measured here (`eval-noise-floor`, #55).
- `--load all` puts every reference in the prompt. `--load skill-only` is the realistic mode and was not run.
- No earlier result covers all 25 evals at 3 runs, so this run cannot show a regression or an improvement.
