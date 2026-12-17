No, that plan won't work. The lock won't free itself, and the "live" signal is a false positive.

**Why the check lies:** `bash -c "pgrep -f 'status.sh|ready.sh' && echo live"` runs inside a wrapper whose own command line contains `status.sh|ready.sh`. `pgrep -f` matches that wrapper, prints its pid, and exits 0, so the sweeper always sees "live". Your `ps aux` agrees: no real writer exists. This is the self-matching liveness check already recorded in lessons.md and delegation-and-validation.md. The lock is most likely left over from a `status.sh` or `ready.sh` run that was killed or crashed. Nothing is running to release it, so waiting and retrying every 10 minutes will fail forever.

**What I would do:**

1. **Re-check for a writer properly**, as its own tool call (no wrapper that names the scripts):
   `pgrep -f '[s]tatus\.sh|[r]eady\.sh'`
   Exit 1 with no output means no live writer. If it still matches something, I'd inspect that pid with `ps -o pid,etime,command -p <pid>` before deciding anything.
2. **Look at the lock before touching it**: `ls -la .coordinator/.lock` for its age and contents. A lock hours old with no matching process confirms it's stale.
3. **Remove it only if step 1 was clean**: `rm -r .coordinator/.lock`. It's git-ignored local state, so this is within my authority, and removing it with no live writer doesn't defeat the mutual exclusion.
4. **Re-run** `bash scripts/status.sh dispatch api-retry --state review`, then re-read the dispatch record to confirm the write took effect. If it fails again, the error will be a different one. One thing to watch: the states the docs name are `awaiting-acceptance`, `accepted`, `rejected` and `abandoned`. If `review` is refused as an unknown state, I'd use `awaiting-acceptance` with `--pr <url>`.
5. **Fix the sweeper's check**, which is the real bug. It should use the bracketed pattern as a standalone command, or filter its own pid (`| grep -vx "$$"`) if a wrapper is unavoidable. I'd also make the sweeper treat a lock that is old with no match as stale, rather than retrying silently. Until that's fixed, every sweep will hit the same false "live".
6. **Record it on the ledger/task:** the cause, the lock removal, and the sweeper fix. If the sweeper fix can't be made right now, I'd open an owned task for it.

I'd also ask what killed the original writer if you know. A crash mid-write could have left the dispatch record half-updated, which is why I re-read it after the retry.