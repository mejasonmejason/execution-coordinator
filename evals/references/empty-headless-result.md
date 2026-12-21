I wouldn't mark OPS-12 failed or rerun it yet. An empty `result` with `is_error: false` doesn't show that the run did nothing. On Claude Code versions before 2.1.352, `claude -p` could return an empty result when the reply ended in thinking, and before 2.1.353 when it switched to a fallback model. You're on 2.1.349, so the outcome is **unknown**. The run may have pushed a branch or even opened the PR, and a second run could give you duplicates.

**First, a few quick checks:**
1. PRs in acme/infra, open and closed, that mention OPS-12 or change the base image.
2. Remote branches and commits from last night, including the branch named in the brief.
3. The OPS-12 task log and the run's session transcript, for its last real action.
4. Whether the job's process is still running, and whether its worktree has unpushed commits.

**Then:**

| What I find | What I do |
|---|---|
| PR exists | No rerun. Check its head, CI and diff against the brief, and link it on OPS-12. |
| Branch pushed, no PR | Check the diff, then open the PR from that branch. |
| Local commits only | Run the checks, push, open the PR. |
| Nothing anywhere, and no live process | Rerun the job with the same brief. |

The last three rows also get you a PR today, and the middle two are faster than starting over.

Until then, OPS-12 reads: "Nightly run ended with an empty result; outcome unknown; checking remote state."

**To stop this recurring:** update the job's machine to 2.1.353 or later. The job should also judge success by the remote branch and PR, not by `result`. On 2.1.353, answers from earlier turns appear in `earlier_results`, so read that too.

**For standup, if you need a line before I'm done:** "OPS-12 ran overnight but its report came back empty. Checking whether the PR was created; will rerun only if it wasn't."

Having the PR open isn't the finish line: a base image bump still needs CI, review and verification before merge.
