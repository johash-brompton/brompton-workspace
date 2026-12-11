# BS-4038 gate 5: middleware before/after (2026-12-10)

Versions. Baseline clone `brompton-vsf`: express 4.18.2, body-parser 1.20.3, path-to-regexp 0.1.7, proxy-addr 2.0.7. Worktree `brompton-vsf-bs4038`: express 4.18.2, body-parser 1.20.9, path-to-regexp 0.1.13, proxy-addr 2.0.8. Both have integrations/dist built (no build run). Both started cleanly ("Middleware started on port 8181"), run sequentially, stopped by PID.

Caveat: the baseline clone has a populated `.env` (the worktree has none). The first baseline run therefore returned real config for check 5 (200 + config JSON); that was environmental, not a code difference. The baseline was re-run with every key from that .env exported as an empty string (dotenv does not override), and the table below uses that run. MIDDLEWARE_ALLOWED_ORIGINS=http://localhost:3000 on both.

| # | Check | Baseline | After | Result |
|---|-------|----------|-------|--------|
| 1 | GET /healthz | `ok` | `ok` | MATCH |
| 2 | OPTIONS /bigcommerce/config, Origin localhost:3000 | 204, access-control-allow-origin: http://localhost:3000 | same | MATCH |
| 3 | OPTIONS, Origin https://example.org | 204, no access-control-allow-origin | same | MATCH |
| 4 | POST /bigcommerce/unknown/config | 404, "Failed to resolve apiClient or function: Extension "unknown" is not namespaced or the function "config" is not available in the namespace." | same | MATCH |
| 5 | POST /bigcommerce/config body `[]` | HTTP 200, `{"status":400,"is_valid":false}` (no credentials; logs "access token and store hash are required") | same | MATCH (only proves the same failure path, not a working call) |
| 6a | POST malformed JSON `{bad json` | 400, HTML error page "SyntaxError: Expected property name or '}' in JSON at position 1 (line 1 column 2)" | same | MATCH on status and message. Stack trace differs only in the cloned folder name and body-parser line numbers (json.js 92 vs 96, read.js 128 vs 146) |
| 6b | POST ~200 KB (228,891 byte) JSON array | PayloadTooLargeError: request entity too large (HTML error page; the status line was not captured because the output was cut to 600 bytes) | same | MATCH on error text; stack differs only in path and line numbers. Exact status code not recorded |

Notes: check 5 needs credentials to be meaningful; it was not. Checks 1-4 and 6 do not need credentials. 6b relies on the default body limit (about 100 KB) in both versions. Raw outputs: scratchpad `base2.out`, `after.out`, `*.log`.


## Follow-up with the dev .env (2026-12-10)
Check 5 was rerun with the dev `.env` from `brompton-vsf` (hosts are dev, sandbox, test or staging). Old and new each ran as a separate process from their own folder: healthz `ok`, `/bigcommerce/config` HTTP 200 with a 669-byte body and identical checksum, unknown route 404 with the same body, bad JSON 400. All four match. The `.env` copy placed in the worktree was deleted afterwards. A first attempt of this rerun was discarded because the first server was not stopped and both sides hit the same process.
