# Handoff: leaving Alokai Cloud (Brompton e-commerce)

*Prepared 16 Nov 2026 by Yasas Karunarathna, with Claude Code. Next milestone: **ARB on Friday 20 Nov 2026**, to decide between self-hosting and a rewrite.*

## In one paragraph

Brompton's headless storefront has three parts:
- **`brompton-vsf`**: Vue Storefront 2, Nuxt 2, Vue 2;
- **BigCommerce**: 11+ storefront channels;
- **Bloomreach**: CMS and engagement.

Today it is hosted on **Alokai Cloud for £32k/yr** (Apr 2026–Mar 2027). The goal is to **self-host on Azure** and stop paying Alokai by rewriting the commercial (`@vsf-enterprise`) parts.

The analysis says this is **feasible without a full rewrite**:
- The **BigCommerce integration** (29 methods) **must be rewritten in every option**, clean-room.
- Whether the **~10% of production code that came from Alokai's enterprise theme** can be kept depends on the **Alokai contract**. The team hasn't seen the contract beyond clause 2.2.
- That answer decides between:
  - **Option A**: self-host the current app, about 10–14 weeks;
  - **Option B**: rebuild the frontend on Nuxt 4, about 5–8 months.

Nuxt 2/Vue 2 have been end-of-life since 2023–24, so B is needed eventually anyway.

## Read in this order

| # | File | Why |
|---|---|---|
| 1 | `01-arb/ARB-brief.md` | Decision paper for Friday: options, recommendation, risks, actions |
| 2 | `01-arb/alokai-contract-questions.md` | 29 questions for legal / procurement / Alokai. ⏰ Notice period first. |
| 3 | `01-arb/analysis-addendum-2026-11-16.md` | New analysis: Alokai news re-check, theme-code breakdown, Nuxt 4 sizing inputs, plan for the remaining 26 methods |
| 4 | `02-analysis/alokai-self-hosting-revalidation.md` | Main 28 Oct report: licensing facts, dependency map, Azure architecture, spike and parity results (§7) |
| 5 | `context/alokai-agreement-clause-2.2.md` | The only contract text we have, with an initial reading |
| 6 | `03-spike/README.md` | What was prototyped, where it lives, its status |
| 7 | `04-transcripts/` | Full history, if you need the reasoning |

## What's in the archive

```
01-arb/            ARB brief, contract questions, analysis addendum
02-analysis/       28 Oct revalidation report; per-file theme-derivation data (TSV);
                   Jan 2026 audit output + script (superseded; kept for history)
03-spike/          snapshot of the uncommitted spike code (3 in-house methods, tests, parity harness)
04-transcripts/    claude-code-session-transcript.md   readable transcript of the Oct–Nov Claude Code session
                   raw/…jsonl                          raw export of the same session
                   jan-2026-claude-chat-shared.txt     text of the original Jan 2026 claude.ai chat
                                                       (share link: https://claude.ai/share/e3d244f2-be75-44e9-ad51-a94cf748fb75)
context/           clause 2.2 transcription
```

**Not included:** the three repos (`brompton-vsf`, `brompton-integrations`, `brompton-cornerstone`). Get them from source control.

**Secrets:**
- The transcripts were redacted. The Alokai npm registry username and password, which appeared in a command output, are replaced with `[REDACTED:…]`.
- No `.env` values are included.

## Where things stand

**Done:**
- Licensing research, re-checked 16 Nov: no changes since Oct 2025.
- Dependency audit of all three repos.
- Azure target architecture.
- Theme-code measurement.
- A 3-method clean-room spike with 36/36 sandbox parity.

**Not done:**
1. **The contract.** Get the full agreement and the agency contracts; answer the contract questions. This is the gating item.
2. **Notice period / renewal date.** Possibly urgent.
3. **Legal sign-off on the clean-room approach,** including whether the parity harness may be used again (Q20–21).
4. **Spike code.** Uncommitted in `brompton-vsf` on Yasas's machine. Decide: keep on a branch, or delete.
5. **Security housekeeping.** Neither item is known to be done:
   - rotate the Alokai npm credentials committed in `brompton-vsf/.npmrc`;
   - plan rotation of the secrets baked into Alokai-hosted images.
6. **Repo hygiene.** Delete the orphaned `integrations/src/tradePlatform/` and `integrations/src/bikeRegistration/tradePlatformService.ts`; they break `yarn build`.
7. **Azure cost.** Price it in the Azure calculator: Cloudflare vs Front Door Premium, P1v3 instance count.

## How to continue after the ARB

**If Option A** (theme code may be kept):
1. Implement the remaining 26 methods (see the addendum §4 for classes and callers):
   - clean-room;
   - reuse Brompton's own `customer-data` JWT helpers for customer-scoped methods;
   - add server-side ownership checks.
2. Replace enterprise types, enums and constants (~100 files). Generate types from BigCommerce OpenAPI.
3. Replace the `@vue-storefront/core` helpers.
4. Azure IaC with Terraform:
   - App Service (frontend + middleware, slots);
   - Key Vault;
   - App Insights;
   - ACR;
   - Cloudflare or Front Door with `/api/*` routing and `X-Forwarded-Host` passthrough.
5. Regression with the Playwright suites per storefront, then a canary DNS cut-over per channel.
6. Remove `@vsf-enterprise/*` and the `registrynpm.storefrontcloud.io` registry. Pin `@vue-storefront/middleware` to 4.x.

**If Option B** (Nuxt 4 rebuild):
- Steps 1 and 4 above still apply unchanged; the integration and BFF carry over.
- Start with a 1–2 week sizing spike: port one vertical (PDP → cart) to Nuxt 4 + Storefront UI 3.
- Then plan the port and negotiate an Alokai bridge (extension, or a licence-only deal).

## Useful facts

- **BigCommerce sandbox:** "Brompton Bicycle Limited EU Sandbox 2", `checkout-dev.brompton.com`. This is the store configured in `brompton-vsf/.env` (`NUXT_ENV_NAME=dev`).
- **Storefront channels:**

  | Storefront | Channel ID | Storefront | Channel ID |
  |---|---|---|---|
  | US | 1376287 | ES | 1439431 |
  | SG | 1376288 | IT | 1439433 |
  | UK | 1423760 | BE | 1439435 |
  | FR | 1439353 | NL | 1439437 |
  | DE | 1439424 | GLOBAL | 1539772 (no category tree) |
  | | | JP | 1539792 |

- **Middleware:** runs on port 8181. The frontend calls `POST /bigcommerce/{method}` through Brompton's own `$bigcommerce` proxy (`plugins/bigcommerce/index.ts`), sending the `x-bigcommerce-channel-id` and `x-locale` headers.
- **Current Alokai Cloud deploy:** `.github/workflows/deploy-vue-storefront-cloud.yml`. It pushes images to `registry.vuestorefront.cloud` and calls `farmer.storefrontcloud.io`.
- **Checkout** stays on the BigCommerce-hosted Cornerstone theme. It redirects back to the headless site via the `vsf-site-url` cookie.
