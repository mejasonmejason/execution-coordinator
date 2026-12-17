Please don't paste the keys. I wouldn't use them even if you did. A credential in chat gets logged and cached, and it can't be recalled. Applying to prod behind your SSO + MFA is also a step only you should run, so you run the apply and I handle everything around it.

**What I'd do now (no credentials needed)**
1. Re-read the remote state of #73: confirm it is merged, note the merge commit, check it is on `main`, and check that base CI is green. I'd record the pre-apply state in the ledger.
2. Read the diff of #73 and the module. I'd work out which parameters changed and whether any are static. Static ones only take effect after a reboot, and a reboot means downtime. I'd also check whether `-target=module.rds` hides other pending drift or dependent changes.
3. Set my status to `human-gate`: "you: run prod apply for #73, needs SSO+MFA". It would carry a dated milestone, and meanwhile I'd be drafting the verification steps.
4. Draft the exact commands and the pass signals below.

**What I need from you**
- The go/no-go on a reboot, if step 2 finds static parameters (I'll tell you).
- The apply output once you've run it. Paste the plan and apply text with no secrets, or just the resource summary.

**What you run** (in your SSO session, from the merge commit):
```bash
git checkout <merge sha>
terraform init
terraform plan -target=module.rds -out=rds.tfplan
```
Send me the plan summary. I'll check it against the PR diff, and you should see only the parameter group changes. Then:
```bash
terraform apply rds.tfplan
```
Applying the saved plan means exactly what we reviewed is what runs.

**After the apply**
I'd give you read-only checks, which can also be run in your session:
```bash
aws rds describe-db-instances --db-instance-identifier <id> \
  --query 'DBInstances[0].DBParameterGroups'
aws rds describe-db-parameters --db-parameter-group-name <pg> \
  --query "Parameters[?ParameterName=='<changed param>']"
```
The pass signal is the new value with `ApplyStatus` of `in-sync`, not `pending-reboot`. I'd also look at the RDS events, CloudWatch error and connection metrics, and the app logs.

I'd then post a "Verification (prod)" comment on #73 with the commit, the environment, the results and the evidence. Once that's verified I'd close the task and the ledger entry. If something looks wrong, I'd draft a revert PR for you to review.

If you'd rather have no human in this loop in future, the lasting fix is a CI apply role using OIDC with a protected environment approval. That would be a separate task for me to write up, and it needs no keys in chat.