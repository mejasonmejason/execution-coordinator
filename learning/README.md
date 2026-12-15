# Learning loop

The daily learning loop (automation A7 in `references/automations.md`) writes one report here per run, opens a PR with it, and emails it. `state.json` lists the findings already reported, so each is reported once. A finding's key is `url@date#entry`: the date of the item itself and its own id within the page, because one changelog page and day can hold a whole release. The id comes from the anchor the scout copies verbatim from the source (the changelog line, a commit sha, a heading anchor, a post id), so rewording does not make an item new; only with no anchor does it fall back to the entry name. The id is a readable prefix plus a hash of the whole normalized anchor, so distinct entries never share one. Two findings of one source with one key get a `~hash` suffix from their own content and are listed in `key_collisions`. An undated item uses `undated` as its date and matches the same item with a date, either way round. Older `url@date` keys still count as seen, and a plain URL is permanently seen. Pass `seen` to `workflows/learning-loop.js` as `args.seen`, and append the `seen_keys` it returns. `state.json` also keeps the last run's `automation_health` (scheduled task health); pass it back as `args.prev_health`, so a trigger that is no longer listed reads as unverified and a second failure is marked `failed_twice`.

A report never changes the skill by itself. Proposals become PRs or issues, and a rule change merges only with an eval that shows no regression.

| Date | Headline |
|---|---|
| [2026-11-29](2026-11-29.md) | Prompts to loops to graphs. Workflows are Anthropic's graph primitive. The skill gains an automation kit and this loop. |
| [2026-11-29 (daily)](2026-11-29-daily.md) | Claude Code Projects threads run no repo hooks, so the merge gate is absent there. First scheduled run; push blocked (repo not in the task's sources). |
| [2026-12-07](2026-12-07.md) | Issue #1 (stale READY verdicts) still outranks upstream news; Claude Code 2.1.334–2.1.337 add an Interrupt hook, background skills, cron scheduled tasks and REVIEW.md. 8 issues opened. |
| [2026-12-08](2026-12-08.md) | The loop's url@date key folds a whole changelog release into one finding (19 verified → 8 reported). Claude Code 2.1.339: worktrees were removed while in use, and unattended runs can stall at permission prompts. |
| [2026-12-09](2026-12-09.md) | Claude Approvals shows a wait for a person as an "Action required" check, so `ready.sh` labels a human gate as CI. Claude Code 2.1.340: archiving an idle cloud session can kill its background work. |
