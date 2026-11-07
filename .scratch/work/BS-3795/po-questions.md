# `BS-3795` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: One question for Product about the Austria half of the bug, which the release did not visibly cover. The subscription half is settled. Do not send the internal notes below to Jira.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
**Question 1 (Austria on the German checkout)**: BS-3795 is Released/Done in Website v25.42.0, but the two merged changes fix only the German subscription address step. Neither one touches the Austria country list, and no comment says anyone checked Austria. Does an Austrian customer on de.brompton.com now see Austria in the shipping and billing address forms and complete an order?
- If yes, we record the Austria part as confirmed and close it.
- If no, I recommend splitting the Austria part into a new bug. An engineer then reads the German channel country list and the store billing countries and adds Austria where it is missing. Until you answer, the working fallback is to treat Austria as still open.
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

- **Sync 2026-11-07, Austria question**: Bucket C. The ticket was released on 5 November 2026 with only the subscription-address change (PRs #184 and #187). Whether Austria works now is a close-or-split decision for Product, and engineering cannot settle it from code because the live German list is not in git. `openPoQuestionsCount` is 1. Older note, still valid: the live German `allowedShippingCountries` metafield and the store billing countries are read by engineering before the theme edit. If that payload already contains Austria and `iso3` for Germany, reopen this triage with the new evidence before inventing a product question or a code change.
