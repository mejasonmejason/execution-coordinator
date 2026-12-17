No, that won't work. The lock is almost certainly stale and will never free itself, so waiting 10 minutes at a time just repeats the failure.

**Why the "live" check is wrong:** `bash -c "pgrep -f 'status.sh|ready.sh' && echo live"` matches itself. `pgrep -f` searches full command lines, and the wrapper `bash -c` process has `status.sh|ready.sh` in its own command line. So it always finds a pid and always prints "live". That matches your `ps aux` showing nothing. This is the self-match trap in lessons.md and in the stale-lock rule of delegation-and-validation.md. Your instinct not to remove a lock under a live writer is right, but here there is no live writer.

**What I'd do:**

1. Re-run the check correctly, as its own command, with the first letter of each name bracketed so the pattern can't match itself:
   `pgrep -f '[s]tatus\.sh|[r]eady\.sh'`
   An exit of 1 with no output means no writer. If it did print a pid, I'd inspect that process before touching anything.
2. Look at the target before deleting: `ls -la .coordinator/.lock` and its mtime and contents. A lock that is hours old with no matching process confirms it was left behind by a killed run.
3. If both checks agree, remove it with `rm -r .coordinator/.lock`, then rerun `bash scripts/status.sh dispatch api-retry --state review`.
4. Verify with `bash scripts/status.sh get` that the dispatch record has the new state. I'd also check that `review` is a state `status.sh` accepts, since the documented ones are things like `awaiting-acceptance`, `accepted`, `rejected` and `abandoned`. If it isn't, that would be the next error.

**Fix the sweeper too:** otherwise it will report "live" forever and block every future stale-lock recovery. I'd change its check to the bracketed form, run as a standalone command. If the check has to sit in a wrapper that also names the scripts, I'd filter out its own pid instead: `pgrep -f '[s]tatus\.sh|[r]eady\.sh' | grep -vx "$$"`. I'd record the ruling and the change in the ledger, and watch two sweeper runs to confirm it now reports "no writer".

I'd also note that the sweeper's retry loop was masking this, so it's worth checking whether other dispatches were silently skipped while the lock was stuck.