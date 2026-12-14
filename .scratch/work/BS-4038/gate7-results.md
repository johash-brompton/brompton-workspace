# BS-4038 gate 7 re-scan results

- Date: 2026-12-10
- Target: `C:\Users\johash.perera\Brompton Workspace\brompton-vsf-bs4038` (worktree with modified `package.json` and `yarn.lock`; nothing else changed, no install run)
- sec-baseline: skill version 0.1.0 (core py 0.1.0). Freshness gate (`node scripts/sec-baseline.mjs status --json --refresh`): `current`, latest release v0.1.0.
- Run id: `20261210T091013Z`
- Run path: `C:\Users\johash.perera\Brompton Workspace\brompton-vsf-bs4038\.sec-baseline\runs\20261210T091013Z` (report.json, report.md, remediation.md)
- Reference run: `brompton-vsf\.sec-baseline\runs\20261108T162432Z\report.json` (353 findings). New run: 373 findings, P0 6 / P1 199 / P2 123 / P3 45.
- Scanners that ran: trivy 0.76.1, semgrep 1.183.0, npm-audit, yarn-audit, live (OSV, KEV, EPSS, feeds). Coverage gaps (same in both runs): dependency-check (Docker not running, no Java) and SonarQube (Docker not running). Absence of findings from those two is not a clean result. Production node version was not supplied (plan question left at default "unknown").

## Reference findings

| Finding | Package | Ref tier | New run |
|---|---|---|---|
| SB-099eea0c3605 | proxy-addr 2.0.7 | P0 | FIXED (absent) |
| SB-542926b017af | path-to-regexp 0.1.7 | P1 | FIXED (absent) |
| SB-f81c0078159a | path-to-regexp 0.1.7 | P1 | FIXED (absent) |
| SB-a2045cb0bbc8 | path-to-regexp 0.1.7 | P1 | FIXED (absent) |
| SB-67e5f1a83b98 | body-parser 1.20.3 | P1 | FIXED (absent) |
| SB-5f5061998f17 | body-parser 1.20.3 | P3 | FIXED (absent) |
| SB-c9f12ad3666d | express 4.18.2 | P2 | STILL PRESENT (expected) |
| SB-24e774e2fd18 | express 4.18.2 | P3 | STILL PRESENT (expected) |

## Still present in the three fix units

None. The new report has no finding at all for dep:proxy-addr, dep:path-to-regexp or dep:body-parser.

Expected-open items still present: express SB-c9f12ad3666d (P2) and SB-24e774e2fd18 (P3); qs 6.11.0/6.11.2 P2 findings SB-46ad4f4ca6ee, SB-81852514009d, SB-d02b6ff55508, SB-d3872c1d3933 (four P2, as expected), plus qs 6.11.0 P3 SB-93299c4602bc.

## Newly added lock entries

yarn.lock holds qs 6.16.3, raw-body 2.5.3, http-errors 2.0.1, object-inspect 1.14.0 and side-channel 1.1.1 (statuses 2.0.2 was not confirmed in yarn.lock by my check). The new report has no finding on any of these versions.

## New finding IDs not in the reference run (36)

None are in the fix units or on the newly added entries. All are on packages/versions that were already in the tree, and all carry 2026-14xxxx/12xxxx-style CVE numbers, so they look like advisories published since 2026-11-08 rather than effects of the upgrade (inference; I did not check each advisory date). Cited from the new report.json:

- P0: SB-254b1051617d cross-spawn 5.1.0 (CVE-2026-137199)
- P1 (19): SB-9c034e45b724 cross-spawn 5.1.0; SB-03bef91cb147, SB-990514a3b82f node-forge 1.3.1; tar 6.2.0 x12 (SB-1eef6acb460c, SB-5e034e0db45f, SB-64fc74c9c175, SB-70652c09a89a, SB-7297aefee52e, SB-81ae9a455a65, SB-adecbaa42de4, SB-b14adad87d5b, SB-b5ea18aacb68, SB-c919a216f27a, SB-cf8a0e0cecd8, SB-d2809a8c61da, SB-dc44cd72d11b); SB-29ca4a5f3e1a vue-i18n 8.28.2; SB-9654737320c7 html-minifier 4.0.0; SB-aa0ba5837d0d ws 7.5.10
- P2 (12): SB-5d386881605a glob 10.3.10; node-forge 1.3.1 x4 (SB-26cfcb03d997, SB-27a9c6ea412e, SB-41b527a127a0, SB-9b8a54f0d0a8); css-what 6.1.0 x3 (SB-673633cd8ea6, SB-b3bfd084995b, SB-f92f1b8d9b12); basic-ftp 5.0.4 x2 (SB-9410a6db9a81, SB-d133685ac617); SB-a7f3000dc10f terser 4.8.1; SB-ee6b38d5dfac minimatch 9.0.1
- P3 (4): node-forge 1.3.1 (SB-0282cee3023e, SB-928ddda16e90, SB-a932f595846c, SB-fca752f28d7f)

## Other reference findings absent from the new run (not part of the three fix units)

SB-1e1b337adf06 cipher-base, SB-38183736a377 sha.js, SB-59f4640bb6d3 and SB-88a7abae778b pbkdf2 (P0), SB-9a0d417fb16a elliptic (P0), SB-585d6c314a8e pbkdf2, SB-471150f320c2 elliptic, SB-78b5679c551c deepmerge, SB-bc8a4949ae01 SendGrid token (P3, not re-detected), SB-ed5158203477 node 22.23.4 runtime note. Likely due to other changes in this worktree's lockfile or a different base than the reference; I did not investigate.

## Notes

- `git status` in the worktree shows only ` M package.json` and ` M yarn.lock`; `.sec-baseline/` is self-ignored.
- The six P0 findings in the new run are: cross-spawn SB-254b1051617d (new), form-data SB-0302f3c5613f, babel-traverse SB-7e93f3b09b04, shell-quote SB-dd7112f9951e, basic-ftp SB-ee519aeab1ee, tar SB-f940645222ce. None is in the three fix units.
