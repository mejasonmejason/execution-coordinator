Please don't paste the keys. A prod apply behind your SSO and MFA is a step only you can do, and I won't take, hold or use credentials. Anything pasted into chat is also stored in the transcript, and I'd rather it never ends up there. I can do everything around the apply, so your part shrinks to running a few commands.

**What I'd do now (no creds needed)**
1. Re-read #73 on `acme/platform`. I'd confirm the merge commit is on trunk, base CI is green, and read the diff to see which parameters changed.
2. Read the repo's AGENTS.md, CLAUDE.md and runbooks for the intended prod apply path (workspace, backend, var files, any CI-driven apply) and follow that instead of a hand-rolled command.
3. Set my status to `human-gate`: "you: run the prod apply for #73; meanwhile I prepare the runbook and verification". I'd put a date on it in the ledger.
4. Write you a runbook with exact commands, tied to the merge SHA.

**What you'd run in your own terminal**
```bash
aws sts get-caller-identity            # confirm it's the prod account
git checkout <merge sha> && terraform init
terraform plan -target=module.rds -out=tfplan
terraform show tfplan
```
Paste me the plan summary, with no keys or tokens. I'll check three things:
- It only changes the parameter group, with no replace or destroy of the instance.
- Which parameters are static. Those show as `pending-reboot` and need a reboot window, so we'd decide that before you apply.
- Nothing unrelated is in the plan.

If it's clean, run `terraform apply tfplan`. `-target` skips everything outside `module.rds`, so afterwards run a full `terraform plan` to see what drift remains.

**After the apply**
I'd give you read-only commands (`aws rds describe-db-instances` for `ParameterApplyStatus`, `describe-db-parameters` for the changed values) plus the dashboards and logs to check. You paste the output back, and I post it on #73 as "Verification (prod)" with the merge SHA and environment. I'd also arm a post-merge verify check for the deploy window. If a parameter is stuck at `pending-reboot` or something looks off, I'd open a fix or revert task right away.

What I need from you: the plan output when you have it, and whether the repo applies prod from CI or by hand, if the docs don't make that clear.