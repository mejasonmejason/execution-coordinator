Not quite. The lock won't free itself, and the "live writer" signal is a false positive.

**Why the check is wrong**

`pgrep -f` matches against full command lines. The sweeper runs it inside `bash -c "pgrep -f 'status.sh|ready.sh' && echo live"`, so the wrapper shell's own command line contains `status.sh|ready.sh`. `pgrep` finds that wrapper, prints its pid and exits 0, so you always get a pid plus "live". That is why `ps aux` shows nothing: the match disappears the moment the wrapper exits. This is a known trap in `lessons.md` and `delegation-and-validation.md`.

**What I would do**

1. Re-run the check correctly, as its own command, with the first letter bracketed:
   `pgrep -f '[s]tatus\.sh|[r]eady\.sh'`
   If it must run inside a wrapper that names the scripts, filter out our own pid:
   `pgrep -f '[s]tatus\.sh|[r]eady\.sh' | grep -vx "$$"`
2. If that prints nothing, no live writer exists and the lock is stale, left by a stopped process. Waiting won't help, because nothing will release it. Before removing it, look at `.coordinator/.lock` (its contents and mtime) so I know what I'm deleting.
3. Remove it: `rm -r .coordinator/.lock`. Then re-run `bash scripts/status.sh dispatch api-retry --state review`.
4. Afterwards, read back the dispatch record to confirm the state was written. If the earlier failed calls left it changed, re-read it rather than assuming. Exit 5 means the record changed mid-update: just run it again.
5. If the corrected `pgrep` does show a real process, leave the lock alone. Then check what that process is and whether it is a slow live writer. You could also raise `COORD_LOCK_TRIES`.

**Also fix the sweeper**

The sweeper's liveness check has the same bug, so it will report "live" on every run and never clear a stale lock. Change it to the bracketed form, or to the pid-filtered one. Add the incident as a case in `tests/run.sh` if one doesn't already cover it. Retrying every 10 minutes is only safe once the check can say "not live".

If the corrected check still shows a live pid and the lock persists, tell me what the process is and I'll look further.