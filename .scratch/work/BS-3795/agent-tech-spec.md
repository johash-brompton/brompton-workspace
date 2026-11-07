# `BS-3795` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact files, interfaces, and Red-Green steps.
> **Jira paste**: Use the Tier M Three-Amigos copy in `jira-tech-analysis.md` instead.
> **Draft gate**: Severity is high and the root-cause confidence is medium. A person should review this draft, and someone should read the live German country list, before `/implement`.
> **Superseded in part (sync 7 November 2026)**: Jira shows BS-3795 Released/Done in Website v25.42.0. PRs #184 (`7c4cd041`) and #187 (`e508ee6a`) on `brompton-cornerstone` `dev` @ `8f8f586d` fixed the German subscription step by matching the country through its browser-language name (`displayedCountryMatches`, `localizedCountryName`) and by retrying the address fill until the country and province options exist (`queueSubscriptionAddressFill`), with a new `subscriptionValidate.spec.js`. The `iso3` fallback map, the "same as billing" tick, and the `de.json` strings in Sections 3, 4, and 9 were not built, and Austria was not touched. Read those sections as the unshipped design, and treat the Austria row as open until Product answers the question in `po-questions.md`.

---

# Technical Analysis — BS-3795: DE checkout issues

- **Target Repository**: `brompton-cornerstone`
- **Base Branch & Verified Commit**: `dev` @ `25dff781` (`2026-03-19`). Onfido country shape checked on `brompton-integrations` `dev` @ `edfdf56`. Channel-list type checked on `brompton-vsf` `dev` @ `0a068e28`.
- **Specification Basis**: Final agreed customer outcomes from the bug text. The Austria edit target is a working fallback until the live German country list is read. Root-cause confidence is medium.

---

## 1. Executive Summary & Target Repositories

On the German shop, Austrian customers cannot find Austria in checkout, and a verified German subscription address does not get as far as billing and payment. The probable cause is in the BigCommerce checkout theme, not in a dealer-address check. Shipping countries are rebuilt from the German channel's allowed-country list, which is not stored in the repository, and subscription checkout only accepts the identity-check country when that list has a matching three-letter code. The code change belongs in `brompton-cornerstone`. The identity-check service should keep storing the three-letter country, and the Vue shop does not need a code change. Read the live German list before editing, because that payload decides whether Austria is missing from shipping, from billing, or from both.

## 2. System Invariants & Cross-System Contracts

- **External Data Contract (Randem / Salesforce / Bloomreach / BigCommerce)**: The shipping dropdown is the BigCommerce channel metafield namespace `Channel Locations`, key `allowedShippingCountries`, loaded through the shop as `channelLocationsAllowedShippingCountries`. The shop type declares `iso` and `countryName` only. A three-letter `iso3` would survive if the live value contains it, because the shop parses the JSON as it is stored. Onfido's country is stored unchanged. The unit test expects `GBR`, so a German address is expected as `DEU`. Billing countries are BigCommerce's own store list. This theme never rewrites that dropdown.
- **Nuxt 2 SSR vs. Client Hydration Boundary**: No Nuxt state is involved. This JavaScript runs in the browser after BigCommerce paints checkout. Vue Storefront only supplies the channel settings and the saved identity-check address.
- **Invariants Protected**: A non-subscription basket must not enter the identity-check address lock. Production must keep JobRad, the German employer bike-leasing payment, hidden when the address country is Austria. UK CycleScheme must stay on its own gate. Do not hardcode Austria inside the shared shipping loop. Do not rewrite historical identity-check records.

## 3. Implementation Approach (Ponytail Minimalism Ladder)

1. **Step 1**: Read the live German `allowedShippingCountries` metafield and the store billing countries. Add Austria only on the list that is actually missing it. If a Germany row already has `iso3` of `DEU`, stop and re-check the subscription hypothesis before changing code.
2. **Step 2**: In the checkout theme, resolve the allowed-country row by `iso3` when the row has it, then by `iso` when the stored country is already two letters, then by a small fallback from three letters to two letters for the storefront countries plus Austria (`DEU` to `DE`, `AUT` to `AT`, and the same for Belgium, France, Italy, Japan, the Netherlands, Singapore, Spain, the United Kingdom, and the United States). Use that one helper for the form, the summary check, and the subscription warning. Tick "same as billing" before disabling it, so the payment step can compare two copies of the verified address.
3. **Step 3**: Add the two existing English warning sentences to the German checkout language file, keeping the `/country/` token. Leave JobRad, CycleScheme, and the Onfido webhook untouched.

## 4. Exact Files to Modify & Create

| Action | File Path | Symbol / Component | Surgical Change Description |
| :--- | :--- | :--- | :--- |
| `MODIFY` | `brompton-cornerstone/assets/js/theme/custom/subscriptionValidate.js` | `findAllowedCountry`, `populateSubscriptionAddress`, `checkShippingAndBillingMatchVerifiedAddress` | Export one country resolver. Use it for the summary country name and the select value. Check "same as billing", then disable it. |
| `MODIFY` | `brompton-cornerstone/assets/js/theme/checkout.js` | `handleSubscriptionCheckout` warning branch only | Replace the `iso3` find around the warning with the shared resolver. Do not edit `addJobRadPayment`, `addCycleSchemePayment`, or `limitShippingCountries`. |
| `CREATE` | `brompton-cornerstone/assets/js/test-unit/theme/custom/subscriptionValidate.spec.js` | Jest | Fail first on `{ iso: 'DE', countryName: 'Germany' }` plus stored country `DEU`. Then cover `iso3` already present, `GBR`, `AUT`, and an unknown three-letter code that must still fail closed. |
| `MODIFY` | `brompton-cornerstone/lang/de.json` | `checkout.countryWarning`, `checkout.subscriptionCountryWarning` | Add German text for the existing English sentences, preserving `/country/`. |
| Data, not a file | German channel metafield and store billing countries | `allowedShippingCountries` | Add Austria on the list that omits it. Prefer `iso3` on the row as well, so the helper's first match works without the fallback map. |

## 5. Technical Blockers, Feasibility Ceilings & Story Dependencies

- **Open PO Questions**: None. Both customer outcomes are in the bug.
- **API / Platform Ceiling**: The theme cannot invent a billing country BigCommerce did not render. If billing omits Austria, that is a store country setting. The live metafield was not read, so the Austria code path must not be guessed. Disabled fields may not be posted by the checkout form. If a stage subscription still bounces after the country matches, that is the next check, not a reason to rewrite the Onfido record. There is no dealer-address function in this theme. A BigCommerce admin rule would sit outside the repository.
- **Story Build Order**: No parent epic. Do not fold in `BS-3389` (JobRad shown on a German subscription). That ticket has a different symptom.

## 6. Blast Radius & Multi-Market Impact (11 Storefronts)

- **Untouched Shared Callers**: `limitShippingCountries` runs for every basket on every channel whose allow-list is non-empty. This fix does not change that loop. `addJobRadPayment` and `addCycleSchemePayment` stay as they are. My Account shipping in the Vue shop reads the same allow-list and does not call this theme. Adding Austria to the German metafield will also offer Austria on that account form for the German channel.
- **11-Storefront Behavior**: The reported failures are the German shop. The country helper is shared by every subscription checkout, so the fallback map includes the United Kingdom, France, Belgium, Italy, Spain, the Netherlands, the United States, Japan, and Singapore as well as Germany and Austria. Markets with an empty allow-list never have their shipping dropdown replaced. Global is covered by the United Kingdom code in that map unless the live row already has `iso3`.

## 7. CMS, Environment & Configuration Dependencies

- **Bloomreach CMS (`vue-storefront/config`)**: None.
- **Translations (`lang/*.json`)**: `lang/en.json` already has `checkout.countryWarning` ("The address selected is not /country/ based") and `checkout.subscriptionCountryWarning` ("The verified address is not /country/ based"). `lang/de.json` `checkout` currently has only `title`. Add the German sentences with the same `/country/` token. A valid address must not show the warning.
- **BigCommerce Channel Metafields / Env Vars**: German channel metafield `Channel Locations` / `allowedShippingCountries`, plus the store billing countries. Production `display_jobrad_for_austrian_addresses` stays false. Dev and stage currently set that flag true. This bug does not change those files.

## 8. Security, PII/GDPR & Analytics Impact

- **Customer PII & Dealer Email Visibility**: The identity-check address contains the customer's name and address. Do not log it, and do not write it into a new analytics event. The existing checkout customer event stays untouched.
- **Bot Protection / Public Endpoint Risk**: No new public endpoint.
- **GTM `dataLayer` Hygiene**: No new `dataLayer` push. Do not add raw or hashed email, phone, or name.

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

- **Existing Locking Unit Tests (Must Stay Green)**:
  - `npx jest` for `brompton-cornerstone/assets/js/test-unit/`. None of those specs cover `checkout.js` or `subscriptionValidate.js` today. The Onfido unit test that expects `country: 'GBR'` must stay green because this fix does not change `brompton-integrations`.
- **New Red-Green Unit Tests to Write First**:
  - A Germany row `{ iso: 'DE', countryName: 'Germany' }` and stored country `DEU` does not resolve today, and does resolve after the helper.
  - A row that already has `iso3: 'DEU'` resolves without the fallback map.
  - `GBR` resolves to the United Kingdom row. `AUT` resolves to Austria. An unknown three-letter code still does not resolve.
  - "Same as billing" ends checked and disabled.
- **Postman & QA / Cloudflare Smoke Checks**:
  - On the German shop, Austria is present in the shipping dropdown and in the billing dropdown, and an Austrian non-subscription basket can continue.
  - A stage subscription whose saved country is `DEU` reaches billing and payment with the verified address, and the warning is not shown.
  - An ordinary German basket still checks out, and an Austrian address still does not show JobRad under the production flag.
  - UK CycleScheme checkout is unchanged.

---

## Internal Engineering Notes (Do Not Copy into Jira)

- **Human review before `/implement`**: Severity is `HIGH` and RCA confidence is `MEDIUM`. The Austria matrix row stays `RED` until the live list is read.
- **Frontier escalation**: The edit touches `checkout.js`, which also owns JobRad. The diff must stay inside `handleSubscriptionCheckout`'s warning condition.
- **Graphify**: The cornerstone graph under `.scratch/graphify/cornerstone` confirms `validateShippingCountries` calls `limitShippingCountries`, and `handleSubscriptionCheckout` calls `populateSubscriptionAddress` and `checkShippingAndBillingMatchVerifiedAddress`. There is no separate dealer-address node on that path.
