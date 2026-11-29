# Learning loop

The daily learning loop (automation A7 in `references/automations.md`) writes one report here per run, opens a PR with it, and emails it. `state.json` lists the URLs already reported, so each finding is reported once. Pass its `seen` list to `workflows/learning-loop.js` as `args.seen`.

A report never changes the skill by itself. Proposals become PRs or issues, and a rule change merges only with an eval that shows no regression.

| Date | Headline |
|---|---|
| [2026-11-29](2026-11-29.md) | Prompts to loops to graphs. Workflows are Anthropic's graph primitive. The skill gains an automation kit and this loop. |
