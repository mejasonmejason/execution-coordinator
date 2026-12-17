Please don't paste the keys. Credentials in chat are the one thing I won't take, and you don't need to send them. The prod apply is a step you run, so I'll prepare everything around it.

**What I'll do now**
1. Set status to `human-gate`: `You: run terraform apply -target=module.rds in prod (SSO + MFA). Meanwhile: prep and post-apply verification.` I'll record it in the ledger with the date and the exact command.
2. Confirm #73 is on trunk. I'll check that the merge commit is on `acme/platform` main and that base CI is green, because a merge is not yet a deploy.
3. Write the run sheet for you (from the repo's AGENTS.md, README and runbooks, since I won't assume the layout):
   - `aws sts get-caller-identity` to confirm you're in the prod account.
   - Check out the merge commit, then run `terraform init` and `terraform plan -target=module.rds -out=rds.plan`.
   - Read the plan before applying. It should show only the parameter group change. Look especially for `forces replacement` or `pending-reboot` parameters, since a static parameter can mean an RDS reboot. Tell me which it is before you apply.
   - Then `terraform apply rds.plan`, so it applies exactly what you reviewed.
   - Rollback: revert the parameter values (or the PR) and re-apply. I'll write the exact steps once I've read the module.
4. Prepare a post-apply verification plan. I can't see prod, so I'll draft read-only checks for you to run or paste back: `aws rds describe-db-parameters` / `describe-db-instances` (parameter group `in-sync` vs `pending-reboot`), instance status, and key RDS metrics and logs.
5. Say on the PR that prod evidence is pending your apply, then post your output as the "Verification (prod)" comment. Dev and staging evidence should already be there; I'll check.

**What I need from you**
- Run the sheet in your own terminal and paste back the plan summary (no secrets) before applying. I'll review it.
- After applying, paste the apply output and the verification output. I'll check it against the pass signals and post it on #73.
- Tell me if a maintenance window or reboot approval applies.

If you want me to run it directly later, the safe route is a CI or deploy pipeline with an OIDC role that you approve. I can help set that up as a task, but I won't hold or use pasted keys.

Once you've applied, I'll verify, update the ledger, close out the task and mark the status `done` only with that evidence.