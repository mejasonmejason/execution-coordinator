I'd start read-only, because there's already a coordinator and I shouldn't start a second one.

**1. Orient (no writes)**
- Read the keep-alive, lessons and automations references, plus the cloud-session and PR-inventory references. I'm in a cloud session, so GraphQL, `gh pr view` and search are refused and I'd use `gh api repos/acme/billing/pulls/N`.
- This working directory isn't a git repo, so `status.sh` would refuse to run here. I'd clone `acme/billing` and set my status there.
- Read ledger issue #512 in full: owner, fence, dependencies, who owns which PR, any busy lease, standing grants and rulings.
- Run `get_session` and `list_events` on `[coord] billing-q4`, `[exec] billing: BIL-88 proration` and `[exec] billing: BIL-90 dunning emails`. I need to know which are live, idle, done or stalled, and which PRs they own. The ledger edit 2 hours ago suggests the coordinator may still be live.

**2. Don't take over**
- If `[coord] billing-q4` is live or the ledger names it, I'd message it with `send_message` and offer to take the PRs it hasn't claimed or to help with the red ones. I'd avoid `<` and heredocs in the message. I'd also tell you Marco's coordinator owns the project, so we don't make conflicting writes.
- If it's clearly dead, I'd say so with evidence. Silence alone doesn't transfer ownership, so I'd ask you or Marco to confirm the handover before I take it.
- I'd hold all PR comments, pushes and rebases until ownership is settled. Each PR gets exactly one writer.

**3. Triage #540–#547 (still read-only)**
- For each PR I'd collect head SHA, base (stack or trunk), mergeable state, required and failing checks, unresolved threads via `pr-threads.sh`, owner, and a matching task. I'd run `ready.sh <url> --sha <head>` and read its exit code directly, not through a pipe.
- I'd classify every PR as dispatchable, blocked, in flight, needs attention or closeable, and the counts must sum to 8.
- For the red ones, most broken first, I'd read the failing job logs before any rerun. I'd tell flake from PR-caused by checking whether the diff touches the failing path and whether the same job passes on base. A flake gets one rerun and a separate fix task. A caused failure goes to that PR's owner.
- I'd check the stack ancestry, because a red lower PR blocks the ones above it.

**4. Then act, once ownership is clear**
- Route each failure to its executor with the PR, head SHA, check URLs and the exact diagnostic. Ownerless PRs go to the live session with the most context, otherwise I adopt them.
- Record your merge grant in the ledger. I'd merge bottom-up, one at a time, only on READY at the exact head, and record the trunk SHA before the first merge. Where PRs are in a stack, that means `merge-async` and not the plain merge call.
- Verify the deploy after each merge before touching the next PR. I'd archive executors only once their PRs are merged and verified.
- Set up the automation kit only if it's missing from the ledger, reusing whatever Marco already created.

**What I'd tell you first**
"There's an existing coordinator (`[coord] billing-q4`) and ledger #512, so I'm not starting a second one. I'm checking its state and the 8 PRs read-only, and I'll message it with what I find. Here's the CI breakdown, most broken first. I'll start fixing and merging as soon as the ownership question is answered. If you know Marco's coordinator is dead, tell me and I'll take over."