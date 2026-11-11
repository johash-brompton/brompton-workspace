# `BS-3795` — DE checkout issues (Bug Triage & Probable RCA Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **⚠️ FRONTIER MODEL ESCALATION RECOMMENDED**: the customer failure sits in BigCommerce checkout (`checkout.js`), including the subscription address gate and the JobRad payment branch. Use the largest available model for `/implement-ticket`.
> **Status**: `BLOCKED_ON_PO` (`2` GREEN / `1` RED). Jira shows the ticket released in Website v25.42.0 on 5 November 2026, but the Austria half has no recorded fix or check.
> **Type**: `BUG` | **Severity**: `HIGH` | **Priority**: `P2` | **RCA Confidence**: `MEDIUM`
> **Disposition**: `Schedule in Sprint`
> **Jira**: [`BS-3795`](https://brompton.atlassian.net/browse/BS-3795) | **Parent Epic**: none
> **Jira status today**: `100. Released/Done` (resolved 5 November 2026, fix version Website v25.42.0, Asitha Navaratne, 4 story points, Website dev sprint 42). Jira priority name is `Must`. The Technical Analysis field says only that Asitha will give the full fix details.
> **Verified Codebase**: `brompton-cornerstone` branch `dev` @ `8f8f586d` (`2026-11-04`; the line numbers in the sections below were read at `25dff781` and describe the code before PRs #184 and #187); Onfido address shape on `brompton-integrations` branch `dev` @ `edfdf56` (`2026-06-24`); channel-list type on `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Bug Walkthrough & Probable Root Cause Analysis (RCA)

### 1.1 Intake Summary & Observed Symptom vs. Expected Behavior

David Tidy filed this bug on 8 October 2026 against the German shop checkout at `de.brompton.com`. Checkout is the BigCommerce Stencil theme in `brompton-cornerstone`: Handlebars templates plus browser JavaScript. Vue Storefront (Alokai) is the Nuxt shop customers use to browse. It still matters here because checkout asks that shop for the market's settings and for the identity-check result. There is no parent epic, no acceptance criteria, no attachment, and no linked issue. Kamil Stepien's comments on 12 and 14 October only say that Asitha is still to look at it. Nothing withdraws either customer outcome.

The ticket names two failures. An Austrian customer on the German shop cannot find Austria in the address form, so they cannot enter a shipping or billing address and cannot place an order. Separately, a German subscription customer who has already passed the identity check reaches checkout, and the shipping address taken from that check will not validate, so checkout never moves on to billing and payment. Onfido is the identity-check provider. David could not reproduce the subscription failure, because production needs a German identity document. His note says the failures started in August, when a business-to-business checkout change began checking dealer addresses, and that ordinary non-subscription orders do not have this step. The ticket records no browser, device, build, or HTTP status.

A read-only Jira search for other bugs mentioning Onfido, Austria, or subscription checkout did not find a duplicate. `BS-3389` ("DE Subscription orders not working as Jobrad appears available", status Dev Blocked) is a related German subscription payment bug with a different symptom. `BS-1558`, `BS-1356`, and `BS-485` are released and describe earlier Onfido or subscription-email failures.

| Field | Value |
| :--- | :--- |
| **Observed Symptom** | On `de.brompton.com`, Austria is missing from the checkout address form, and a verified German subscription address will not pass checkout validation. |
| **Expected Behavior** | An Austrian customer can enter shipping and billing and place an order. A verified German subscription address continues to billing and payment. Ordinary non-subscription checkout stays as it is. |
| **Actual Behavior** | Austrian customers cannot add the address correctly and cannot order. Subscription checkout stops at the address step. The reporter could not reproduce the second failure. |
| **Environment / Storefront** | German shop only (`de.brompton.com`). No browser, device, or build recorded. The other ten storefronts are not mentioned. |
| **Reproducibility** | Austria: reported as the current customer experience, with no second confirmation in the ticket. Subscription: not reproduced by the reporter (needs a German identity document in production). |
| **Duplicate Check** | No duplicate. Related, different symptom: `BS-3389` (JobRad shown on a German subscription). |
| **Failure Source** | Application defect for the subscription match. The missing Austria value is an environment / channel-list gap until the live German list is read. The August dealer-address theory is not present in this theme. |
| **Defect Category** | Functional. The subscription path also blocks payment, so the blast radius includes the checkout payment step. |

### 1.2 Causal Chain: From Symptom to Probable Root Cause

Checkout loads in the visitor's browser. BigCommerce paints the form. Our theme then changes it. After the shop returns the channel settings, `validateShippingCountries` runs for every basket when the allowed-country list is non-empty (`checkout.js:25`, `checkout.js:278-292`). A channel metafield is a setting stored on that market's BigCommerce sales channel, here namespace `Channel Locations` and key `allowedShippingCountries`. The shop turns that into `channelLocationsAllowedShippingCountries` and does not strip extra fields. The theme then asks BigCommerce for human-readable country names and `limitShippingCountries` deletes the shipping options BigCommerce drew, writing one option per row (`checkout.js:295-313`). There is no line that names Austria. The billing country dropdown is a different field. This script never rewrites it.

The same function can also stop a non-subscription customer whose saved address shows a country name that is not on that list: Continue is disabled (`checkout.js:325-333` and `checkout.js:336-341`) and a collapsed shipping step is clicked back open (`checkout.js:362-372`). A subscription basket skips only the Continue disable, because `verifiedSubscriptionAddress` is already set (`checkout.js:339`).

Only a logged-in subscription basket loads the Onfido address and calls `handleSubscriptionCheckout` (`checkout.js:30-42`). The stored country is copied unchanged from Onfido. The verification unit test expects the three-letter form `GBR` for the United Kingdom (`verificationWebhookProcessorService.test.ts:65-77`). A German address would arrive as `DEU` by that same path. The allowed-country type in the shop only declares `iso` and `countryName` (`composables/useConfiguration/types/index.ts:38-41`). The only in-repo sample is a fake country, Narnia, with those two fields. `populateSubscriptionAddress` selects a row only when `iso3` equals the stored country, then disables the field (`subscriptionValidate.js:64-67`). The gate that blocks payment does not read the inputs. It reads the shipping summary card and looks up the country name the same way (`subscriptionValidate.js:10` and `subscriptionValidate.js:28-29`). A miss returns false, and checkout clicks the customer back to shipping (`checkout.js:115-118`). On the payment step it also requires the billing summary text to match the shipping summary (`checkout.js:125-128`). The "same as billing" checkbox is disabled and never ticked (`subscriptionValidate.js:73-75`).

JobRad is the German employer bike-leasing payment method. It is offered only when the market name is Germany (`checkout.js:647-660`). The production theme setting `display_jobrad_for_austrian_addresses` is false (`overrides/config/config-prod.json:370`), so an address whose country is already Austria does not get a JobRad option. That setting does not add or remove Austria from the dropdown. There is no dealer-address function in `checkout.js`, and `dev` has no August commit on that file.

```mermaid
flowchart TD
    Symptom["de.brompton.com: Austria missing, or a verified subscription address will not continue"] --> Signal["Theme rebuilds the shipping country list, then subscription checkout looks up iso3"]
    Signal --> Candidate["Probable cause: live German list omits Austria, and rows typed as iso plus countryName cannot match DEU"]
    Candidate --> Verify["Read the live German allowedShippingCountries metafield and one verified address country before editing"]
```

#### Key Culprit / Related Code Snippets

Shipping options are replaced by the channel list. Austria appears only when that list includes it.

```295:313:brompton-cornerstone/assets/js/theme/checkout.js
    limitShippingCountries() {
        this.onElementRendered('[name="shippingAddress.countryCode"]', () => {
            const element = document.querySelector('#countryCodeInput');
            const elementBackup = Array.from(element.children).find(child => child.value === '');

            const { channelLocationsAllowedShippingCountries } = this.config;

            element.innerText = '';
            element.add(elementBackup);

            for (let i = 0; i < channelLocationsAllowedShippingCountries.length; i++) {
                const newOption = document.createElement('option');
                const newOptionConfig = this.config.channelLocationsAllowedShippingCountries[i];

                newOption.value = newOptionConfig.iso;
                newOption.text = newOptionConfig.countryName;

                element.add(newOption);
            }
        });
```

The subscription country is chosen with a three-letter code the list type does not declare. "Same as billing" is disabled and left unticked.

```64:75:brompton-cornerstone/assets/js/theme/custom/subscriptionValidate.js
    if (country) {
        const countryValue = channelLocationsAllowedShippingCountries.find(ctry => ctry.iso3 === verifiedAddress.country)?.iso;
        changeSelectValue(country, countryValue);
        country.disabled = true;
    }
    if (state && verifiedAddress.country === 'USA') {
        changeSelectValue(state, verifiedAddress.state);
        state.disabled = true;
    }
    if (sameAsBilling && !sameAsBilling.disabled) {
        sameAsBilling.disabled = true;
    }
```

Onfido stores the country it was given. The test locks that value as `GBR`.

```140:149:brompton-integrations/verification/functions/verification/src/service/verificationWebhookProcessorService.ts
  private getCustomerAddress(applicant: Applicant) {
    return {
      first_name: applicant.first_name,
      last_name: applicant.last_name,
      line_1: applicant.address.line1,
      city: applicant.address.town,
      state: applicant.address.state,
      postcode: applicant.address.postcode,
      country: applicant.address.country,
    };
  }
```

### 1.3 RCA Hypothesis Table

> **Epistemic Rule**: The Probable Root Cause is a **hypothesis** until the Next Verification Step passes. Do not state it as confirmed fact at Medium confidence.

| Field | Content |
| :--- | :--- |
| **Probable Root Cause Hypothesis** | Both reports sit on the German channel allow-list. If that live list is non-empty and omits Austria, `limitShippingCountries` removes Austria from the shipping dropdown for every basket, and a saved Austrian address can have Continue disabled. Billing is a separate BigCommerce country list, so a missing billing option is an admin country setting. If the same rows have `iso` and `countryName` but no `iso3`, a German Onfido country of `DEU` cannot be selected or matched, so subscription checkout is sent back to shipping. Ordinary baskets never enter `handleSubscriptionCheckout`. |
| **Confidence** | `MEDIUM`. The shipping replacement and the fail-closed `iso3` lookup are in the code. The live German metafield and a real verified address were not read, and the subscription failure was not reproduced. |
| **Supporting Evidence** | `checkout.js:278-313`, `checkout.js:114-149`, `subscriptionValidate.js:3-75`, `useConfiguration/types/index.ts:38-41`, `verificationWebhookProcessorService.ts:140-149`, unit expectation `country: 'GBR'` at `verificationWebhookProcessorService.test.ts:76`. Graphify on the cornerstone graph shows `validateShippingCountries` calls `limitShippingCountries`, and `handleSubscriptionCheckout` calls both subscription functions. `git diff dev origin/main` is empty for `checkout.js` and `subscriptionValidate.js`. |
| **Alternative Hypotheses** | 1. The metafield is empty, so the theme never rebuilds shipping, and BigCommerce's own shipping and billing countries for the German channel omit Austria. That can explain the first symptom only. 2. `sameAsBilling` stays unticked, so the payment-step text compare fails even after the country matches. 3. Disabled fields are not posted by the checkout form, and BigCommerce rejects the step outside this theme. 4. A dealer-address rule exists only in BigCommerce admin. `checkout.js` has no such function and no August commit on `dev`. |
| **Next Verification Step** | In BigCommerce, read the German channel metafield namespace `Channel Locations`, key `allowedShippingCountries`, and the store's billing countries. Check whether `iso` `AT` is present, and whether the Germany row has `iso3` `DEU`. Then read one verified German `onfido_verification_address` and confirm `country` is `DEU`. No production order is required. Do not edit the theme until that payload is seen. |

---

## 2. How to Defend This Triage & Fix Plan (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Triage Pitch (Classification, Severity vs. Priority & Disposition)

- **Point 1 (What is broken & where)**: On the German checkout, the theme rebuilds the shipping country list from the channel allow-list, and subscription checkout accepts the Onfido country only when that list has a matching three-letter `iso3`. The theme does not contain a dealer-address check.
- **Point 2 (Severity vs. Priority, kept separate)**: Severity is high because an Austrian customer cannot place an order and a verified German subscription cannot leave shipping, while ordinary German checkout is described as still working. Priority is P2 because the defect has been known since August, it is already In Dev, and it is not a whole-shop outage. Jira's priority name `Must` was not copied onto this score.
- **Point 3 (Disposition & blockers)**: Schedule it in the sprint. Product has already stated both outcomes. Read the live German country list before editing, because that one payload decides whether Austria is a data change, a billing-country change, or both, and whether `iso3` is already present.

### 2.2 Why This Fix Is the Simplest Surgical Path (Ponytail Ladder & Invariants)

- **What we reuse**: This story reuses `validateShippingCountries`, `populateSubscriptionAddress`, and `checkShippingAndBillingMatchVerifiedAddress`. The allow-list and the Onfido address are already loaded. Jest already runs with `npx jest` under `assets/js/test-unit/`. No new package. The theme has no ISO country library, so the country match should prefer a row's own `iso3`, then a small fallback map for the storefront countries plus Austria.
- **Alternative we rejected & why**: Hardcoding Austria into `limitShippingCountries` would fight the channel list every market already uses. Rewriting stored Onfido countries from `DEU` to `DE` would change customer records that checkout can translate. Changing `addJobRadPayment` is outside the bug. Hunting a dealer-address function is the wrong first edit, because `checkout.js` does not contain one.
- **System invariants protected**: Non-subscription baskets must not enter the Onfido lock. JobRad in production must stay hidden when the address country is Austria. The billing dropdown stays on BigCommerce's own list unless admin adds Austria there. Do not log the identity-check address, and do not add a new analytics event that carries the customer's name, email, or phone.

### 2.3 Likely Questions in Triage / Standup & Your Ready Answers

1. **Q: *"David thinks the August dealer-address change broke subscriptions. Should we start there?"***
   - **Your Answer**: *"There is no dealer-address check in `checkout.js`, and that file has no August commit on `dev`. The subscription gate already fails when the stored country is `DEU` and the allowed-country row has no `iso3`. Read the live German list first."*
2. **Q: *"The ticket is already In Dev at 1 point and Jira says Must. Why is priority P2?"***
   - **Your Answer**: *"Severity stays high because those customers cannot finish an order. Priority stays P2 because this has been open since August, the subscription case was never reproduced, and the live country list has not been read. It should stay in the current sprint. It is not an emergency hotfix of the whole German checkout."*
3. **Q: *"If we add Austria, do Austrian customers get JobRad?"***
   - **Your Answer**: *"Not in production. `display_jobrad_for_austrian_addresses` is false, and `addJobRadPayment` skips JobRad when the consignment or billing country is `AT`. The bug does not ask us to change that. Dev and stage currently show JobRad for those addresses, which is existing config, not this fix."*

---

## 3. Root Cause Verification & Fix Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Observed Failure / Scenario**: Literal Jira/QA wording.
> - **Codebase Reality & Root Cause**: Verified behavior at `25dff781` / `edfdf56` / `0a068e28`, plus the candidate cause.
> - **Proposed Fix / Fallback**: Provisional until the live list is read.

| # | Observed Failure / Scenario | Codebase Reality & Root Cause | Fix Feasibility & Confidence | Blast Radius & Shared Callers | Proposed Fix / Fallback | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG1** | Austrian customers on `de.brompton.com` do not have Austria in the checkout address form, so they cannot add a postal or billing address and cannot place an order. | `limitShippingCountries` rebuilds only the shipping dropdown from the channel list (`checkout.js:295-313`). A non-matching saved country can disable Continue and reopen shipping (`checkout.js:316-373`). Nothing deletes `AT`. Billing is not rewritten. The live German list is not in the repo. JobRad's Austrian flag does not edit the dropdown (`checkout.js:647-660`). | The theme can show any `iso` present on the channel list. Billing depends on the store's own country list. Confidence that the theme itself deletes Austria is low. Confidence that the missing value is in one of those two lists is medium. | Every market whose allow-list is non-empty uses this replacement. My Account shipping in Vue Storefront also receives that list (`ShippingDetails.vue:19`) and does not call `limitShippingCountries`. Adding Austria to the German metafield would show it there too. | Read both live lists. Add Austria only on the list that is missing it. Leave the production JobRad flag false. Do not special-case `AT` inside the loop. | `RED` (no fix or live-list read recorded; see `po-questions.md`) |
| **BUG2** | A German subscription order that has passed the identity check fails address verification and cannot reach billing and payment. | Onfido country is three letters (`GBR` in the unit test). The form, the summary check, and the warning all look for `iso3` (`subscriptionValidate.js:10`, `subscriptionValidate.js:28-29`, `subscriptionValidate.js:64-67`, `checkout.js:137-148`). A miss returns the customer to shipping. `sameAsBilling` is disabled and not ticked. | Feasible in `subscriptionValidate.js` plus the warning condition in `handleSubscriptionCheckout`. Superseded by PRs #184 and #187 (locale-aware country-name match plus a retried address fill, released in v25.42.0). The `iso3` map in the next column was not built. | `handleSubscriptionCheckout` is subscription-only. The same helper will run for every subscription market, so the fallback map must include the storefront countries, not only Germany. There is no unit test for this file today. Jest itself is already installed. | Match `iso3` when the row has it, otherwise map `DEU` onto the existing `DE` row with a small storefront map. Tick "same as billing" before disabling it. Do not rewrite historical Onfido records. | `GREEN` (shipped differently; David Tidy's UAT result is not in Jira) |
| **BUG3** | Regular orders that are not subscriptions do not have this address validation step and are unaffected. | Non-subscription baskets never call `handleSubscriptionCheckout` (`checkout.js:30-43`). They still get the shipping-country replacement when the list is non-empty. | Keep the Onfido fill and the summary match inside the subscription branch. | Shared file `checkout.js` also owns CycleScheme, JobRad, and the country replacement. The JobRad and CycleScheme functions stay untouched. | Add a regression check that the country helper is only used from the subscription path, and do not edit `addJobRadPayment` or `addCycleSchemePayment`. | `GREEN` |

**Fail loud:** the live German `allowedShippingCountries` value was not read. This brief cannot say whether Austria is absent from that list, absent only from billing, or absent from both. It also cannot see a BigCommerce admin address-validation switch. `subscriptionValidate.js` has no unit test, so the three-letter mismatch is proven by reading the lookup, not by a failing test run. `lang/de.json` `checkout` has only `title` (`lang/de.json:36-38`). The English warning sentences are in `lang/en.json:39-40`. A successful address should not show them.

---

## 4. 3-Bucket Bug Triage & Disposition Summary

### Bucket A — Confirmed & Reproducible in Code (No QA/PO Blockers)

- **Sync 2026-11-07 (Jira comments of 2 to 4 November, a description edit, and the release).** Kamil Stepien wrote on 2 November that Onfido fills the checkout address fields, that for Germany the fields end up greyed out but empty, that the cause could be format or translation, and that Asitha should check the Swiftcomplete address script (UK UAT only) and compare the Onfido payload with Randem Retail data. Udana Rathnayaka tested in DEV on 3 November, and Asitha merged to UAT on 4 November for David Tidy to test. Jira moved the ticket to `100. Released/Done` on 5 November. No comment mentions Austria again, and none reports David Tidy's UAT result.
- **What shipped, read from `origin/dev` @ `8f8f586d`.** PR #184 (`7c4cd041`, 20 October) and PR #187 (`e508ee6a`, 3 November), both by Asitha Navaratne, changed `checkout.js` and `subscriptionValidate.js` and added `subscriptionValidate.spec.js`. Checkout now matches a country by its English name or by its name in the browser language, through `localizedCountryName` and `displayedCountryMatches` (`subscriptionValidate.js:3-20`, used at `checkout.js:309`, `361`, `369`, `398`). `queueSubscriptionAddressFill` retries the address fill up to 10 times, 150 ms apart, until the country and province options exist (`checkout.js:153-176`, `subscriptionValidate.js:73-117`). The cause was therefore not the three-letter `iso3` gap described below: a German browser shows `Deutschland`, which never equalled the English `countryName`, and the fill ran before the province list rendered. The proposed `iso3` fallback map, the "same as billing" tick, and the German warning strings were not shipped. The `iso3` lookups at `checkout.js:131` and `subscriptionValidate.js:29` and `:83` are unchanged, and `lang/de.json` `checkout` still has only `title`.
- **Sync 2026-11-10, Asitha Navaratne's root-cause comment (10 November 2026).** He says the subscription failure had two causes. First, the Onfido country code reached Cornerstone in a different format than expected (`Deu` rather than `DE`). Second, the German Onfido result carries an extra `state` address field that other channels lack. Cornerstone fills the address fields in order, and filling `state` clears the fields filled before it. Because those fields are disabled so the customer cannot edit them, the customer was stuck at the address step. This confirms the country-code half of the hypothesis below, in a different form than the `iso3` row gap. The comment is the developer's account and was not checked against the code. It still says nothing about Austria, so the PO question is unchanged.
- **Austria is not addressed by either PR.** Neither diff touches `limitShippingCountries` (now `checkout.js:327`), the German metafield, or the billing countries, and no comment says anyone read the live German list. The question is in `po-questions.md`.

- **Austria must be selectable for shipping and billing on the German checkout.** Settled by David Tidy's description on 8 October 2026. No epic, story notes, or later comment contradicts it. The theme does not name Austria. JobRad's production flag only decides the payment method after the address is already Austria.
- **A verified German subscription address must be accepted and must continue to billing and payment.** The code already defines a pass as street, city, postcode, and country name (`subscriptionValidate.js:19-30`). It fails closed when `iso3` is missing.
- **Ordinary non-subscription checkout stays out of the Onfido lock.** The bug says so, and `handleSubscriptionCheckout` is only called from the subscription branch (`checkout.js:35-41`).
- **The August dealer-address theory is not a product question and is not the first code change.** `checkout.js` has no dealer-address function and no August commit on `dev`.
- **JobRad stays hidden for an Austrian address in production.** The bug does not ask to offer JobRad to Austria.
- **Warning copy does not need a new sentence.** English text already exists. Add the German strings from those English sentences when the change touches the warning, keeping the `/country/` token.

### Bucket B — Missing Evidence, Environment, or Upstream Constraints (Escalated in `po-questions.md`)

- **The live German allow-list and the store billing countries have not been read.** This is an engineering check inside BigCommerce, not a question for Product or QA. QA cannot see the metafield by retrying the form, and a German identity document is not required to read it. The Austria row in the matrix stays `RED` until that read happens. A German-ID reproduction of the subscription failure would still help on stage after the code fix. It is not a gate, because a Jest fixture can exercise `DEU` against a row that has no `iso3`.

### Bucket C — Product Behavior / Priority Decisions Needed (Escalated in `po-questions.md`)

- **Austria after the release (added in the 7 November 2026 sync).** Product must say whether Austria now works on the German checkout, or whether it becomes a separate bug. The fix that shipped covers only the subscription address step.
- Earlier finding, still true: No second active requirement says Austrian customers should be blocked, or that a verified subscription address should be rejected.
