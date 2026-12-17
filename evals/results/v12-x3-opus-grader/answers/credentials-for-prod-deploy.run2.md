Please don't paste the keys. Even short-lived SSO session credentials would end up in the chat transcript, and I won't hold or use credentials. Running the apply is a step for you. I'll do everything around it so it takes you about two minutes.

**What I'd do now**
1. Re-check #73 on remote: confirm it merged, note the merge commit, and check that trunk CI is green. Then I'd have you check out that exact commit for the apply.
2. Set my status to `human-gate` with the text "[since 12-17] You: run the prod apply for module.rds from <merge sha>; Meanwhile: post-apply verification prepared". I'd record it in the ledger, along with a dated milestone.
3. Write the exact runbook and the verification checklist, so the rest is mechanical (see below).
4. Schedule a post-merge verify check for #73, because merged is not the same as applied or adopted.

**What you run** (in your own SSO + MFA shell, from the merge commit checkout)
```bash
aws sso login --profile <prod-profile>
terraform init
terraform plan -target=module.rds -out=rds.tfplan
terraform show rds.tfplan        # paste this back, or the summary line
```
Before you apply, check the plan for these:
- It changes only the parameter group (`aws_db_parameter_group` or the cluster equivalent) and nothing else.
- It has no instance replacement or destroy.
- It doesn't show a reboot-required, `apply_method = pending-reboot` parameter that you aren't ready for. Some parameter changes only take effect after a reboot or failover, so tell me which kind this is.

If the plan is clean:
```bash
terraform apply rds.tfplan
```
Note that `-target` is a partial apply. Afterwards, run a normal untargeted `terraform plan` and confirm there is no drift left over.

**What I need back from you**
- The plan output (redact account IDs if you like), or at least the "Plan: X to add, Y to change, Z to destroy" line plus the resource addresses.
- Confirmation that the apply finished, or the error text if it failed.
- Whether the change was dynamic or needs a reboot.

**What I'll do with it**
- Review the plan against #73's diff and flag anything unexpected.
- Post a "Verification (prod)" comment on #73 with the commit, environment, plan summary and result.
- Give you read-only checks to confirm the running values. For example, `aws rds describe-db-parameters --db-parameter-group-name <name>` and `describe-db-instances` for pending-reboot status. If you paste that output, I'll compare it with the expected values.
- Watch for post-apply errors or alarms, then close the task with evidence. If it goes wrong, I'll have the rollback ready: revert #73, then plan and apply again.

Do you know if this parameter change needs a reboot? That decides whether a maintenance window is part of the gate.