I can't log #120 as READY-checked, because it wasn't. The gate only fails closed once it's running. If the hook itself times out, Claude Code goes ahead with the command, and the hook entry we pasted in November doesn't set `onFailure` to change that. So that line means the merge went through with no check. I should have caught the error and told you then.

It may still be fine, but we don't know yet. The ledger entry should be:

> acme/api#120: merged without a READY check. Merge gate timed out, no override logged. After-the-fact review in progress.

**#120, now.** The READY script can't give a proper pass on a PR that's already merged, so I'll check the pieces directly: required checks and approvals on the merged head, unanswered comments, the dev/prod verification, then trunk CI and the deploy. If something's wrong, I'll bring you the finding with a fix or a revert PR.

**#121, after that.** Not the same way:

1. Wait until #120's merge commit is on trunk and trunk CI is green.
2. Run `bash scripts/ready.sh` on #121's current head myself and read the exit code.
3. Only on a pass, merge pinned to that head.
4. Check trunk and the deploy.

**The hook.** I'll find out why it timed out, then propose a change to the entry in `settings.json`: an `onFailure` setting that blocks the command, and a longer timeout if the check is just slow. I'll confirm the exact value in the Claude Code docs and test it with a forced timeout before we trust it. Until then I'll run the check by hand on every merge.

I'll also look through earlier merges for the same error, since that entry has been in place since November.
