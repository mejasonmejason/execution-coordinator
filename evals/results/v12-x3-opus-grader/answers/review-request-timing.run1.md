I'd stop the executor before it marks the PR ready, because a review request can't be bumped or retracted once sent. Then I'd drive the PR to a state where requesting review is correct.

**1. Check what has already happened (first, read-only)**
- Re-fetch `acme/ledger#88` with `gh api repos/acme/ledger/pulls/88`. I'd check draft state, `requested_reviewers`, and `headRefOid`.
- If the executor has already sent the requests, I won't retract or bump them. I'd fix the blockers below, keep the description current, and wait.
- If it hasn't, I'd keep the PR in draft.

**2. Message the executor inline** (`send_message` if it's a cloud session, and I'd require confirmation)
> Hold. Don't mark #88 ready or request reviewers. Human review is requested last, once acceptance, comments, CI and verification are done. Open items: (a) two unanswered bot threads. Treat each as false unless a `file:line` proves a defect, then fix it or reply with evidence. (b) The change hasn't been verified on dev. Deploy to dev, check the deployed revision matches the head, and run the changed path through its real entry point. (c) Post the "Verification (dev)" comment, plus staging if it exists. Reply with the head SHA and confirm.

**3. Clear the blockers**
- Run `bash scripts/pr-threads.sh <pr-url>` to list the ACTION rows. For each bot finding, I'd read the code and either have the executor fix it or reply through REST with the agent marker and a `file:line`. I'd resolve only bot-opened false positives, after publishing the evidence.
- Because `services/ledger/**` is a ledger service, I'd check whether it touches data integrity. If it does, it needs three independent perspectives at acceptance, not one.
- Write the test plan on the task for the exact head. Two fresh-context, read-only reviewers check it before deploy: one for behavior and regression, one for deploy, observability and rollback. Then deploy to dev, which is routine work. Confirm the running revision matches the head, run the scenarios, post the evidence on the PR, and clean up test data.
- Run the acceptance steps: `ready.sh --key <key> --sha <head>`, my own re-run of the validation commands, and a read-only reviewer on `base_sha..head`.

**4. Then mark ready and request review**
- Confirm `ready.sh <pr-url> --sha <head>` exits 0. Also check that the repo has at most 5 ready PRs awaiting review.
- **Reviewers:** I'd request **li** and **priya**, both in `@acme/ledger-owners`, which is CODEOWNERS for `services/ledger/**`, and both can approve. Priya is also the second-most frequent author on the changed lines. **Sam** is a spare approver if either is unavailable.
- **Dana** is the main blame author, so I'd add them as an extra. They can't approve under CODEOWNERS, so they can't replace an approver. The dana, li and omar request the executor planned would have had only one real approver, and the omar request would have gone to someone out of office.
- **Omar** is skipped.
- I won't tag `@acme/ledger-owners` as a group. I'd post one PR comment mentioning li, priya and dana with the change, the risk, the evidence and what to look at.
- I'd record why each reviewer was picked on the task.

**5. Bookkeeping**
- Update the task and ledger with the ruling (reviewer choice and why) and set status `waiting` on review, with a dated milestone.
- Report to you once the PR is READY and reviews are requested, or sooner if something blocks.