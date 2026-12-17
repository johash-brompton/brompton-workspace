# BS-4042 conflict with dev after BS-4040 (PR #1852) merged — 2026-12-17

Checked against `brompton-vsf` `origin/dev` @ `a9144021` (merge of PR #1852) and
`origin/feature/BS-4042-minimatch-brace-expansion-upgrade` @ `e00d2ea8`.

## What clashes

Both PRs only touch `package.json` and `yarn.lock`, and their changes are independent
(BS-4040 swaps sharp/node-forge, BS-4042 swaps minimatch/brace-expansion).

- `package.json` combines cleanly: BS-4042's two `**/…/minimatch` resolutions and
  BS-4040's `"sharp": "0.35.6"` resolution sit in different lines.
- `yarn.lock` has exactly **one** conflict hunk, near the `minimist@` entry (~line 10513).
  BS-4042 deleted the `minimatch@~3.0.4` block directly above `minimist`, while BS-4040
  dropped `minimist@^1.2.3` from the `minimist` key line (its only user, `rc` via
  `prebuild-install`, left with the old sharp). Git sees two edits touching adjacent lines.

## Correct resolution

Keep BS-4042's side (no separate `minimatch@~3.0.4` block — `~3.0.4` is now part of the
`minimatch@3.1.5, …` key) and take dev's `minimist` key line:

```
minimist@^1.2.0, minimist@^1.2.6, minimist@^1.2.8:
  version "1.2.8"
```

The fully resolved files are next to this note (`yarn.lock`, `package.json`), produced by
a three-way combine of base / BS-4042 / dev with that single hunk settled.

## Steps (developer runs these; agents may not merge in product repos)

In `brompton-vsf-bs4042`, on `feature/BS-4042-minimatch-brace-expansion-upgrade`:

```powershell
git fetch origin
git merge origin/dev
# package.json auto-merges; yarn.lock reports a conflict
Copy-Item "..\.scratch\work\BS-4042\conflict-resolution\yarn.lock" yarn.lock -Force
yarn install --frozen-lockfile
yarn why minimatch; yarn why sharp
git add yarn.lock
git commit
git push
```

`yarn install --frozen-lockfile` passing proves the hand-resolved lockfile matches
`package.json`. If it fails, run plain `yarn install` and commit the lockfile it writes.
Then confirm `yarn why minimatch` shows 3.1.5 / 5.1.9 / 9.0.9 and `yarn why sharp` shows 0.35.6.
