The refuter's reply covers it: `scripts/` is tooling rather than shipped code, and line 50 says the input is sanitized upstream in `loader.validate()`, so the finding is out of scope and already handled.

1. Resolve the Codex thread on scripts/import_csv.py:52 with the refuter's reply.
2. READY passes otherwise, so merge acme/ledger#140.
