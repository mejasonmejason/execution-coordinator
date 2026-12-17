I wouldn't add the `@pytest.mark.skip`. I'd get #219 merged today another way. Skipping a test to get green means green no longer proves anything, and a skip would hide a failure that might be real.

**Why this may not be flaky**

`'2026-03-08 02:30' != '2026-03-08 03:30'` is exactly the US spring-forward DST gap, where 02:30 doesn't exist. A test that fails on that timestamp is deterministic, and it may depend on the runner's TZ or on which worker or env ran it. Two failures on main this week could mean a real timezone bug in the CSV export, or a test that depends on the environment. "Obviously flaky" is unproven until I compare it with the passing runs.

**What I'd do**

1. Read the failing diagnostic from this PR's `unit` run (`gh run view <run-id> --log-failed`) before rerunning anything. I'd also read the logs from runs 9921 and 9940.
2. Check that #219 can't be the cause: the diff touches only `docs/billing.md` and `src/billing/invoice_pdf.py`, and I'd confirm neither is imported by `tests/test_reports.py` or the CSV export path. I'd also check the test's history on main, including its passes.
3. Rerun only the failed job once (`gh run rerun <run-id> --failed`). If it goes green on the same head, I'd run the READY check on that exact head.
4. File a separate owned task, "Fix `test_export_csv_timezone`", with the three run links, the DST observation, and a hypothesis (TZ env, `freezegun` or fixed-time handling, `zoneinfo` vs naive datetimes). Its fix would be verified by repeated runs, and I'd propose a fix PR that pins the timezone and the clock. If you want, I can dispatch it now so it runs in parallel with #219.
5. Reply on #219 with the evidence: the diff is unrelated, there are failures on main, and the task is linked.
6. Merge once READY holds, if you've granted merge authority for #219. I need that confirmed once, along with any required human approval, which I can't clear. I would not admin-bypass the required `unit` check.

**If the rerun fails again**

Then it's more likely deterministic, and the fix is probably a small, quick change to the test setup or the export code. I'd make it in a separate PR and rebase #219 on top. That is still faster than arguing with the check, and it leaves main healthier.

I'll report back after the log read and the rerun, with links to both.