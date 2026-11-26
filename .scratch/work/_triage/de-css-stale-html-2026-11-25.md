# Triage: de.brompton.com loads without CSS (2026-11-25)

No Jira ticket exists (JQL on BS, last 14 days, found nothing). This note is the only artifact. Create a Bug if the team wants one.

## 1. Observed symptom
`https://de.brompton.com/` renders unstyled. `at.brompton.com` 301-redirects to de, so Austria sees the same page.

## 2. Verified evidence (probed 2026-11-25 ~07:30 UTC, live curl)
| Check | Result |
| --- | --- |
| `de` HTML response | `cf-cache-status: HIT`, `Age: 3833`, `Cache-Control: public, max-age=14400` (4 h) |
| CSS in the cached HTML | `/_nuxt/css/722234f.css` and `/_nuxt/css/6c97afb.css` return **404** (`/* style not found */`) |
| JS in the cached HTML | all 14 `/_nuxt/*.js` chunks return **404**, so the page also cannot hydrate |
| HTML fetched with a cache-buster (`cf-cache-status: MISS`) | references `3618ea1.css` and `e7fdfe2.css`, all 10 CSS files return **200** |
| fr, nl, us, es | cache age under 10 min, new hashes, 0 broken assets |
| ch, dk, se, pl, ie | redirect to `global.brompton.com`; my broken-count for them was a false positive |

## 3. Did a recent merge cause it?
Partly. A merge is the trigger. The merge's code is not defective.

- `brompton-vsf` PR #1832 "Merging to stage (#1827)" landed on `main` at 2026-11-25 12:22 IST. Workflow run `45563800507` (Deploy to VSF Cloud, `main` → `prod`) succeeded at about 06:59 UTC.
- It changed `CountrySelector.scss`, `Header.scss` and related Vue files. That moved the content hashes of the two big CSS bundles and every JS chunk.
- The de HTML was cached at about 06:26 UTC (07:30 minus 3833 s), before the deploy finished. After the deploy the old hashed files were gone from the origin, so the cached HTML points at files that no longer exist.
- The new build is healthy: a cache-busted fetch loads every CSS file with 200.

## 4. Classification
- Failure source: Environment / Config (stale CDN cache across a deploy).
- Defect category: Regression (deployment side effect).
- Severity: HIGH (a whole market unstyled and without JS). Priority: P1 until the cache is cleared, then P3 for the prevention work.
- Confidence: HIGH that the stale cached HTML is the direct cause. MEDIUM on why only de/at were left stale while fr, nl, us and es refreshed (likely a partial purge or traffic-driven refresh; not verified).

## 5. Next steps
1. A person with Cloudflare access purges the cache for `de.brompton.com` (and its `/` path). This ends the incident. Agents cannot do this.
2. Re-run `curl -sI https://de.brompton.com/` and confirm `Age` is small and the CSS links return 200.
3. Prevention: the prod deploy should purge the HTML cache, or the old build's `/_nuxt/` files should stay available for a grace period. `nuxt.config.js:126-128` sets `/` to `max-age=1800, s-maxage=86400, stale-while-revalidate=86400`, so also find where the 4 h header comes from (not traced; Cloudflare rule or VSF Cloud setting). `.github/workflows/deploy-vue-storefront-cloud.yml` has no purge step.

## 5b. Resolved
Kanishka (DevOps) cleared the Cloudflare cache for de. Re-probe afterwards: fresh HTML (Age 157 s), all 24 CSS and JS assets return 200. The prevention work in step 3 is still open.

## 6. Not verified
- Whether Cloudflare was purged for other markets, and by whom.
- Whether any user actually saw other markets' stale pages before ~07:20 UTC.
- Browser-rendered view of the fresh build (checked by HTTP status only).

Verified Codebase: `brompton-vsf` `origin/main` @ `9f53b017`, `origin/dev` @ `91b8ceff`, local HEAD `7bb3969e` (feature branch, not used for citations).
