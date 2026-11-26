# Delivery API read: testRideFormConfig (2026-11-22)

Question: what property names and value shapes does the website receive for Asitha's Test Ride Form Config, and on which channels?

Method: read-only GET of `https://test-brompton.bloomreach.io/delivery/site/v1/channels/<channel>/documents/vue-storefront/config`, the same request `composables/useBloomreachVsfConfig/index.ts` makes in `load()` (`brompton-vsf` origin/dev @ `d2a7a8fb`), with `NUXT_ENV_BLOOMREACH_URL` and the `*_BR_CHANNEL` values from `brompton-vsf/.env`. Raw response saved as `delivery-en-us-msf_dev-config.json`.

## Answer

The group arrives as `document.testRideFormConfig` (`contentType: vuestorefront:VueStorefrontTestRideFormConfig`):

| Caption in CMS | Property | Shape |
| --- | --- | --- |
| Heading | `heading` | string |
| Inline Card Heading | `inlineCardHeading` | string |
| Inline Card Body | `inlineCardBody` | string |
| Intro | `intro` | string |
| Form Box 1 Heading | `box1Heading` | string |
| Form Box 1 Intro | `box1Intro` | string |
| Form Box 2 Heading | `box2Heading` | string |
| Form Box 2 Multi Select Item | `box2MultiSelectItem` | string[] |
| Form Box 3 Heading | `box3Heading` | string |
| Form Box 3 Multi Select Item | `box3MultiSelectItem` | string[] |
| CRM Signup | `crmSignup` | string |
| Confirm Body Heading | `confirmBodyHeading` | string |
| What to Expect Items | `whatToExpectItems` | rich text object `{ contentType: "hippostd:html", value: "<ul><li>…</li></ul>" }` |

Also present: `name`, `displayName` (both `vuestorefront:testRideFormConfig`).

Channels on the test CMS: present only on `en-us-msf_dev`. Absent (property missing from the document) on `de-de_dev`, `en-be_dev`, `en-gb_dev`, `en-sg_dev`, `es-es_dev`, `fr-fr_dev`, `it-it_dev`, `ja-jp_dev`, `nl-nl_dev`.

## Consequences for code

- `document.testRideFormConfig` is `undefined` on 9 of 10 test channels, so every read needs optional chaining or a null default. The house pattern (`checkoutLoginPageConfig.value = document.checkoutLoginPageConfig`) assigns `undefined` straight through.
- `whatToExpectItems` is HTML, so it goes through `sanitizeHtmlValue` like `formConfig` does in `load()`.
