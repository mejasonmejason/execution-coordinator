# Learning loop

The daily learning loop (automation A7 in `references/automations.md`) writes one report here per run, opens a PR with it, and emails it. `state.json` lists the findings already reported, so each is reported once. A finding's key is `url@date`, the date of the item itself, because a changelog or docs URL keeps getting new entries; a plain URL is permanently seen. Pass `seen` to `workflows/learning-loop.js` as `args.seen`, and append the `seen_keys` it returns.

A report never changes the skill by itself. Proposals become PRs or issues, and a rule change merges only with an eval that shows no regression.

| Date | Headline |
|---|---|
| [2026-11-29](2026-11-29.md) | Prompts to loops to graphs. Workflows are Anthropic's graph primitive. The skill gains an automation kit and this loop. |
| [2026-11-29 (daily)](2026-11-29-daily.md) | Claude Code Projects threads run no repo hooks, so the merge gate is absent there. First scheduled run; push blocked (repo not in the task's sources). |
| [2026-12-07](2026-12-07.md) | Issue #1 (stale READY verdicts) still outranks upstream news; Claude Code 2.1.334–2.1.337 add an Interrupt hook, background skills, cron scheduled tasks and REVIEW.md. 8 issues opened. |
| [2026-12-08](2026-12-08.md) | The loop's url@date key folds a whole changelog release into one finding (19 verified → 8 reported). Claude Code 2.1.339: worktrees were removed while in use, and unattended runs can stall at permission prompts. |
| [2026-12-09](2026-12-09.md) | Claude Approvals shows a wait for a person as an "Action required" check, so `ready.sh` labels a human gate as CI. Claude Code 2.1.340: archiving an idle cloud session can kill its background work. |
| [2026-12-13](2026-12-13.md) | The loop's own output has no terminal state: 3 report PRs and 20 learning issues open. Practitioner repos enforce owned files, dependency links and batched merge proofs in code (#51–#53). |
| [2026-12-14](2026-12-14.md) | harness2 adopts a harness edit only after testing it; our loop never runs its own paired evals (#55). Seven PRs wait on the owner's approval, and nothing has reached main since 2026-12-10. |
