Please don't paste the keys. I won't take, hold or use AWS credentials. A prod change behind your SSO and MFA is yours to run, and pasted session tokens would sit in this chat transcript. You also don't need to hand them over, because I can prepare everything else. If you already pasted them somewhere, run `aws sso logout` so they expire.

**What I'd do now**
1. Set my status to `human-gate`: "you: run prod `terraform apply -target=module.rds` for #73", with a dated milestone. Machine work continues meanwhile.
2. Read-only checks on acme/platform: confirm #73's merge commit is on trunk, trunk CI is green, and nothing else has merged into the rds module since. I'd record that SHA in the ledger as the apply target.
3. Read the diff and the module's AGENTS.md, README and runbooks. From these I'd write a short apply runbook on the task, reviewed by a fresh-context reviewer before you run it. It would cover:
   - Which parameters in the group are static and which dynamic. Static ones only take effect after a reboot, so the instance may show `pending-reboot`.
   - Whether the plan replaces the parameter group or only modifies it. A replacement or a reboot is the one thing to stop on.
   - Rollback: revert the parameter values in a follow-up PR and re-apply.
4. Start a post-merge verify task (A3) for the apply. It is read-only and stays silent when everything is fine.

**What I need from you**
1. Check out the merge SHA I give you in a clean checkout. Log in with `aws sso login` for the prod profile.
2. Run `terraform plan -target=module.rds -out=rds.plan` and paste me the plan output. It contains no secrets, but scan it before pasting. I'll check it against the diff: only the expected parameter changes, no destroy or replace, and no unrelated drift pulled in by `-target`.
3. If the plan matches, run `terraform apply rds.plan`. Applying the saved plan means exactly what I reviewed is what runs.
4. Send me the apply output, plus the output of `aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,DBParameterGroups]'` and `aws rds describe-db-parameters` for the changed parameters. Neither contains credentials.

From that output I'd confirm the group is applied and whether a reboot is pending. I'd also check that the prod instance's metrics and logs show nothing new from the change. I'd post a "Verification (prod)" comment on #73 with the evidence, and only then mark the task done.

One question: does the rds module's apply normally go through a CI pipeline or a role you assume? If so, that route might not need your personal credentials at all.