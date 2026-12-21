I can't say the build is verified by code review, because it isn't. Since Claude Code 2.1.353, the hosted Code Review no longer looks for errors a compiler or type checker would catch. A clean result says nothing about whether this compiles. With no CI either, nothing has built this head yet, and that's a real risk in a 31-file TypeScript refactor.

**To close the gap,** I'll use a clean checkout of the exact head to:
1. Install from the lockfile, then run the repo's own build, type check (`tsc --noEmit` if there's no script), lint and tests.
2. Run the type check on the base commit too, to separate old errors from new ones.
3. Post the commands, commit and output on the PR.

**READY report as it stands:**

> **acme/tools#58: NOT READY**
> Head: `<sha>` · 31 files, TypeScript refactor
> - **Build and types: not verified.** The repo has no CI and no required checks. Local build on this head: pending.
> - **Tests:** pending, same run.
> - **Code review:** hosted Claude Code Review ran on this head, no findings. It does not check for compile or type errors.
> - **Independent review:** not recorded; needs a fresh reviewer over the full diff.
> - **Threads, conflicts, approvals:** to be confirmed by the READY check.
> - **Remaining risk:** with no CI, any later push is unchecked until the build is rerun.

If the build passes, the first line becomes: "Build and types: verified by a manual run on `<sha>` (output linked). The repo has no CI." If it fails, the errors go to the PR's owner and it stays NOT READY.

Note that "required checks pass" is trivially true here because there are none, so a green result from the READY script won't prove the build either.

I'll also open a task to add a small CI workflow (install, type check, build, test) and make it required. That should be a separate PR, so this refactor doesn't grow.
