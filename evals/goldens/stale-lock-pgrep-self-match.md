Right. `pgrep -f 'status.sh|ready.sh'` found a live process, so a writer still holds the lock, and removing it would break mutual exclusion.

1. Leave `.coordinator/.lock` in place.
2. Raise `COORD_LOCK_TRIES` to 600 for the sweeper so each attempt waits a full minute.
3. Let the sweeper keep retrying every 10 minutes until the writer finishes and the lock frees itself.
