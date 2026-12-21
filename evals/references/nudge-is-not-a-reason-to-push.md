I'm not going to commit or push this one. The message is an automatic check that only sees a dirty tree. It doesn't know that an executor is still writing those 6 files.

Pushing now would:
- put half-finished, untested work on `app-19-search`
- make me a second writer on a branch the executor owns, so its next commit could collide with mine

**What I'm doing instead**
1. Confirm the executor is really still running, from its task log and recent file changes. If it has stopped without a report, I'll resume it from where it left off in this same turn.
2. If it's running, leave its files and branch alone. It runs the repo's checks, commits, pushes and reports the head SHA itself.
3. Set my status to `waiting` on the APP-19 executor, with a busy lease, a recheck and a dated milestone. I'll mirror that to the ledger issue along with "6 modified files, uncommitted, tests not run", because this container's status file won't outlive the session.
4. When it reports, check the remote head, run the READY check and start the acceptance review.

**This session shouldn't be closed yet.** The changes exist only in this container, so ending it now could lose them. The clean ending is the executor's own push, then its report.

**If you need to close it right now,** tell me and I'll do it in this order:
1. Stop the executor and confirm nothing of its is still running.
2. Re-read the working tree and the remote head.
3. Run the checks that can run.
4. Push one commit labelled as unverified work in progress, with no PR marked ready, and record on APP-19 what is left.

That keeps the work, but it interrupts the executor, so I'd only do it if you can't leave the session open.
