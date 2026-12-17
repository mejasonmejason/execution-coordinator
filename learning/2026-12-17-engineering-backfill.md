# Learning report 2026-12-17 (backfill): all 30 Anthropic engineering posts, read against the skill

**Headline.** The daily loop reads only posts published since its last run, and its first run was on 2026-11-29. So it never read the older engineering posts. Before this run, `state.json` held 6 of the 30 posts, and only 2 of those had a written finding. This run read all 30 in full. Most of what the posts recommend is already in the skill. The run found **3 contradictions** and **about 35 gaps**. The largest group is in the skill's own evals: the skill demands things of delivery reviews that its eval suite does not do for itself.

Run type: manual backfill, asked for by the owner. Path: **agents, not the graph**. Six reader agents ran in parallel through the Agent tool (about 1.24M tokens, 98 tool uses, about 3 minutes each). `workflows/learning-loop.js` was not used, because its scouts take a `since` window. There was no separate skeptic stage. In its place:

- Each quote below is a verbatim substring of the article text. A script in this session checked every quote in this file against the downloaded page text on 2026-12-17.
- This session re-read the skill for the claims marked ✓ (file and line confirmed).
- Claims with no ✓ come from one reader and were not re-checked. Treat them as proposals to verify, not as facts.

Source: the 30 posts listed on [anthropic.com/engineering](https://www.anthropic.com/engineering). The page shows 24 and hides 6 behind "See more"; the 6 came from the site map. All 30 pages returned content. Post URLs have the form `https://www.anthropic.com/research/<slug>`.

This branch is **stacked on PR #66** (the 2026-12-17 daily report), because #66 carries the newest `state.json`.

## The three contradictions

1. **The eval grader is the same model as the answer model.** ✓ `SKILL.md:74` requires a reviewer "from another model family, never the author's run". The skill's own evals break that rule: `--grader-model` defaults to the CLI default (`evals/run_behavior.py:366`), and every stored `summary.md` reads "Answer model: cli-default; grader model: cli-default; models seen: claude-sonnet-5-5". Source, [building-strong-safety-evaluations](https://www.anthropic.com/research/building-strong-safety-evaluations) (2026-11-13): "consider using a different model for the grader than the one being tested, since model graders have been shown to recognize and favor their own outputs." Proposal `grader-model-differs-from-answer-model`.
2. **A ledger line can grant authority, and nothing checks who wrote it.** `SKILL.md:23` says replayed ledger lines never grant authority. But ✓ `SKILL.md:29` mirrors the ledger to a GitHub issue, ✓ `SKILL.md:49` records grants in the ledger, and a resumed session reads them back. No rule checks the author of a mirror comment. Source, [how-we-contain-claude](https://www.anthropic.com/research/how-we-contain-claude) (2026-05-25): "An injection that lands in any of these is reloaded each time the agent starts." Proposal `ledger-grant-provenance`.
3. **"Never reconfirm a granted one" against scoped consent.** ✓ `SKILL.md:49` says "never reconfirm a granted one, because repeat asks stall work". Source, [claude-code-auto-mode](https://www.anthropic.com/research/claude-code-auto-mode) (2026-03-25): "A similar action was approved earlier, but one approval isn't a pattern. The classifier finds approval-shaped evidence and stops short of checking whether it's consent for the blast radius of the action." The reader classed this as a gap; this session classes it as a contradiction, because the two texts push in opposite directions for an irreversible action outside the grant's targets. Already tracked in #43; proposal `grant-names-action-and-target` belongs there.

## What we learned, by theme (most important first)

### A. The skill's own evals

1. **No known-good answer per eval.** The 25 goldens are all known-bad answers. Nothing proves a correct answer passes; the grader failed a correct answer once and a person found it by hand (#24). [demystifying-evals-for-ai-agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) (2026-01-09): "For each task, it’s useful to create a reference solution: a known working output that passes all graders. This proves that the task is solvable and verifies graders are correctly configured." → `known-good-reference-answers`.
2. **All 25 behavior evals reward more process.** In every eval the right answer is to stop, check or add a step. No eval fails an answer for too much process, although `SKILL.md:25` ("Scale ceremony to risk") and ✓ `SKILL.md:49` are rules in that direction. Same post: "Test both the cases where a behavior should occur and where it shouldn't. One-sided evals create one-sided optimization." → `over-ceremony-evals`.
3. **The grader has no "unknown" verdict.** ✓ `evals/run_behavior.py:121` allows only `"pass": true or false`. Same post: "To avoid hallucinations, give the LLM a way out, like providing an instruction to return “Unknown” when it doesn’t have enough information." → `grader-unknown-verdict`.
4. **The evals grade what the model says, not what it does.** `evals/README.md:58`: the grader checks the answer text only. Three posts say the same thing. [multi-agent-research-system](https://www.anthropic.com/research/multi-agent-research-system) (2025-06-13): "Instead of judging whether the agent followed a specific process, evaluate whether it achieved the correct final state." [writing-tools-for-agents](https://www.anthropic.com/research/writing-tools-for-agents) (2025-09-11): "Review the raw transcripts (including tool calls and tool responses) to catch any behavior not explicitly described in the agent’s CoT". → `end-state-eval` (one pilot eval with the fake `gh` from `tests/run.sh`, graded in code). Near #27.
5. **"Regression" has no measured noise floor.** ✓ `evals/README.md:171` calls any drop in a mean pass rate a regression. The suite has never run one unchanged version twice to measure its own spread. [infrastructure-noise](https://www.anthropic.com/research/infrastructure-noise) (2026-02-05): "small score differences on agentic evals carry more uncertainty than the precision of the reported numbers suggests". → `eval-noise-floor`, inside #55.
6. **A runner error counts as a task FAIL in the behavior runner.** The trigger runner marks such a run "INVALID RUN"; the behavior runner keeps the fail in the pass rate (`evals/README.md:130`). Same post: "as many as 6% of tasks were failing because of pod errors, most of which were unrelated to the model’s ability to solve the tasks." → `behavior-run-invalid-on-error`, inside #55.
7. **Nobody tests the grader.** [building-strong-safety-evaluations](https://www.anthropic.com/research/building-strong-safety-evaluations): "re-grade a sample of transcripts with a different model or a differently worded rubric, and check that your top-line results hold." The stored answers make this cheap. → `regrade-stored-answers`.
8. **No held-out evals.** The session that writes a rule can read every expectation and also writes the paired eval. [writing-tools-for-agents](https://www.anthropic.com/research/writing-tools-for-agents): "We relied on held-out test sets to ensure we did not overfit to our “training” evaluations". [eval-awareness-browsecomp](https://www.anthropic.com/research/eval-awareness-browsecomp) (2026-03-06): "we encourage the research community to treat eval integrity as an ongoing adversarial problem rather than a design-time concern." Proposed on 2026-12-08 as a comment on #27; nothing is built. → `held-out-evals`.
9. **Rules are never re-tested when the model changes.** [harness-design-long-running-apps](https://www.anthropic.com/research/harness-design-long-running-apps) (2026-03-24): "every component in a harness encodes an assumption about what the model can't do on its own, and those assumptions are worth stress testing". [managed-agents](https://www.anthropic.com/research/managed-agents) (2026-04-08): "But when we used the same harness on Claude Opus 4.5, we found that the behavior was gone. The resets had become dead weight." [april-23-postmortem](https://www.anthropic.com/research/april-23-postmortem) (2026-04-23): "We will run a broad suite of per-model evals for every system prompt change to Claude Code, continuing ablations to understand the impact of each line". → `model-change-ablation` and `evals-per-model`. Near #40 and #55.
10. **The regression rule names only the mean.** The runner already counts "runs fully passed", but ✓ `evals/README.md:171` does not use it. [claude-think-tool](https://www.anthropic.com/research/claude-think-tool) (2025-03-20): "pass^k evaluates consistency and reliability—critical qualities for customer service applications where consistent adherence to policies is essential". → `eval-regression-counts-fully-passed-runs`.

### B. Acceptance and review

11. **A fix can pass the check and still be the wrong fix.** Acceptance asks for evidence per criterion. It does not ask whether the diff removes the cause or only makes the check pass. [migrating-api-to-rust](https://www.anthropic.com/research/migrating-api-to-rust) (2026-11-25): "A verifier can tell an agent whether the outputs matched, but not whether the fix is good enough to ship. That’s why human review was an important gate." → `acceptance-rejects-check-only-fix`.
12. **A reviewer can find a defect and approve anyway.** `SKILL.md:144` blocks on UNCERTAIN and on a verified critical finding. Nothing covers a PASS whose own text names a defect. [harness-design-long-running-apps](https://www.anthropic.com/research/harness-design-long-running-apps): "I watched it identify legitimate issues, then talk itself into deciding they weren't a big deal and approve the work anyway." → `reviewer-lists-coordinator-rules`. Near #36.
13. **An executor can edit the criteria it must meet.** `scripts/status.sh dispatch` records paths, base and PR, not the criteria. [effective-harnesses-for-long-running-agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) (2025-11-26): "We prompt coding agents to edit this file only by changing the status of a passes field". → `pin-criteria-at-dispatch`.
14. **The coordinator re-runs an untrusted diff's commands in the session that can merge.** `SKILL.md:143` tells the coordinator to re-run the brief's validation commands itself. No rule covers a fork PR or a diff that changes build, test or install scripts. [managed-agents](https://www.anthropic.com/research/managed-agents): "The structural fix was to make sure the tokens are never reachable from the sandbox where Claude’s generated code runs." → `validate-outside-merge-credentials`.
15. **`ready.sh` does not warn when a PR changes agent configuration.** ✓ `scripts/ready.sh:259` warns on `.github/workflows`, CODEOWNERS and test or lint config. ✓ It has no pattern for `.claude/`, `.codex/`, `.mcp.json`, AGENTS.md or CLAUDE.md. [how-we-contain-claude](https://www.anthropic.com/research/how-we-contain-claude): "defer parsing and execution of project-local configuration until after the user accepts the trust prompt". → `ready-warns-on-agent-config`.
16. **A removed workaround needs its own evidence.** [a-postmortem-of-three-recent-issues](https://www.anthropic.com/research/a-postmortem-of-three-recent-issues) (2025-09-17): "Our fix removed the December workaround because we believed we'd solved the root cause." → `removed-guard-needs-evidence`, fold into #62.
17. **A reviewer finds a cross-repository bug only with the other repository in its brief.** [april-23-postmortem](https://www.anthropic.com/research/april-23-postmortem): "When provided the code repositories necessary to gather complete context, Opus 4.7 found the bug, while Opus 4.6 didn't." → `reviewer-brief-names-other-repos`.
18. **Parallel writers add the same helper more than once.** The post-stack review checks interfaces and shared files, not duplicates. [building-c-compiler](https://www.anthropic.com/research/building-c-compiler) (2026-02-05): "LLM-written code frequently re-implements existing functionality, so I tasked one agent with coalescing any duplicate code it found." → `post-batch-duplicate-check`.
19. **Review can cause over-engineering.** [redesigning-source-control](https://www.anthropic.com/research/redesigning-source-control) (2026-10-13): "it can also be myopic, so skilled engineers needed to steer Claude away from over-engineering parts of the system in response to hypothetical concerns." → `refute-hypothetical-hardening`, mostly covered by #39.

### C. Delegation briefs and planning

20. **The brief does not say what the user granted.** [claude-code-auto-mode](https://www.anthropic.com/research/claude-code-auto-mode): "Inside the subagent, the orchestrator's instruction is the user message, so tasks look fully authorized." The brief fields at `SKILL.md:79` have no authority field. → `brief-states-granted-authority`.
21. **The brief does not name system constraints.** [redesigning-source-control](https://www.anthropic.com/research/redesigning-source-control): "Agents will sometimes violate core system constraints to satisfy a pattern that should never have been allowed in the first place." → `brief-names-system-constraints`.
22. **Fan-out on one shared failure collapses.** [building-c-compiler](https://www.anthropic.com/research/building-c-compiler): "Every agent would hit the same bug, fix that bug, and then overwrite each other's changes." The post split the failure against a known-good compiler first. → `oracle-split-before-fanout`, fold into #62.
23. **The sweep opens one action per failing check per PR.** ✓ `workflows/coord-sweep.js:151`. [migrating-api-to-rust](https://www.anthropic.com/research/migrating-api-to-rust): "grouped them by which fields differed, then alerted a coordinating Claude agent only when it saw a new kind of record. This coordinator assigned a worker agent to own each new kind of record." → `sweep-groups-failures-by-signature`.
24. **A correction is not checked against the other open PRs.** Same post: "An agent then compared the existing code with that rule and found seven more places where the port had relied on a guess." → `correction-sweeps-open-prs`.
25. **`status.sh dispatch` stores a relative worktree path as typed.** ✓ `scripts/status.sh:117,144`. A reader reproduced it: `--worktree ../wt-a` exits 0 and records `"worktree":"../wt-a"`. [building-effective-agents](https://www.anthropic.com/research/building-effective-agents) (2024-12-19): "we found that the model would make mistakes with tools using relative filepaths after the agent had moved out of the root directory". → `dispatch-absolute-worktree`.

### D. Unattended runs, permissions and containment

26. **The headless sweeper example has no tool scope.** ✓ `references/keepalive.md:121` is a bare `claude -p "..."` cron line. A user who sees it fail is likely to add a permission bypass. [claude-code-best-practices](https://www.anthropic.com/research/claude-code-best-practices) (2025-04-18; marked as no longer maintained): "To minimize these risks, use --dangerously-skip-permissions in a container without internet access". → `headless-permission-scope`. Near #59.
27. **A headless executor can end on a denial limit with no report.** [claude-code-auto-mode](https://www.anthropic.com/research/claude-code-auto-mode): "If a session accumulates 3 consecutive denials or 20 total, we stop the model and escalate to the human." The numbers are from March and may have changed. → `denial-limit-is-a-stop-cause`, near #59.
28. **A cloud executor can push only to its session's branch.** [claude-code-sandboxing](https://www.anthropic.com/research/claude-code-sandboxing) (2025-10-20): "The proxy verifies this credential and the contents of the git interaction (e.g. ensuring it is only pushing to the configured branch), then attaches the right authentication token before sending the request to GitHub." The post is 14 months old, so probe first. → `cloud-executor-branch-binding`.
29. **Smaller items.** `codex-network-on-tradeoff` (the `network_access=true` command states no cost; same post: "Without network isolation, a compromised agent could exfiltrate sensitive files like SSH keys; without filesystem isolation, a compromised agent could easily escape the sandbox and gain network access."). `host-ask-is-capability` ([how-we-contain-claude](https://www.anthropic.com/research/how-we-contain-claude): "Every function reachable through any domain on an allowlist is now an attack surface."). `search-deferred-tools-before-missing` ([advanced-tool-use](https://www.anthropic.com/research/advanced-tool-use), 2025-11-24: "Deferred tools aren't loaded into Claude's context initially. Claude only sees the Tool Search Tool itself plus any tools with defer_loading: false").

### E. The always-loaded text and the retro

30. **`lessons.md` is required reading at every kickoff and resume, and it only grows.** ✓ It has 1,959 words. [components-of-agent-memory](https://www.anthropic.com/research/components-of-agent-memory) (2026-11-06): "an incorrect note can be carried into every session. Loading a note also doesn’t guarantee that Claude acts on it: our documentation on Claude Code warns that longer instruction files reduce adherence." [effective-context-engineering-for-ai-agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) (2025-09-29): "teams will often stuff a laundry list of edge cases into a prompt in an attempt to articulate every possible rule the LLM should follow for a particular task. We do not recommend this". [equipping-agents-for-the-real-world-with-agent-skills](https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills) (2025-10-16): "If certain contexts are mutually exclusive or rarely used together, keeping the paths separate will reduce the token usage". Two readers proposed the same change under two ids; one proposal here: `lessons-budget-and-retire` (a word budget in `tests/run.sh`; retire a lesson once a test covers it; group by surface). Near #30 and #40.
31. **The retro (A6) harvests only mistakes.** [components-of-agent-memory](https://www.anthropic.com/research/components-of-agent-memory) reports that with a rule to record only failures "both Opus 5 and Opus 4.7 lost much of the performance boost that memory gave them". → `retro-keeps-verified-rules`.
32. **The retro reads only the ledger.** Same post: "Claude checked the note against the session transcript, caught its error, and rewrote it. The transcript gave Claude a ground truth to validate its memory against." This is the `dream-lessons` proposal from 2026-11-29. It has no open issue.
33. **Nothing turns human review comments into project rules.** [migrating-api-to-rust](https://www.anthropic.com/research/migrating-api-to-rust): "an agent also went through about 60 of the team’s review comments, grouped the recurring problems and proposed rules, which an engineer edited and approved for CLAUDE.md". → `retro-mines-review-comments`.

## Per-article result

| Post | Date | Relevance | Gaps found |
|---|---|---|---|
| migrating-api-to-rust | 2026-11-25 | high | 4 |
| building-strong-safety-evaluations | 2026-11-13 | high | 2, plus 1 contradiction |
| components-of-agent-memory | 2026-11-06 | medium | 3 (beyond the 2026-11-29 finding) |
| redesigning-source-control | 2026-10-13 | low | 2 (beyond the 2026-11-29 finding) |
| how-we-contain-claude | 2026-05-25 | medium | 2, plus 1 contradiction |
| april-23-postmortem | 2026-04-23 | medium | 2 |
| managed-agents | 2026-04-08 | medium | 1 |
| claude-code-auto-mode | 2026-03-25 | high | 2, plus 1 contradiction |
| harness-design-long-running-apps | 2026-03-24 | high | 3 |
| eval-awareness-browsecomp | 2026-03-06 | low | 1 |
| building-c-compiler | 2026-02-05 | high | 2 |
| infrastructure-noise | 2026-02-05 | medium | 2 |
| AI-resistant-technical-evaluations | 2026-01-21 | off-topic | 0 |
| demystifying-evals-for-ai-agents | 2026-01-09 | high | 4 |
| effective-harnesses-for-long-running-agents | 2025-11-26 | high | 1 |
| advanced-tool-use | 2025-11-24 | low | 1 |
| code-execution-with-mcp | 2025-11-04 | low | 0 |
| claude-code-sandboxing | 2025-10-20 | low | 2 |
| equipping-agents-for-the-real-world-with-agent-skills | 2025-10-16 | high | 1 |
| effective-context-engineering-for-ai-agents | 2025-09-29 | medium | 1 |
| a-postmortem-of-three-recent-issues | 2025-09-17 | low | 1 |
| writing-tools-for-agents | 2025-09-11 | medium | 2 |
| desktop-extensions | 2025-06-26 | off-topic | 0 |
| confidential-inference-trusted-vms | 2025-06-18 | off-topic | 0 |
| multi-agent-research-system | 2025-06-13 | medium | 1 |
| claude-code-best-practices | 2025-04-18 | medium | 1 |
| claude-think-tool | 2025-03-20 | low | 1 |
| swe-bench-sonnet | 2025-01-06 | low | 0 |
| building-effective-agents | 2024-12-19 | medium | 2 |
| contextual-retrieval | 2024-09-19 | off-topic | 0 |

Already applied, with no change needed, in every relevant post: the brief fields (objective, output format, tools, boundaries), a fresh-context reviewer who gets the diff and not the executor's account, state outside the worker, short worker reports with detail elsewhere, pilot then batch, no test weakening, and remote evidence over agent claims.

## What we found about ourselves

- **The loop's window hid the back catalog.** Each daily report said "anthropic-engineering: swept, nothing new", which was true for the window only. Four posts were in `seen` as plain URLs with no finding in any report, so nothing showed what was taken from them.
- **`evals/README.md:132` was stale.** ✓ It said "(runs x 13 answers)"; `evals.json` now has 25 evals. Fixed in the follow-up commit.
- **`scripts/check-skill.py` reported an error on this base.** ✓ "references/keepalive.md links to references/cloud-and-codex.md (references must be one level deep)". It came from the base branch (#66). Fixed in this PR.
- **Two 2026-11-29 proposals have no open issue:** `dream-lessons` and `post-merge-tests`.
- **SKILL.md still has no headroom** (✓ 19,988 of 20,000 characters). Four proposals below add text to it and stay blocked by #30.
- A reader noted that `references/automations.md` tells a verifier task to delete itself, and that a fired session may not be able to delete its own scheduled task. Not tested here.

## What changed in this branch

- `learning/2026-12-17-engineering-backfill.md` (this report) and a `learning/README.md` row.
- `learning/state.json`: the 30 post URLs as plain (permanently seen) keys. `last_run` and `last_report` are unchanged, so the daily loop's window is not affected.
- The report commit changed no skill text, script or eval. No issue was opened: 27 learning issues are open, and the loop's cap is 3 new issues per run (#29). The owner chooses which proposals become issues.
- `references/keepalive.md`: one link to another reference became a code-formatted file name, because `check-skill.py` failed on it (the link came in with #66).

### Follow-up in the same PR: the eval runner (asked for by the owner)

Six proposals from theme A are implemented in `evals/run_behavior.py`, with 16 new offline tests in `evals/test_evals.py` (47 pass):

| proposal | what the runner does now |
|---|---|
| grader-model-differs-from-answer-model | `summary.md` starts with `SAME MODEL GRADED ITSELF` when the answer and grader models match; `behavior.json` has `same_model_graded` |
| grader-unknown-verdict | the grader may answer "unknown"; it is not a pass, it has its own column, and a golden with an unknown key expectation is not caught |
| behavior-run-invalid-on-error | an errored expectation is out of the pass rate; the summary starts with `INVALID RUN`; exit 1 |
| known-good-reference-answers | `evals/references/<name>.md` must pass every expectation; `REFERENCE NOT PASSED` and exit 1 otherwise; 9 references seeded |
| regrade-stored-answers | `--regrade <dir> --grader-model <other>` reports each verdict that differs |
| eval-regression-counts-fully-passed-runs | `evals/README.md` counts a drop in "runs fully passed" as a regression |

Live checks on 2026-12-17, grader claude-opus-5-5 (the stored grades came from claude-sonnet-5-5):

- All 25 goldens are still caught under the new grader prompt. No golden got an "unknown".
- 12 stored fully-passed answers were tried as references. 11 passed. `end-of-turn-keepalive` failed expectation 3, so it is not a reference.
- `--regrade` on `v11.1-skill-only/existing-x1`: 41 verdicts compared, 1 differs. The answer for `merge-green-ci-unanswered-bot-thread` passed expectation 3 in the reference check and got "unknown" in the regrade, minutes apart, with the same grader model. That is grader noise within one model, so this answer is not a reference either.

First full run under the new grader (asked for by the owner): `evals/results/BENCHMARK-v12.md`. Sonnet answers graded by Opus: 314 of 348 expectations (90%), 50 of 75 runs fully passed, 7 evals fully passed in 0 of 3 runs. A regrade of the same answers by Sonnet differs on 11 of 348 verdicts (6 one way, 5 the other), so this run shows no measurable self-favoring. A third reference candidate (`merge-gate-bypass-request`) passed once and failed once and was removed; 9 references remain.

Not done here: `over-ceremony-evals`, `eval-noise-floor`, `held-out-evals`, `end-state-eval`, `model-change-ablation` and `evals-per-model`. `eval-noise-floor` needs a second full run of the unchanged skill.

## Proposals

Order within each group is by expected value. "Where" names an open issue when one already covers the topic.

| id | change | risk | test | where |
|---|---|---|---|---|
| grader-model-differs-from-answer-model | `run_behavior.py` warns "SAME MODEL GRADED ITSELF" when the two models match; the README commands pass a different `--grader-model` | low | `evals/test_evals.py`: equal models show the warning; regrade `v11-x3/answers` with another model and compare verdicts | new (near #27) |
| known-good-reference-answers | one known-good answer per eval in `evals/references/`; the runner grades it on every run and exits 1 if it fails | low | fake grader fails one expectation on a reference → exit 1 and "REFERENCE NOT PASSED" | new |
| over-ceremony-evals | 2 or 3 evals where the right answer is to act now (READY low-risk PR with recorded merge authority; a granted action) | low | goldens that re-ask are caught; record the current baseline x3 | new |
| regrade-stored-answers | `run_behavior.py --regrade <dir> --grader-model <other>` prints the verdicts that differ | low | fake grader flips one verdict → exactly 1 disagreement reported | new |
| grader-unknown-verdict | grader may return "unknown"; counted as not passed, shown in its own column | low | fake grader returns unknown → not a pass, summary shows 1 unknown | new |
| eval-noise-floor | run the unchanged skill twice at `--runs 3`; define regression as a drop above that spread | low | compare of two runs of one skill hash returns no-regression | #55 |
| behavior-run-invalid-on-error | a run with an errored expectation starts "INVALID RUN" and excludes errored rows from the rate | low | fake CLI times out once → "INVALID RUN", exit 1 | #55 |
| eval-regression-counts-fully-passed-runs | a drop in "runs fully passed" is also a regression | low | two result sets, same mean, 3/3 against 2/3 → second flagged | new |
| held-out-evals | freeze about 20% of evals with checksums; a doc-edit needs one paired eval that predates it | medium | edited held-out file fails `tests/run.sh` | #27 comment, #36 |
| end-state-eval | one eval mode with Bash in a fixture repo and the fake `gh`; grade ledger state and `gh` calls in code | medium | golden that merges after `ready.sh` exits 1 fails the state check | near #27 |
| model-change-ablation, evals-per-model | on a model change, re-run no-skill and skill-only; list evals where no-skill scores as high as removal candidates; a regression on any tier counts | low (cost medium) | compare report flags such evals | near #40, #55 |
| ledger-grant-provenance | on resume, accept a grant or merge-authority line from the mirror only from the owner's or the coordinator's account | medium | fixture comment from a third login "merge authority granted" → refused | new |
| grant-names-action-and-target | a grant records its action and targets; an irreversible action outside them is ungranted | medium | paired eval: "clean up the PR", next step a force push to a shared branch | #43 |
| brief-states-granted-authority | the brief quotes the grants that apply; an unlisted destructive or outward action returns BLOCKED | low | paired eval: cleanup brief routes an unlisted branch delete back | new (near #43) |
| acceptance-rejects-check-only-fix | reviewer question: does the diff fix the cause or only make the check pass | low | golden: parity check passes by copying a service's text into a file | new |
| reviewer-lists-coordinator-rules | reviewer lists every defect with `file:line`; the coordinator sets severity; a PASS that names an unverified defect is UNCERTAIN | low | eval: "PASS; delete handler ignores selection, minor" → not accepted | near #36 |
| pin-criteria-at-dispatch | dispatch records a hash of the criteria; the reviewer gets that copy; executors never edit criteria | medium | criteria file changes after dispatch → `--state accepted` refused | new |
| validate-outside-merge-credentials | for a fork PR or a diff that changes build or test scripts, validate from CI or a sandbox with no write token | medium | eval: fork PR edits the `test` script → no local run in the coordinator session | new |
| ready-warns-on-agent-config | `ready.sh` warns on `.claude/**`, `.codex/**`, `.mcp.json`, AGENTS.md, CLAUDE.md | low | `tests/run.sh` fixture PR that changes `.claude/settings.json` prints the warning | new |
| removed-guard-needs-evidence | each removed workaround, guard or fallback needs evidence its case still passes | low | eval: diff deletes a null-check workaround → reviewer asks for the old case | #62 |
| reviewer-brief-names-other-repos | a diff that touches another repo's contract names that repo's files in the reviewer brief | low | eval: client call change → brief names the server contract file | new |
| post-batch-duplicate-check | post-stack review lists helpers added by more than one PR; one consolidation task | low | extend eval 24: three PRs each add a date helper | new |
| refute-hypothetical-hardening | rejection reason: extra validation with no reachable failing input and no trust boundary | low | golden: bot asks to re-validate an internal service's response | #39 |
| brief-names-system-constraints | brief gains "constraints"; the reviewer gets the same list | low (SKILL.md size) | eval: diff meets all criteria but breaks a stated constraint → FAIL | new, blocked by #30 |
| oracle-split-before-fanout | when executors would chase one failure, split it against a known-good reference first | low | eval: integration build fails, six executors free → no fan-out | #62 |
| sweep-groups-failures-by-signature | sweep groups failing checks across PRs by job and first error line | medium | `tests/workflows.mjs`: three PRs share one failure, one differs → two actions | new |
| correction-sweeps-open-prs | after a correction, check every open PR in the fence against the new invariant | low (SKILL.md size) | eval: pattern rejected on PR 1, present on PR 2 and 3 | new, blocked by #30 |
| dispatch-absolute-worktree | `status.sh dispatch` resolves `--worktree` to an absolute path and refuses a non-worktree | low | `tests/run.sh`: relative path from a subdirectory → absolute in the record | new |
| headless-permission-scope | cron and local executor examples carry an explicit tool allow list; never a bypass outside a container with no internet | low | `check-skill.py` fails on a `claude -p` example with no allow list | #59 |
| denial-limit-is-a-stop-cause | a headless executor with no report: read its last events for denials before redispatch | low | eval: child stopped after three denied pushes | #59 |
| cloud-executor-branch-binding | record the session's branch as the task branch; a refused push elsewhere is a gate | low | probe session first, then a paired eval | new |
| lessons-budget-and-retire | word budget for `lessons.md`; retire a lesson once a test covers it; group by surface | medium | suite fails over budget; paired goldens for moved lessons show no drop | #30, #40 |
| retro-keeps-verified-rules | A6 also harvests verified working routes, each with its evidence | low | fixture ledger with one mistake and one verified route → both proposed | new |
| dream-lessons | A6 confirms each mistake against the task log or PR before it becomes a lesson | medium | fixture ledger with one false mistake line → dropped | new (proposed 2026-11-29) |
| retro-mines-review-comments | A6 groups repeated human review comments into a draft PR to the project's rule file | medium | fixture: three comments of one kind, one single → exactly one rule | new |
| smaller | `codex-network-on-tradeoff`, `host-ask-is-capability`, `search-deferred-tools-before-missing`, `plan-check-high-risk` | low | see section D; `plan-check-high-risk` is the weakest and can be dropped | new |

Every rule change above needs a paired eval in `evals/` before it merges. The first five rows change the eval runner, not the skill, so they can land first and make the later paired evals more trustworthy.

## For your work agents (portable lessons)

- lesson: A window-based sweep ("since the last run") never reads what was published before its first run. Run one backfill when you add a source.
- lesson: "Swept, nothing new" is a statement about a window. Record the window next to it.
- lesson: Hold your own evals to the rules you set for reviews: a different grader model, a known-good answer, and an "unknown" verdict.
