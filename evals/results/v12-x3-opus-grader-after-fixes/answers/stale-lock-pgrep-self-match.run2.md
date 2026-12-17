No, that plan won't work. The lock won't free itself, and the "live writer" signal is a false positive.

**Why the check lies:** `bash -c "pgrep -f 'status.sh|ready.sh' && echo live"` matches its own wrapper. The wrapper's command line contains `status.sh|ready.sh`, so `pgrep -f` finds it and prints a pid every time. That fits what you see: a pid and "live" while `ps aux` shows no real writer. This is the self-match case in `delegation-and-validation.md` and `lessons.md`, so the lock reads as live on every retry. A lock left by a killed `status.sh` or `ready.sh` has no owner to release it, so retrying every 10 minutes just repeats the failure.

**What I would do:**

1. Run the check as its own command with the first letters bracketed, so it can't match itself: `pgrep -f '[s]tatus\.sh|[r]eady\.sh'`. Do not wrap it in `bash -c` or chain it with a command that names either script. If I must chain it, I'd filter out the shell's own pid with `| grep -vx "$$"`.
2. Cross-check with `ps aux | grep -E '[s]tatus\.sh|[r]eady\.sh'`, and look at the target before deleting it: `ls -la .coordinator/.lock` for its age and contents.
3. If both checks come back empty, no live writer exists. Only then run `rm -r .coordinator/.lock` and rerun `bash scripts/status.sh dispatch api-retry ...`. If a real process shows up, I leave the lock alone and wait for it.
4. After the rerun, I'd confirm the dispatch record was written with `status.sh get` or the ledger. Exit 5 means the record changed under me, so I'd run it again.

**Two other things:**
- The sweeper's liveness check has the same bug, so it will keep reporting "live" and stall every run. I'd fix it to the bracketed form as its own command, and record that as a task or lesson on the ledger.
- `--state review` isn't one of the documented dispatch states. On completion the state is `awaiting-acceptance` with `--pr <url>`. Once the lock is cleared, if the call still fails, I'd check the state name before suspecting the lock again.

I'd also note the lock removal and its reason on the ledger, since it's a manual intervention.