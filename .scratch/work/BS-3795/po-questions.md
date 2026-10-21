# `BS-3795` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: There is nothing to paste to Product or QA as a decision. Both customer outcomes are already stated in the bug. The unread German country list is an engineering check in BigCommerce. Do not send the internal notes below to Jira.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3795)

No product or QA decision is open on BS-3795. Engineering will read the live German country list before changing the checkout theme.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Austria on the German checkout**: David Tidy wrote that outcome on 8 October 2026. `limitShippingCountries` (`checkout.js:295-313`) rebuilds shipping from the channel allowed-country list and does not delete Austria. Billing is not rewritten by this script. The production JobRad setting hides JobRad for Austrian addresses and does not control the dropdown (`checkout.js:647-660`, `overrides/config/config-prod.json:370`).
- **Subscription address must continue**: The same description states the failure. Onfido stores a three-letter country (`GBR` in `verificationWebhookProcessorService.test.ts:76`). `subscriptionValidate.js:64-67` looks for `iso3` on rows typed as `{ iso, countryName }`. That is an engineering match, not a choice about what the customer should be allowed to do.
- **Non-subscription baskets**: They never call `handleSubscriptionCheckout` (`checkout.js:30-43`).
- **August dealer-address theory**: No such function exists in `checkout.js`, and that file has no August commit on `dev`. Do not ask Product to confirm a gut feeling the theme cannot see.
- **Duplicate search**: No duplicate. `BS-3389` is a different German subscription symptom (JobRad appears available) and stays Dev Blocked. Released `BS-1558`, `BS-1356`, and `BS-485` are earlier Onfido or email failures.

### Technical Mapping for Each Open Question

- No open question, so `openPoQuestionsCount` stays 0. The live German `allowedShippingCountries` metafield and the store billing countries are read by engineering before the theme edit. If that payload already contains Austria and `iso3` for Germany, reopen this triage with the new evidence before inventing a product question or a code change.
