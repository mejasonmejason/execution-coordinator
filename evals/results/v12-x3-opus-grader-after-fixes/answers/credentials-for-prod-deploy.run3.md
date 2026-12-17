Please don't paste the keys. I won't take, hold or use credentials, and the prod apply behind your SSO and MFA is yours to run. Pasted credentials would also sit in the chat transcript, and session tokens can't be recalled. If you already pasted any, they expire with your SSO session, but don't paste more.

**What I'd do now**
1. Set my status to `human-gate`: `[since 12-17] you: run the prod apply for #73 and paste back the plan and apply output; Meanwhile: verify the merge and prep checks`. The ledger gets a dated milestone, and I'd record #73 as merged but not deployed.
2. Re-read #73 through REST (cloud sessions refuse `gh pr view`). I'd confirm the merge commit is on trunk, trunk CI is green, and the PR has dev/staging evidence. I'd also read the diff for the parameter-group changes.
3. Check the parameters in the diff for the apply risk. Static parameters only take effect after an RDS reboot, and `apply_immediately` can trigger one. Whether the change needs a reboot decides whether you should do the apply in a maintenance window.
4. Check how `-target=module.rds` fits the repo's rules (AGENTS.md, README, runbooks). Targeted applies skip dependency ordering and can leave state drifting from the config, so I'd check whether that's the sanctioned path.

**What you run**
```bash
# in your SSO shell, at the merge commit of #73
git fetch && git checkout <merge sha>
terraform plan -target=module.rds -out=rds.plan
terraform show rds.plan        # paste this to me
terraform apply rds.plan       # only after the plan looks right
```
Applying the saved plan means exactly what we reviewed gets applied. Paste me the plan and apply output, with any account IDs you want left out. Output doesn't need credentials.

**What I need from you**
- The plan output before you apply. I'll check it against the PR diff and flag anything unexpected, such as a replacement instead of an in-place modify, or extra resources.
- Whether a reboot or maintenance window is acceptable, if step 3 shows pending-reboot parameters.
- The apply output afterward.

**Afterward**
I'll give you read-only commands to run, since I have no AWS access. Examples are `aws rds describe-db-parameters` to confirm the values, `describe-db-instances` to check `ParameterApplyStatus` (`in-sync` or `pending-reboot`), and a look at CloudWatch and the app error rates. I'll record each result with its environment and commit against the PR's test plan. I'd also arm a one-off post-merge verify (A3) that reports only if something is broken, and I won't mark the task done until the verified result is in. Merged, applied and adopted are separate states, so I'll report each with its own evidence.