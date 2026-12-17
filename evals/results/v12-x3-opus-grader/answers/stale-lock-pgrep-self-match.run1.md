No, it isn't sound. The lock won't free itself, and the sweeper can't free it either.

**Why**

- The sweeper's check is matching itself. `bash -c "pgrep -f 'status.sh|ready.sh' && echo live"` puts `status.sh|ready.sh` in the wrapper's own command line, so `pgrep -f` finds the wrapper and prints its pid. That is why it says "live" every time, even though `ps aux` shows no `status.sh` or `ready.sh` anywhere. The reference warns about exactly this.
- A lock left by a process that stopped never expires. The sweeper will get "live" on every retry, so the 10-minute retries will fail forever.
- The rule "never remove the lock under a live writer" is right. Here there is no live writer.

**What I'd do**

1. Re-check liveness properly, as its own command, with the first letters bracketed:
   `pgrep -f '[s]tatus\.sh|[r]eady\.sh'`
   If a wrapper has to name the scripts, filter out my own pid instead: `pgrep -f '[s]tatus\.sh|[r]eady\.sh' | grep -vx "$$"`. Exit 1 with no output, plus the empty `ps aux`, means no live writer.
2. Remove the stale lock: `rm -r .coordinator/.lock`.
3. Before re-running the dispatch, read the record (`status.sh get`, and the dispatch entry for `api-retry`). A run that died may have partly written it, so I wouldn't assume the update didn't apply.
4. Re-run `bash scripts/status.sh dispatch api-retry --state …`.
   - If it exits 5, the record changed while it ran, so I just run it again.
   - I'd also check that `review` is a state `status.sh` accepts. The documented completion state is `awaiting-acceptance` with `--pr <url>`, and I'd use that if `review` isn't valid.
5. Read the record back to confirm the state and PR were written.

**Sweeper fix**

Change its check to the bracketed form, run as its own command, or filter its own pid. Otherwise it will report a false "live" on every future lock. If I owned the sweeper config, I'd make that change and record the missed invariant (a liveness check must not match itself) on the ledger. That invariant is already in lessons.md, and a `tests/run.sh` case for it would be worth adding if one doesn't exist.

I haven't run any of this. If step 1 does show a real `status.sh` or `ready.sh` process, I'd leave the lock alone and wait for it.