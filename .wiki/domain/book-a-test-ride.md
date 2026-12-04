---
category: domain
repos:
  - brompton-vsf
  - brompton-integrations
verifiedCommit:
  - brompton-vsf@0a068e28
  - brompton-integrations@edfdf56
verifiedOn: 2026-11-10
status: current
tickets:
  - "[[BS-3622]]"
  - "[[BS-1461]]"
  - "[[BS-3798]]"
  - "[[BS-3799]]"
  - "[[BS-3800]]"
  - "[[BS-3801]]"
  - "[[BS-3802]]"
  - "[[BS-3803]]"
  - "[[BS-3804]]"
  - "[[BS-3805]]"
  - "[[BS-3806]]"
  - "[[BS-3807]]"
  - "[[BS-3808]]"
  - "[[BS-3811]]"
  - "[[BS-3812]]"
  - "[[BS-3813]]"
  - "[[BS-3901]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[Northbeam]]"
  - "[[Randem Retail]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
  - "[[ADR-002-find-a-store-sheet-phrases]]"
---
# Domain — Book a Test Ride (shop product page → store details form)

- **Repository**: `brompton-vsf` (form, store search, dealer email) and `brompton-integrations` (enquiry-number counter)
- **Branch**: `dev`
- **Last Verified Commit**: `brompton-vsf` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`); `brompton-integrations` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)
- **Last Updated**: `2026-10-26` (BS-1461 booking option label vs English value; overlay code on `0a068e28` plus that working tree)
- **Status**: Live domain slice
- **Related Pages**: [brompton-vsf.md](../architecture/brompton-vsf.md), [brompton-integrations.md](../architecture/brompton-integrations.md), [cross-system-contracts.md](../invariants/cross-system-contracts.md)

This page records what the code does today. It is not a Jira acceptance-criteria reading and it is not a proposed change.

---

## 1. Plain-English Overview & Business Purpose

The shop product page is the bike page at `/p/:id/:slug/` (`pages/Product/Product.vue`). That page does not contain a Book a Test Ride form. When the customer is looking at a product, the page offers **Find your nearest store**, which navigates to `/find-a-store` and carries no product name, SKU, or bike line with it (`pages/Product/Product.vue:286-293` and `:351-358` on `0a068e28`).

There are two placements of that link on the product page:

- When the product is out of stock, not marked always-in-stock, and the product's category has the BigCommerce channel setting `DISPLAY_STORE_FINDER_CTA_FOR_OOS_PRODUCTS_{country}` set to the string `true`, the link replaces Add to cart. The same link also becomes the sticky bar's primary action (`pages/Product/Product.vue:14-19` and `:889-893`). Channel settings here are BigCommerce metafields stored on the sales channel, so each market can turn that out-of-stock treatment on or off.
- On an in-stock, non-subscription product, Add to cart stays, and Find your nearest store sits underneath it as a secondary link (`pages/Product/Product.vue:351-358`). Subscription products do not show that secondary link.

Clicking the link pushes a Google Tag Manager event named `store_finder_click` (`pages/Product/Product.vue:1006`). Google Tag Manager is the analytics tag layer. The event has no product fields.

The header Shop menu can also show a merchandising card whose sample Bloomreach content says "Take a test ride" and whose button goes to `/find-a-store` (`tests/__mocks__/bloomreachVsfConfig.mock.ts:220-246`). Bloomreach CMS is the content system that stores that card. The card text is content, not a hardcoded shop-page component.

Booking itself happens after the customer opens a store at `/find-a-store/stores/:id`. The store details panel shows **Book a Test Ride** only when that store's Randem record says it offers test rides and is allowed to show its email on brompton.com (`components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:63-72` and `:127`). Randem Retail is the dealer directory the website searches. Clicking the button opens an overlay form (`StoreFinderBTRF.vue`) on the same page. Submitting the form asks an AWS counter for the next enquiry number, emails that enquiry to the dealer through Bloomreach Engage, and then writes customer and dealer events into Bloomreach Engage. Bloomreach Engage is the customer-profile and campaign-email system. The code still calls it Exponea in several places.

There is no route named `/find-a-store/test-ride`. Store Finder is registered only as `/find-a-store` and `/find-a-store/stores/:id`, and only when `NUXT_ENV_STORE_FINDER_ENABLED` is the string `true` (`nuxt.config.js:238-250`).

### How to Defend This in Refinement

The product page's job is to send the customer to Find a Store. The booking form's job starts on the store details panel, and it only opens for a store that has both `Test_Ride__c` and `Show_Email_on_COM__c`. The dealer email is a Bloomreach Engage campaign, and the enquiry number comes from the `testride` Lambda. Salesforce is not in this path. A change that wants the product page itself to book a ride, or that wants the website to write the enquiry back to Salesforce, is a new contract, not a tweak of this flow.

---

## 2. End-to-End Call Graph & Data Flow

```mermaid
flowchart TD
    PDP["Shop product page /p/:id/:slug/"]
    FAS["Find a Store /find-a-store"]
    Details["Store details /find-a-store/stores/:id"]
    Form["Book a Test Ride overlay"]
    Randem["Randem GET /distance/nearby and GET /location/:id"]
    MW["VSF testRide middleware"]
    Counter["testride Lambda POST /test-ride/enquiry"]
    Engage["Bloomreach Engage dealer email and events"]
    GTM["GTM dataLayer"]

    PDP -->|"Find your nearest store, event store_finder_click"| FAS
    FAS -->|"300 mile circle, then filter"| Randem
    FAS --> Details
    Details -->|"Book a Test Ride if Test_Ride__c and Show_Email_on_COM__c"| Form
    Details -->|"cta_click book test ride"| GTM
    Form --> MW
    MW --> Counter
    MW --> Engage
    Form -->|"book_a_test_ride_form with hashed email and phone"| GTM
```

The customer path is: product page, then Find a Store, then a store, then the overlay. The product page never calls the test-ride middleware.

---

## 3. Key Modules, Composables & State Keys

Vue Storefront (also called Alokai) is the headless storefront framework. This site runs it on Nuxt 2, which renders the first HTML on the server and then hands the page to the browser.

### 3.1 Shop product page entry

`showStoreFinderOOS` is true only when the variant is not always in stock, stock is zero or below, and some category on the product has `DISPLAY_STORE_FINDER_CTA_FOR_OOS_PRODUCTS_{country}` equal to `'true'`. The country suffix is the second half of the locale, so `en-GB` looks up `DISPLAY_STORE_FINDER_CTA_FOR_OOS_PRODUCTS_GB` (`pages/Product/Product.vue:889-893`).

The link target is the literal path `/find-a-store` in both the out-of-stock button and the in-stock secondary button (`pages/Product/Product.vue:289` and `:354`).

### 3.2 Finding the store

`useStoreFinder` keeps the raw nearby list in an `ssrRef` named `sf_findNearestStoresResponse` and the filtered list in `sf_results` (`composables/useStoreFinder/index.ts:24-25`). `ssrRef` is a reactive value Nuxt serialises from the server render into the browser so the first search is not fetched twice. The first search runs inside `useAsync` (`composables/useStoreFinder/index.ts:63-76`). `useAsync` runs that function during the server render and reuses the result in the browser.

The nearby call is `GET /distance/nearby` with `measure: 'mi'` and `radius: 300` (`composables/useStoreFinder/index.ts:43-49`, sent by `composables/useRandem/index.ts:81-87`). The default centre is one city per storefront, listed in section 5.

The store-type dropdown includes a **Test Rides** choice. That choice is not an accreditation level. `getFilteredStores` treats it as "keep stores whose `Test_Ride__c` attribute is `true`" (`composables/useStoreFinder/helpers/index.ts:72-73` @ `5c262cf7`, filter definition at `composables/useStoreFinder/assets/index.ts:227-230`). The default dropdown value is **All Stores**, not Test Rides (`composables/useStoreFinder/assets/index.ts:256`). A customer who arrives from the product page therefore sees every visible store near the default city until they change the filter or search.

Opening `/find-a-store/stores/:id` resolves the store through `findSelectedStoreHook` (`pages/StoreFinder/StoreFinder.vue:143-155`). `useRandem.findStoreByLocationId` loads `GET /location/:id` when the store is not already in the search results (`composables/useRandem/index.ts:96-101`).

### 3.3 The Book a Test Ride button

`checkTestRidesAvailableAtStore` returns true only when both attributes match case-insensitively (`composables/useStoreFinder/helpers/index.ts:49-51` and `:116-119`):

- `Test_Ride__c` equals `true`
- `Show_Email_on_COM__c` equals `true` (the code name for this attribute is `StoreAttributeName.CONTACTABLE`, `composables/useStoreFinder/types/index.ts:7-10`)

The button click sets `isBookTestRideFormOpen` to true, closes the contact-store form, and pushes `cta_click` with `click_name: 'book test ride'` (`StoreFinderDetails.vue:142-146`, event shape at `composables/useGTM/events/index.ts:304-309`). Leaving the details component closes the form (`StoreFinderDetails.vue:152-155`).

`isBookTestRideFormOpen` lives in a module-level Vue `reactive` object inside `useUiState` (`composables/useUiState/index.ts:20` and `:97-99`). It is not an `ssrRef`. A fresh page load starts with the form closed.

### 3.4 The overlay form

`StoreFinderBTRF` is mounted beside the map on every Store Finder view, including the list page (`pages/StoreFinder/StoreFinder.vue:79-80`). It becomes visible only when the form flag is open **and** `selectedStore.emailAddress` is non-empty (`StoreFinderBTRF.vue:157`).

That is a separate check from the button. The button looks at `Show_Email_on_COM__c`. The overlay looks at the raw `emailAddress` string. A store can show the button and still show no form if the email field is blank.

The form fields are first name, last name, optional phone, email, bike type, preferred date and time, optional message (max 1000 characters), and a marketing checkbox (`StoreFinderBTRF.vue:28-82`). The checkbox label comes from the Bloomreach document `vue-storefront/config`, field `formConfig.marketingSignUpCheckboxLabel` (`stores/bloomreachVsfConfig.ts:39`, loaded in `composables/useBloomreachVsfConfig/index.ts:64`).

Bike options are built by walking the store's `attributes` and keeping names whose **value is exactly the lowercase string `true`** (`attribute.value === 'true'`, so `'TRUE'` is dropped). That is stricter than the store panel, which lowercases the same flags. Matching names are mapped through `ATTRIBUTE_META_CONFIG` to labels such as `C Line` or `Electric C Line`, in attribute-array order, and the list always ends with the string `Not Sure` (`StoreFinderBTRF.vue:158-162`, map at `composables/useStoreFinder/helpers/index.ts:121-127`, labels at `composables/useStoreFinder/types/index.ts:39-53`). The control is one native `<select>` with no `multiple` (`StoreFinderContactFormField.vue:29-39`). On `0a068e28` the option text was the submitted value. The BS-1461 working tree shows `{{ $t(option) }}` and sets `:value="option"` (`StoreFinderContactFormField.vue:39`), so the dealer email and `bike_type` stay the English label such as `C Line` or `Not Sure` (`StoreFinderBTRF.vue:199-204` and `:249`). The contact form never passes a dropdown (`StoreFinderCF.vue:27-48`). The rule is [ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md). The submitted `bikeType` is that English label, not the Salesforce attribute name. `Test_Ride__c` itself is typed as a service, so it does not appear in the dropdown. These line flags mean the dealer sells that range. They do not mean a demo bike is in the shop today.

The date control is shared with the Contact Store form (`StoreFinderDateTimePicker.vue`). Time choices are `Morning` and `Afternoon` (`StoreFinderDateTimePicker.vue:161`). Apply either emits the translated string `As soon as possible`, or a string of `{localised date} {translated Morning|Afternoon}` (`StoreFinderDateTimePicker.vue:302-314`). On submit, `As soon as possible` is copied into both date and time. Any other value treats the last whitespace-separated token as the time and the rest as the date (`StoreFinderBTRF.vue:186-197`).

### 3.5 Submit

`useRandem.sendBookTestRideEmail` calls the Nuxt middleware client `$vsf.$testRide.api.sendBookTestRideEmail` (`composables/useRandem/index.ts:127-141`). `useRandem.sendTestRideEvent` calls `$vsf.$testRide.api.sendTestRideEvent` after resolving a country name (`composables/useRandem/index.ts:144-167`). Both methods share one `loading` ref and one `error` object with stock lookups and the contact-store email. The submit button is disabled when vee-validate reports the form invalid, and also while that shared `loading` flag is true (`StoreFinderBTRF.vue:87`). A customer cannot press Send on an invalid overlay, so this screen never scrolls to the first error.

The form calls the event method only when the email method returns `is_valid` (`StoreFinderBTRF.vue:212-228`). It then closes and fires analytics whenever `error.sendBookTestRideEmail` is still null (`StoreFinderBTRF.vue:231-255`). A validation rejection inside the middleware returns `{ is_valid: false }` without throwing, so that error ref stays null. The overlay still closes and the analytics event still fires.

### 3.6 Contact-field limits on the overlay

Verified on `dev` @ `0a068e28` while refining BS-3804. These limits belong to the store-page overlay. They are not a description of a future request page.

The phone input is optional. Its rule is `{ required: false, regex: /^\+?\d*$/ }` (`StoreFinderBTRF.vue:30-36`). The error sentence mentions a country code. The input does not start with a dialling code, and there is no country-code control. `StoreFinderContactFormField.vue:11-19` renders a plain `<input>` with no `autocomplete` attribute. The registration form sets `autocomplete="off"` on the whole form (`pages/Register/Register.vue:15-19`).

There is no terms checkbox and no terms sheet. The only checkbox is the marketing tick.

The customer-profile command writes `email`, `first_name`, `last_name`, `phone`, and `country`. It does not write `bike_type` (`integrations/src/testRide/testRideService.ts:124-129`). `bike_type` is a property of the `test_ride_enquiry` event (`testRideService.ts:149`). Joi still requires `testRideDate` and `testRideTime` as non-empty strings, and it still allows a blank phone (`testRideService.ts:253-258`).

Each storefront's default search centre already carries an ISO country, including Global as `GB` (`composables/useStoreFinder/assets/index.ts:53-55` and `:149-167`). That record does not include a dialling code.

### 3.7 Shop-card phone, directions, and the missing confirmation

Verified on `dev` @ `0a068e28` while refining BS-3807.

The shop card shows a phone link only when `selectedStore.phone` is non-empty. The href is `tel:` with spaces removed (`components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:27-36`). `BrLink` treats a string that does not start with `/` or `#` as external and renders a plain anchor (`components/brompton/atoms/BrLink/BrLink.vue:15-22` and `:43`).

Directions open `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}` in a new tab (`StoreFinderDetails.vue:84-93` and `:133-135` @ `5c262cf7`). `StoreFinderDetails.spec.ts:103-112` locks that href. `RandemLocationInformation.mapUrl` exists on the type (`composables/useRandem/types/index.ts:66`). No Vue or TypeScript file reads `.mapUrl`.

The shop email is not a `mailto` link. A non-empty `emailAddress` shows Contact Store, which opens the in-page contact form (`StoreFinderDetails.vue:74-82`).

A successful Book a Test Ride submit closes the overlay when `error.sendBookTestRideEmail` is still null (`StoreFinderBTRF.vue:231-255`). `closeHandler` only clears the fields and calls `hideBookTestRideForm` (`StoreFinderBTRF.vue:171-184`). The repository has no confirmation panel and no "Request sent" or "Test ride requested" string.

`SfBottomModal` from `@storefront-ui/vue` was used by the country picker (`components/brompton/organisms/CountrySelector/CountrySelector.vue:16-51` at `0a068e28`). `Header.vue:38` mounts that picker, and `layouts/default.vue:4` mounts the header on the default layout. `isBookTestRideFormOpen` is a field on the module-level `reactive` object in `useUiState` (`composables/useUiState/index.ts:4-21` and `:97-99`). A full page load starts with it closed. A client-side route change keeps the object. Leaving the details panel sets the flag back to false (`StoreFinderDetails.vue:152-155`).

The installed sheet component is `@storefront-ui/vue@0.13.6`, which depends on `@storefront-ui/shared@0.13.5` (`yarn.lock:3034-3046`, `node_modules/@storefront-ui/vue/package.json`). Its props are `isOpen`, `title`, and `transition` (`node_modules/@storefront-ui/vue/src/components/molecules/SfBottomModal/SfBottomModal.vue:54-67`). There is no `visible`, `persistent`, or height prop. The overlay click and the Escape key call `close()`, which only emits `click:close` (`SfBottomModal.vue:3-7` and `:82-88`). The country picker binds `:is-open`, fills the `title` slot, and listens for `@click:close` (`CountrySelector.vue:16-23` and `:56`). It leaves the default close slots in place: a cross icon on desktop and a Cancel button on mobile (`SfBottomModal.vue:23-39`, shown by `SfBottomModal.scss:53-68`). On a small screen the picker root is `max-height: 100%` and `overflow-y: auto`. From 1024px it sets `--bottom-modal-height: 100vh` (`CountrySelector.scss:15-25`). The library applies that variable as the container height only inside `for-desktop` (`SfBottomModal.scss:32-33`).

> [!contradicted] The country picker no longer uses `SfBottomModal`: since BS-3622 (brompton-vsf #1815) it renders its own dropdown panel, so this paragraph describes the library, not a live caller in the picker (`CountrySelector.vue:25-50` on `origin/dev` @ `7d296d1e`). See [country-selector.md](country-selector.md). (2026-11-26)

`composables/useUiState/` contains `index.ts` and `types/index.ts` only. No spec imports `layouts/default.vue`. `StoreFinderBTRF.spec.ts:18-29` replaces `useUiState` with a mock. Its `beforeEach` resets that mock flag (`:88-89`). It does not reset the real module-level `reactive` object. `composables/useTestRideCopy` does not exist on this commit. No Vue, TypeScript, or JavaScript file contains `Request sent`, `Test ride requested`, or `mailto:`.

Nothing in this repository reads vue-router's `from`. The three middleware functions take the destination `route` (`middleware/trailing-slash.ts:3`, `middleware/is-authenticated.ts:7`, `middleware/rakuten.ts:6`). A logged-out account page sends the visitor to `/login` with the current path as `redirectPath` (`is-authenticated.ts:10-14`). Login reads that query (`pages/Login/Login.vue:147`). The error page Back button calls `router.go(-1)` (`layouts/error.vue:43-47`). That walks the browser history. It does not hand a path to the default layout.

Desktop layout switches use `@include for-desktop`, which is `min-width: 1024px` because the mixin default `$breakpoint` is `$desktop-min` (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:4` and `:9-18`). `nuxt.config.js:284-289` loads the Storefront UI helpers. The locked package is `@storefront-ui/shared@0.13.5` (`yarn.lock:3034`). The Book a Test Ride overlay already changes layout inside that mixin (`StoreFinderBTRF.scss:18-29`). The finder row that places the list beside the map uses the same mixin (`pages/StoreFinder/StoreFinder.scss:15-18`). `$tablet-min` (`768px`) does not.

---

## 4. External API & Cross-System Invariants

### 4.1 What this flow calls

1. **Randem Retail, from the browser.** `GET /distance/nearby` and `GET /location/:id`, with header `x-randem-application-id` (`composables/useRandem/index.ts:9-17`, `:81-87`, `:96-101`). Store flags arrive inside `attributes: { name, value }[]` on the location (`composables/useRandem/types/index.ts:46-68`).
2. **Test-ride enquiry counter, from VSF middleware.** `POST {testRideApiUrl}/test-ride/enquiry` with header `x-api-key` (`integrations/src/testRide/testRideService.ts:27-34` and `:41-54`). Configuration is `TEST_RIDE_API_URL`, `TEST_RIDE_API_KEY`, and `TEST_RIDE_EMAIL_TEMPLATE_ID` (`middleware.config.js:276-289`). The Nuxt plugin is `integrations/dist/testRide/nuxt/plugin` (`nuxt.config.js:90`).
3. **`brompton-integrations` `testride` app.** API Gateway `POST /test-ride/enquiry` requires an API key (`testride/template.yaml:46-49` and `:81-86` on `edfdf56`). The Lambda increments DynamoDB key `testRideEnquiryId` on table `key-value-store` (`testride/functions/test-ride/src/functions/testRideEnquiryIdHandler.ts:21-25`, `dynamoDbService.ts:23-39`). The response body field the website reads is `value`, not `enquiryId` (`testRideService.ts:45-50`).
4. **Bloomreach Engage dealer email.** Campaign name `Try Brompton Test Ride Dealer Email`, recipient `storeEmail` (`testRideService.ts:72-93`, send helper `integrations/src/service/bloomreachEngagementService.ts:25-40`). That is the only `triggerTransactionalEmail` call in this service. Re-read on 27 Oct 2026 on `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`: `testRideService.ts`, `bloomreachEngagementService.ts`, and the template-id wiring match `dev` @ `0a068e28`. `BRETransactionEmailRequestBody` has `campaign_name`, `recipient`, and `email_content` (`integrations/src/service/types.ts:163-180`). There is no reply-to, no BCC, and no second campaign that emails the customer. The later `test_ride_enquiry` batch event is written against the customer's `email_id` (`testRideService.ts:134-154`). It is a profile event, not a second send from this repository.
5. **Bloomreach Engage batch events**, only after the email method reports `is_valid` (`testRideService.ts:115-239`):
   - customer properties and `test_ride_enquiry`
   - dealer properties (`dealer_store: true`) and `test_ride_dealer_request`
   - consent events. If the marketing box is ticked, categories are `products_and_offers`, `surveys_and_research`, and `critical_updates`. If it is not ticked, only `critical_updates` is sent (`integrations/src/utils/constants.ts:13` and `testRideService.ts:196-216`). The dealer always gets a `critical_updates` consent (`testRideService.ts:218-236`). Placement on these consents is the string `book test ride`.

### 4.2 What this flow cannot do

- It cannot read or update a Salesforce store. `SalesforceService` in this repo only logs in and fetches knowledge articles.
- It cannot ask Randem whether a whole country has test-ride stores. The search is a 300 mile circle around one point.
- It does not check live demo-bike stock. Line flags such as `C_Line_Dealer__c` only fill the bike dropdown and the "product availability" list on the store panel.
- The counter Lambda does not send the dealer email.
- It cannot set the sender or the subject on the transactional request. The body is `campaign_name`, `recipient` (email, `email_id`, and `language`), and `email_content` (`template_id` plus `params`) (`integrations/src/service/types.ts:163-180`). `language` comes from the storefront locale and falls back to `en` (`integrations/src/service/bloomreachEngagementService.ts:13-27`). A subject line has to be one of those `params`, and the template has to print it. The shop's phone and map point are already on the location the page loaded: `phone` (`composables/useRandem/types/index.ts:62`), a `tel:` link with the spaces removed when the phone is non-empty (`components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:28-31`), and `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}` (`StoreFinderDetails.vue:133-135` @ `5c262cf7`). The address line on that panel is street, city, zip code, and country (`StoreFinderDetails.vue:9-11`).

### 4.3 Behaviour worth defending before changing it

- **Enquiry number is taken before validation.** `getNextEnquiryId` runs, then Joi checks the body (`testRideService.ts:61-70`). A rejected body has already consumed a counter value. Non-production ids are prefixed with the upper-case environment, for example a non-prod id looks like `DEV-000123`. Production ids are the six-digit number only (`testRideService.ts:49-54`). The environment comes from `NUXT_ENV_NAME` (`middleware.config.js:288`).
- **Country on the Engage event prefers the channel metafield `storeCountryName`.** The store's own country is used only when that metafield is empty, and it must match a name in `countryList` (`composables/useRandem/index.ts:149-160`). `storeCountry` on the event payload remains the store record's country (`StoreFinderBTRF.vue:219-222`).
- **Analytics on success include customer identifiers.** `book_a_test_ride_form` sends SHA-256 `hashed_phone_no` and `hashed_em`, plus the raw `dealer_email` (`StoreFinderBTRF.vue:231-253`). If the marketing box is ticked, Northbeam also receives the hashed email with source `book_test_ride` (`StoreFinderBTRF.vue:237-239`). New events should not copy this payload. See invariant 7. There is no `pages/TestRide/TestRide.vue`. Vue and TypeScript on this commit have no `page_type`, `impression`, or `minimise` analytics keys. `@nuxtjs/gtm` sends `page_view` and the module runs only when `NODE_ENV === 'production'` (`nuxt.config.js:277-283`). `DataLayerGTM` accepts any extra keys (`types/index.ts:44-47`). The active market name is `storefrontConfig.name` (`composables/useStoreFinder/index.ts:10`). Shop links use `locationInformation.locationId` (`StoreFinderResults.vue:3-6`). `storeExternalId` is a separate field on the same record (`composables/useRandem/types/index.ts:47-48`).
- **A failed Engage event does not keep the form open.** Only `error.sendBookTestRideEmail` blocks the close. A failure inside `sendTestRideEvent` is a different error key (`composables/useRandem/index.ts:162-164`).
- **An Engage send error and the method result disagree.** `triggerTransactionalEmail` catches the error, sets `context.res.statusCode` to 500, and returns `{ is_valid: false }` without throwing (`integrations/src/service/bloomreachEngagementService.ts:47-50`). `sendBookTestRideEmail` does not read that return value and still returns `{ is_valid: true }` (`integrations/src/testRide/testRideService.ts:72-95`). The status code is left at 500. A live request was not sent when this was checked.
- **The shop record has a timezone field, and the nearby mock leaves it empty.** `RandemLocationInformation.timezone` is a string (`composables/useRandem/types/index.ts:50`). `tests/__mocks__/randem/nearest-stores.mock.ts:13` sets it to `null`.

---

## 5. Multi-Market & Environment Rules

All 11 storefronts share this flow: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States. The first search is centred on one city per market (`composables/useStoreFinder/assets/index.ts:4-166`):

| Storefront | Default search centre |
| :--- | :--- |
| Belgium | Brussels, Belgium |
| France | Paris, France |
| Germany | Berlin, Deutschland |
| Global | London, UK |
| Italy | Milano MI, Italia |
| Japan | 日本、東京都 |
| Netherlands | Amsterdam, Nederland |
| Singapore | Singapore |
| Spain | Valencia, España |
| United Kingdom | London, UK |
| United States | New York, NY, USA |

Global has commerce switched off, so the shop product page is not the normal entry there. Its Find a Store default is still London, the same point as the United Kingdom.

Customer-facing strings for **Find your nearest store** and **Book a Test Ride** are in `lang/en.js`, `lang/en-US.js`, `lang/en-SG.js`, `lang/de.js`, `lang/es.js`, `lang/fr.js`, `lang/it.js`, `lang/ja.js`, and `lang/nl.js`. Date and time labels go through the same `$t` lookup. The date picker stores a formatted date, a space, then the translated time (`StoreFinderDateTimePicker.vue:311-313`). When that string comes back it splits on a single space and treats the last token as the time (`StoreFinderDateTimePicker.vue:337-341`). Submit splits on any whitespace and does the same (`StoreFinderBTRF.vue:194-196`). The unit test locks a Dutch time token such as `Ochtend` (`StoreFinderBTRF.spec.ts:171-175`). The contact overlay does not pass a dropdown (`StoreFinderCF.vue:27-48`). In `lang/ja.js` the capital-N keys are swapped against the lowercase ones: `First Name` is `姓` and `Last Name` is `名` (`ja.js:83-84`), while `First name` is `名` and `Last name` is `姓` (`ja.js:28-29`). The form labels use the capital-N keys.

The marketing checkbox has no hardcoded sentence. If a market's Bloomreach `vue-storefront/config` omits `marketingSignUpCheckboxLabel`, the checkbox has an empty label.

The out-of-stock product-page treatment depends on a per-category, per-country metafield. A market can sell a bike online and still hide the out-of-stock store link, or show the link only for some categories.

Store Finder routes disappear entirely when `NUXT_ENV_STORE_FINDER_ENABLED` is not `'true'`. The product-page link would then fall through to the catch-all page.

---

## 6. Locking Unit & E2E Tests

| Test | What it locks |
| :--- | :--- |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts:236-267` | The Test Rides filter keeps only stores with `Test_Ride__c` `true`. It does not require `Show_Email_on_COM__c`. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts:115-153` | The Book a Test Ride button renders when both `Show_Email_on_COM__c` and `Test_Ride__c` are `TRUE`. It is absent if either attribute is missing. The mock uses uppercase `TRUE`, so the case-insensitive compare is part of the lock. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts:98-122` | The overlay renders only when the form flag is open and `emailAddress` is non-empty. |
| `StoreFinderBTRF.spec.ts:125-151` | Cancel, close, and back all call `hideBookTestRideForm`. |
| `StoreFinderBTRF.spec.ts:153-196` | Date/time splitting, including `As soon as possible` and a translated time word. This block re-implements the split in the test file. It does not call `submitHandler`. |
| `StoreFinderBTRF.spec.ts:198-207` | Back, submit, and cancel labels go through `$t`. |
| `brompton-integrations` `testride/functions/test-ride/test/unit/testRideEnquiryIdHandler.test.ts` | The Lambda returns the next counter value for `POST /test-ride/enquiry`. |
| `e2e/helpers/page-objects/pdp/pdp.ts:174` | The product-page end-to-end helper locates the link by the text "Find your nearest store". |
| `e2e/spec/storeFinder/storeFinder.spec.ts` | Opens `/find-a-store`. It does not submit a test-ride booking. |

No unit test locks the middleware validation order, the GTM payload, or the "button visible but overlay hidden when email is blank" combination. `helpers.spec.ts` does not call `checkTestRidesAvailableAtStore` directly. The details component spec is the lock for that helper.

### 2026-10-21 note (BS-3811, `dev` @ `0a068e28`)

`pages/Product/Product.vue` has no `Product.spec.ts`. `Product.vue` does not import `useStoreFinder` and has no test-ride string. When `showStoreFinderOOS` is true, both sticky CTAs are `{ text: 'Find your nearest store', link: '/find-a-store' }` and the parent `v-on` object is empty (`Product.vue:14-32`), so those clicks navigate through `BrLink` (`BrLink.vue:45-47`). The in-stock sticky secondary button scrolls to `.product__header` (`Product.vue:30`). The out-of-stock flag is a category config metafield (`getCategoryConfigMetafield`, `useCategory/index.ts:135-137`), not a product `custom_fields` entry.

`search(params, fireStoreSearchEvent = true)` (`useStoreFinder/index.ts:28-32`) clears results when `locationDetails.geometry.location` is missing. It does not call `navigator.geolocation`. That prompt lives only on the Find a Store form (`StoreFinderForm.vue:222-233`). A caller can pass the Test Rides filter (`assets/index.ts:227-230`) and a bike-line attribute such as `StoreAttributeName.C_LINE` together with `storeFinderDefaultLocations[storefront]` and never prompt. Instantiating `useStoreFinder()` still runs the default `useAsync` search (All Stores, All Bike Types, that city, radius 300). `useStoreFinder.spec.ts:90-104` locks the missing-location path. `useStoreFinder.spec.ts:158-172` locks a Test Rides search. `helpers.spec.ts:359-382` locks a non-wildcard bike type to one dealer flag.

The live booking overlay does not sort a shop list. The customer has already opened one shop. BS-3800 owns the nearest-shop compare for the new request form, which is not a route on this commit. That form sorts the participating list from BS-3799 and pre-selects the first shop. It must not call `getFilteredStores`, because that helper is the Find a Store list. The place the form searches from is BS-3803. The rule is [ADR-001](../decisions/ADR-001-nearest-store-order.md).

### 2026-10-27 note (BS-3806, `dev` @ `0a068e28`)

`middleware.config.js:279` is the only place that reads `process.env.TEST_RIDE_EMAIL_TEMPLATE_ID`. It stores the value as `testRideEmailTemplateId`. The same variable name is an `ARG` at `.vuestorefrontcloud/docker/api.Dockerfile:59-61` and an `ENV` at `:119-121`. The cloud workflow lists it as a build argument at `.github/workflows/deploy-vue-storefront-cloud.yml:327-329` and maps `{instance}_TEST_RIDE_EMAIL_TEMPLATE_ID` at `:395-397`. `README.md:141-143` lists it next to the API URL and key. The storefront image `.vuestorefrontcloud/docker/Dockerfile` does not set it. `nuxt.config.js` has no `env` block. `publicRuntimeConfig` (`nuxt.config.js:291-298`) does not pass the template id. `TestRideService` and `bloomreachEngagementService` do not read `process.env`. The Nuxt plugin (`integrations/src/testRide/nuxt/plugin.ts:5-10`) only sends the BigCommerce channel id header.

`getLanguage` (`bloomreachEngagementService.ts:13-23`) reads the channel metafield whose key is `locale`, then `getLocaleToLanguageMappings` (`integrations/src/utils/bloomreachEngagementUtils.ts:3-6`). When `context.env` is `prod` it uses `constants.ts:60-101`. Every other environment uses `constants.ts:18-58`. Those two lists match: `en-GB` → `en_UK`, `en-US` → `en_US`, `de-DE` → `de_DE`, `fr-FR` → `fr`, `es-ES` → `es`, `it-IT` → `it`, `nl-NL` → `nl`, `en-BE` → `en_BE`, `en-SG` → `en_SG`, `ja-JP` → `ja`. An unmatched locale returns `en`. A thrown metafield call also returns `en`. `sendBookTestRideEmail` does not pass `language`, so this lookup runs for the dealer email.

`TestRideService` writes `console.error`, not `Logger.error`. The prefixes are `TestRideService/getNextEnquiryId failed` (`testRideService.ts:56`), `TestRideService/sendBookTestRideEmail: Failed due to invalid input.` (`:67`), `TestRideService/sendBookTestRideEmail failed` (`:97`), `TestRideService/sendTestRideEnquiryEvent: Failed due to invalid input.` (`:106`), `TestRideService/sendTestRideEnquiryEvent failed` (`:241`), `TestRideService/validateBookTestRideEmailParams validation error` (`:263`), and `TestRideService/validateTestRideEnquiryParams validation error` (`:290`). The browser composable uses `Logger.error('useRandem/sendBookTestRideEmail', err)` and `Logger.error('useRandem/sendTestRideEnquiryEvent', err)` (`composables/useRandem/index.ts:136` and `:163`).

`useBloomreachVsfConfig` loads document `vue-storefront/config` (`composables/useBloomreachVsfConfig/index.ts:35-69`). `VueStorefrontFormConfigBR` has `marketingSignUpCheckboxLabel` and `termsAndConditionsCheckboxLabel` (`types/bloomreach/VueStorefrontConfigBR.ts:61-64`). `acknowledgementSubject`, `confirmationHeading`, `confirmationBody`, `whatToExpectStoreWillContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`, `callStoreLabel`, and `directionsLabel` are absent from that type, the Pinia store, and the loader.

`integrations/test` has no spec for `TestRideService` or `triggerTransactionalEmail`. `integrations/test/exponea/exponeaService.spec.ts` covers `ExponeaService.subscribe` only. Neither product repository has a Postman collection for the dealer email body. `brompton-integrations/testride/events/increment-event.json` is a Lambda event for `POST /test-ride/enquiry` with a null body.

These files were re-read while the working tree was `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. `dev` and `origin/dev` are `0a068e281f008dd6860dc5165d2b8417fcaded02`. `git diff 0a068e28 HEAD` was empty for the test-ride service, Bloomreach Engage helper, middleware config, Nuxt config, API Dockerfile, deploy workflow, README, `StoreFinderBTRF`, `StoreFinderDetails`, and `useRandem`.

### 2026-11-10 lint note (`origin/dev` @ `dfd7c6d8`)

BS-3799 and BS-3813 are now on `dev`. PR #1816 (`f7091394`) merged the participating-stores helper below unchanged: `getParticipatingTestRideStores` sits at `composables/useStoreFinder/helpers/index.ts:121-124` on `origin/dev`, and it still has no caller outside its spec. PR #1818 (`dfd7c6d8`) merged the BS-3813 analytics builders. `composables/useGTM/events/index.ts:312-340` adds the types `TestRideCtaSource` and `TestRidePageType` and four builders: `test_ride_cta_click` (`source`, `page_type`, `storefront`), `test_ride_bar_impression`, `test_ride_bar_action` (`minimise` or `restore`) and `test_ride_request_submitted` (`store_id`, `models`, `storefront`). `composables/useGTM/helpers/index.ts:169-175` adds `getTestRidePageType(routeName, path)`, which maps `blog-article` to article, `product` to product, the two store-finder routes to `store_finder`, the catch-all `all` to home on `/` and article elsewhere, and anything else to other. The only wired push is in `StoreFinderDetails.vue:143-148`: the Book a Test Ride button now pushes `test_ride_cta_click` with source and page type `store_finder` and the storefront name, after the existing `cta_click`. The impression, bar-action and request-submitted builders have no caller on `dev`. So the older statement "No impression or `page_type` keys" is true of what the site sends today, except the store-finder CTA click, which now carries `page_type`. Earlier citations of `StoreFinderDetails.vue:142-146` moved down one line because `useContext` was added at `:123`. The local `brompton-vsf` checkout is still `81ca1423`, two merges behind.

### 2026-11-04 note (BS-3799, `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, local only, parent `724f0182`; merged 2026-11-10 lint, see above)

`brompton-vsf` @ `0d0c3677` — `composables/useStoreFinder/helpers/index.ts:121-124` adds `getParticipatingTestRideStores(stores)`, which returns `(stores ?? []).filter(item => checkTestRidesAvailableAtStore(item?.locationInformation))`. `checkTestRidesAvailableAtStore` (`:116-119`) needs the attribute `Test_Ride__c` and the show-email attribute both equal to `'true'`, read through `hasAttribute` (`:49`), which is null-safe. That is why the helper needs no separate `locationInformation` guard. A blank shop email does not remove a store, and the helper reads no `Level__c` or `Show_on_Dealer_Locater__c`. It accepts `null`, `undefined`, and `[]`, returns the original store objects in input order, and mutates nothing. It does not sort (sorting is BS-3800, [ADR-001](../decisions/ADR-001-nearest-store-order.md)) and it does not call Randem. Spec: `tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts` (12 tests).

Settled by Jira edit history: Kamil Stepien removed AC4 (country-wide "no participating stores in this market") on 3 Nov 2026, struck in David Tidy's 2026-11-03 AC edit. The 600-mile expanded search is superseded. The market-availability function and any Randem market query are not built. The 300-mile request, the failure state, and the message render stay with BS-3803 and BS-3812. No caller exists yet, so no page changes on this commit.

Placement lesson: the first version was a loose file `useStoreFinder/getParticipatingTestRideStores.ts`, because the spec's "leave unchanged" list named `helpers/index.ts` as a whole file. It was moved into `helpers/index.ts` (a new export, no existing export changed). Pure helpers always go in `helpers/index.ts`. Mutation probes: dropping `item?.` or `?? []` or replacing the check with `true` each fail a test. The old `!!item?.locationInformation &&` guard is an equivalent mutant.

### 2026-11-25 stow note (BS-3801, PR #1830 open, `feature/BS-3801-test-ride-page-shell` @ `7bb3969e`)

Everything in this note is on the BS-3801 branch, which PR #1830 proposes to `dev`. On `origin/dev` @ `d2a7a8fb` the statements above still hold: there is no `/find-a-store/test-ride` route. Re-check `origin/dev` before citing this note as shipped. BS-3901's wide layout is a separate commit (`12b0d47e`) on its own branch and PR #1831, stacked on this one.

**The request page.** `brompton-vsf` @ `7bb3969e` — `nuxt.config.js:251-255` pushes a sibling route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` that renders `pages/TestRide/TestRide.vue`, inside the same `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` block as Find a Store and before `sortRoutes`. It is a sibling, not a child, because no page has a `<router-view>` (see [find-a-store.md](find-a-store.md) §7). Registering it takes the path away from the catch-all, so the Bloomreach content pages that a live check on 18 Nov 2026 found at this address in UK, US, DE, FR, NL, IT, ES and JP stop showing once it ships. The developer decided that replacement needs no PO question and tells the market editors before release (BS-3801 grill D8).

The page (`pages/TestRide/TestRide.vue:1-30` @ `7bb3969e`) is one column at every width: an optional `PageHero` banner, an `h1` heading, an intro, three empty sections (`#test-ride-model`, `#test-ride-closest-store` holding the empty `#test-ride-map` region, `#test-ride-contact`), and a Send Request `button` with `type="button"` and no handler. It mounts no `<br-component>`, so the page content ends on that button and the shared layout footer follows. It does not call `useStoreFinder`, so `sf_results` stays the Find a Store list, and it pushes no analytics. BS-3802, BS-3803 and BS-3804 fill the three sections, and BS-3804 owns the greyed-out Send Request look. `useMeta` sets the tab title to the heading (`:59`), and the empty `head: {}` option (`:44`) is what lets `useMeta` work in a `defineComponent` page.

**The `testRideFormConfig` group.** Bloomreach CMS editors built this field group in the per-market `vue-storefront/config` document under BS-3812, which shipped no website code. BS-3801 wired it by the house pattern every earlier group used: the interface `VueStorefrontTestRideFormConfigBR` and an optional root key (`types/bloomreach/VueStorefrontConfigBR.ts:125-144`, `:156`), a `null`-initialised Pinia field (`stores/bloomreachVsfConfig.ts`), a guarded `load()` assignment (`composables/useBloomreachVsfConfig/index.ts:71-82`), and the shared mock. The page reads six fields through `storeToRefs` and a computed `copy` object (`TestRide.vue:48-55`):

| Page text | Field | Code fallback |
| :--- | :--- | :--- |
| Heading and tab title | `inlineCardHeading` | Try a Brompton |
| Intro | `inlineCardBody` | Submit this form and the store will contact you to schedule an appointment. |
| Model section heading | `heading` | Which model(s) do you want to try? |
| Store section heading | `storeHeading` | Select your closest store |
| Contact section heading | `contactHeading` | Your contact details |
| Button label | `sendRequestLabel` | Send Request |

> [!unverified] The developer still has to confirm with Asitha Navaratne that the "Inline Card" fields mean this page's heading and intro rather than the article card's. If they mean the article card, only those two bindings move, per BS-3801 brief Bucket A (2026-11-25)

> [!unverified] `storeHeading`, `contactHeading`, `sendRequestLabel` and `heroImage` were agreed with Asitha on 22 Nov 2026 but the code comment at `VueStorefrontConfigBR.ts:139` says they are not in Bloomreach yet; the CMS was not re-read for this note (2026-11-25)

> [!contradicted] The store heading, contact heading and Send Request rows no longer hold as the contract. David Tidy's translations sheet v1.9 (BS-3812 attachment `1020009`, 2 Dec 2026) marks rows 22, 28 and 37 "Language file/hardcode", and the developer followed it (BS-3812 grill G1): they become `$t` keys and the three Bloomreach fields are dropped. The same sheet makes `crmSignup` the marketing opt-in (row 36) and puts the call-to-action labels and bar in a Bloomreach Engage weblayer (rows 2 to 4). BS-3812 contracts C2, C3, C5 and C6 carry the change, and the BS-3801 branch still reads the three fields until it is synced (2026-12-03)

A blank or missing field shows its fallback and writes no log, and a market without the group (all except the US test channel on 22 Nov 2026) shows only the code sentences. That follows the house pattern for config groups (inline fallback, no log) and is recorded under the per-channel config rule in [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 7. Later stories that read this group (BS-3802, BS-3804, BS-3807) reuse the interface and write their own fallbacks. All six fields bind as `{{ }}` text, never `v-html`.

Two fields take a different path through `load()`. `heroImage` is copied as given, skipping the shared `sanitizeHtmlValue`, because that sanitizer turns `&` in an image address into `&amp;`. `whatToExpectItems` (the rich-text list BS-3807 shows) gets its own `sanitizeHtml` call with the shared tags plus `ul` and `li` (`index.ts:73-81`), because `sanitizeHtmlValue` (`:10-19`) keeps only `b`, `i`, `em`, `strong` and `a` and would flatten the list (grill D10). `sanitizeHtmlValue` itself is unchanged.

**The banner.** `PageHero` (`components/brompton/organisms/PageHero/PageHero.vue`) mounts only when `getImageUrlFromBR(heroImage)` returns a URL (`TestRide.vue:3-9`, `:56`), because an empty banner is a tall blank block. The same picture and alt text fill both the phone and wide slots. The page does not pass `image-high-fetch-priority`, so both images get `loading="lazy"` (`PageHero.vue:17-18`, `:26-27`) even though the banner is at the top of the page. The senior review (N8) handed that to BS-3901.

**Styles.** The page root has no margin, so the banner runs edge to edge. The heading, intro and sections take the page gutter as side padding (`--brom-page-gutter`, `--brom-page-gutter-lg` from 1024px), and Send Request is narrowed by the gutter instead, because padding on a button widens it (`pages/TestRide/TestRide.scss:5-15`, `:39-47`).

**Delivery lesson.** BS-3901's wide layout was first built in the same uncommitted tree, which broke BS-3801's one-column QA item. The senior review blocked it, the developer chose to split, and each story now ships its own commit and PR. Two stories that share one page file get one branch each, the second cut from the first story's commit.

### 2026-11-26 stow note (BS-3801 phone fix pass, BS-3901 desktop layout; `feature/BS-3901-test-ride-desktop-layout` @ `dd5532ba`)

This note adds to and corrects the 25 Nov note above. Every line below was read with `git show dd5532ba:<path>`. That commit contains BS-3801 @ `aa6f7a5c`, which contains `origin/dev` @ `5ab9b7b6`. `origin/dev` has no `pages/TestRide/` yet: BS-3801's PR #1830 is `OPEN` (base `dev`) and BS-3901's #1831 is stacked on it. Re-check `origin/dev` before citing any of this as shipped.

> [!unverified] Everything in this note sits on unmerged branches (#1830, #1831), not on `origin/dev` @ `5ab9b7b6`. Re-read the cited lines after #1830 merges (2026-11-26)

**Corrections to the 25 Nov note.** The page now passes `image-high-fetch-priority` to `PageHero` (`brompton-vsf` @ `dd5532ba` — `pages/TestRide/TestRide.vue:9`), so both banner pictures load with `fetchpriority="high"` and no `loading="lazy"` (`PageHero.vue:17-18`, `:26-27`). The `load()` assignment is now `composables/useBloomreachVsfConfig/index.ts:72-83`, and the inner `whatToExpectItems &&` guard is gone (see below). BS-3901's wide layout is still its own commit `12b0d47e`; the branch head is `dd5532ba`.

**Below 1024px (BS-3801 prototype smoke fix pass, 26 Nov).** Three rules in `pages/TestRide/TestRide.scss` follow prototype v1.8 (indicative). Each sits inside `for-mobile`, so nothing changes from 1024px.
- **Centred 600px column** (`TestRide.scss:5-9`): the page root gets `width: 100%`, `max-width: 600px` and `margin: 0 auto`. `width: 100%` is needed because the root's parent in `layouts/default.vue` is a flex column, where `margin: auto` alone shrinks the root to its content (503px at 768px in the browser check). On windows up to 600px the column is the window, so the banner still runs edge to edge. There is no margin outside the block, so from 1024px the banner still spans the window.
- **16:10 banner** (`:11-16`): `::v-deep .page-hero { min-height: 0; aspect-ratio: 16 / 10 }`. A plain scoped `.page-hero` never matches, because PageHero's root element carries only PageHero's own scope id (checked in the browser). The deep selector compiles to `.test-ride[data-v] .page-hero` and outranks PageHero's own `min-height: 80vh` (`PageHero.scss:9`). The phone picture is absolutely positioned with `object-fit: cover` (`PageHero.scss:13-30`), so it fills the box.
- **Square map outside the gutter** (`:95-100`): `#test-ride-map` gets `width: auto`, `margin: 0 calc(-1 * var(--brom-page-gutter))`, `min-height: 0` and `aspect-ratio: 1 / 1`, so it cancels the section's 16px side padding and is as wide as the column.
- Nothing scales below 390px, although prototype v1.8's `fit()` zooms (smoke A5, "Leave fixed", BS-3801 grill).

**The `whatToExpectItems` guard.** `load()` runs on every page from `layouts/default.vue`, and only the US test channel has the `testRideFormConfig` group in the CMS (22 Nov). So the outer guard stays for good: `!document.testRideFormConfig ? null : {...}` (`index.ts:72`). The inner `whatToExpectItems &&` guard (with the optional mark on the type and the test that covered a group without the field) was dropped after Asitha Navaratne's review comment on #1831, because that field feeds BS-3807's confirmation list and is always filled where the group exists, and the other config groups carry no checks either. Accepted risk: if an editor publishes the group without that field, `load()` throws on that channel, logs one error per page render (`index.ts:84-91`), and the page shows the English fallbacks. Source: `.scratch/work/_discussions/2026-11-25-bs-3901-asitha-review-comment/notes.md` Q2 and Q3.

**Send Request look (BS-3801 grill D11 and D13, review B1).** The button is Brompton Blue `#002FA7`, defined once as `--test-ride-submit-blue` on its own rule (`TestRide.scss:103-131`), with white uppercase text. Hover keeps the shared `sf-button` light grey drop shadow and the blue background and text. Press (`:active`) is flat `#002FA7` through the `background` shorthand, which clears the shared gradient so no ripple plays on release, with `--button-text-decoration: none`, so no underline. The phone tap highlight is left alone. The developer decided this on 25 Nov, beyond both options the review offered (`review-findings.md` B1). The shared button's own hover and press rules are at `node_modules/@storefront-ui/shared/styles/components/atoms/SfButton.scss:60-70`, cited from the spec and not re-read for this note.

**From 1024px (BS-3901).** Rules are in `TestRide.scss` and `TestRide.vue` @ `dd5532ba`, inside `for-desktop`.
- **1400px band** (`scss:36-45`): the heading, intro and each `test-ride__band` section take `width: 100%`, `max-width: calc(1400px + 2 * var(--brom-page-gutter-lg))` and automatic side margins. The 32px gutter padding sits outside the 1400px content cap. The banner is outside the band and keeps the full window width. The heading and intro join the band through the selector list, not a class, so BS-3801's page tests are unchanged (BS-3901 D6).
- **Store row** (`vue:18-21`, `scss:53-72`): `.test-ride__store-row` holds `#test-ride-map` first in the DOM and an empty `#test-ride-store-cards` second. From 1024px the row is flex with a `--brom-spacer-lg` gap, both cells are `flex: 1 1 0; min-width: 0`, and `order: -1` moves the cards left. Below 1024px the map sits above the card cell. From 1024px the DOM order (map, cards) differs from the screen order (cards, map), which BS-3803 must settle when it fills the cell (WCAG 1.3.2 and 2.4.3).
- **45rem contact column** (`vue:23`, `scss:47-51`): `#test-ride-contact` carries `test-ride__band--narrow`, with 45rem of content, the gutter outside it, centred (D5).
- **Send Request cap** (`scss:127-130`): the button has no band class. Its own rule gives `width: calc(100% - 2 * var(--brom-page-gutter-lg))` and `max-width: 45rem`, so it lines up with the contact content (D7).
- **PageHero eager prop** (`vue:9`): both banner pictures become eager, so the hidden one competes with the visible one. The spec accepts that.
- **Contracts**: BS-3901#C1 (the store row, consumed by BS-3803) and BS-3901#C2 (contact and Send Request width, consumed by BS-3804), rows C1 and C2 in `.scratch/work/BS-3901/agent-tech-spec.md`. BS-3803 binds its map to `#test-ride-map` and its cards to `#test-ride-store-cards`. BS-3804 lays its fields out inside the 45rem column and sets no width of its own.
- **Not built**: the prototype's desktop summary box. The developer is raising it with the PO as a possible separate story after BS-3803 (BS-3901 D1 and D4).

**Browser-check traps.** In the browser pane the pixel ratio is 1.5, so "1023px" matches neither breakpoint; check at 1022px for the phone layout and 1024px for the desktop one. At 1024px `.header__icons` runs to 1174px and the page scrolls sideways, on this page and on `/find-a-store` alike. That predates both stories and neither fixes it. On 26 Nov (US shop, `us.localhost:3000`) the 1022, 1024, 1280 and 1600px measurements in `.scratch/work/BS-3901/pr-and-qa-handover.md` matched the CSS; the banner was not seen because no `heroImage` is filled in the CMS.

### 2026-12-04 stow note (BS-3803, Closest store section; PR #1838 merged as `519fcb49`, read on `origin/dev` @ `243cf204`)

BS-3803 fills the Closest store section that BS-3801 left empty and BS-3901 laid out. The section asks for the customer's location, shows four participating shops at a time beside a Google Map, and lets the customer pick the shop that gets the request. Every line below was read with `git show origin/dev:<path>` at `243cf204`, which contains `519fcb49`. The card-postcode fix is the open follow-up PR #1841 (`feature/BS-3803-card-address-postcode` @ `4c12813e`) and is cited separately.

**Own state, never Find a Store's.** `useTestRideLocation(googleMapsLoader)` (`composables/useTestRideLocation/index.ts:15`) holds ordinary refs, and its header comment says Find a Store's shared `sf_*` state is never written (`:13`). It calls `useRandem().findNearestStores` itself with `measure: 'mi'` and `radius: 300` (`:40-46`), the same circle as Find a Store. The page calls it once (`pages/TestRide/TestRide.vue:368`) and renders `TestRideStoreList` and `TestRideStoreMap` from the same sorted array (`:92`, `:102`). This is the isolation rule in [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 4 applied to a second page.

**Order and who is listed.** The composable passes the Randem response through BS-3799's `getParticipatingTestRideStores`, which returns a new array, and sorts that copy with `compareStoresByDistanceThenName(a, b, i18n.locale)` (`index.ts:57-59`). The compare lives in `composables/useStoreFinder/helpers/nearestStoreOrder.ts` (whole file, 20 lines): numeric `distance` ascending, then `storeName` with `localeCompare` in the storefront locale, and a shop with no name last. It is [ADR-001](../decisions/ADR-001-nearest-store-order.md)'s decision 1, built here as contract `BS-3803#C4` for BS-3800 to reuse in `getFilteredStores`. Find a Store still sorts by distance alone until that follow-up lands. The first shop in this order is pre-selected.

**A failed request is not an empty list.** The composable checks `error.value.findNearestStores` before filtering and sets `message` to `'requestFailed'` without touching the previous area, shops, selection or camera (`index.ts:52-53`). It does this first because the participating helper turns an `undefined` response into `[]`, which would otherwise read as "no shops". A successful search with no participating shop sets `'notAvailable'` (`:66`), and a place Google cannot resolve sets `'locationNotFound'` (`:127`). `isEmpty` is true only once a shop search has answered with an empty participating list (`:31`), so the empty card and grey map follow the shop data, and a later not-found search changes only the message line (grill D10).

**Default city first, then the prompt (grill D9).** On mount the composable searches the market's `storeFinderDefaultLocations` city straight away (`:18`) and asks `navigator.geolocation.getCurrentPosition` in the same tick (`:83`). If the customer allows it, the reverse-geocoded place replaces the default city (`:103`). A refusal, timeout or unsupported country leaves the default city with no sentence. The earlier design waited blank for the answer, and Chrome and Firefox can leave the prompt unanswered forever.

**Only the newest search wins (grill D8).** One counter, `latestRequest` (`:28`), numbers the default-city search, the device lookup and each typed search. Each search returns without writing state if a newer one started during its awaits (`:49`, `:124`), and the device lookup carries on only if no typed search ran since it started (`:79`, `:94`). Without it, allowing the prompt after typing a postcode replaced the typed result.

**Map behaviour.** `TestRideStoreMap` builds its own Google Map on BS-3801's `#test-ride-map` (`TestRideStoreMap.vue:164`) with `scrollwheel: false` and a gesture mode read from `matchMedia('(min-width: 1024px)')`: `greedy` from 1024px, so a one-finger drag pans, and `cooperative` below it, so a one-finger swipe scrolls the page and two fingers move the map (`:16-20`, `:172-173`). The mode is read when the map is built or unlocked, so rotating a tablet across 1024px mid-visit is not followed. Pins reuse Find a Store's `createStoreMarkerElement` (`:132`). A single pin zooms to 16 (`:8`, `:94`), several pins `fitBounds` the visible slice (`:98`). In the no-store state the map is locked with `gestureHandling: 'none'` and no zoom buttons, and set to zoom 10 on the searched point (`:10`, `:111-114`). The next search with shops restores both (`:119`). Find a Store's `StoreFinderMap.vue` constructor is unchanged.

**Cards.** `TestRideStoreList` shows four cards at a time (`TestRideStoreList.vue:83-85`), "Load more stores" adds four (`:43-49`, `:92`), and the selected card carries `aria-pressed` (`:32`). Name and Randem's `distanceText` are shown unchanged (no "away" suffix, grill D2b-1). On `origin/dev` the address is `getStoreAddress`, street and city only (`:38`, `:58`), while BS-3805's request summary adds the postcode. QA logged that as a defect on 4 Dec 2026 (Jira comment 476897).

> [!unverified] The postcode fix is in open PR #1841 only: `getStoreAddressWithPostcode` at `composables/useStoreFinder/helpers/index.ts:16-17` on `feature/BS-3803-card-address-postcode` @ `4c12813e` returns `[getStoreAddress(location), location?.zipCode].filter(Boolean).join(' ')`, and both the card and `TestRideSummary` call it (contract `BS-3803#C5`, consumer BS-3805). Re-read on `origin/dev` once #1841 merges (2026-12-04)

**Copy.** Every store-search sentence is a `$t` key in `lang/*.js`: the area sentence `Showing locations near {location}` as an `<i18n>` path (`TestRide.vue:33`), and the not-found, failed-request and 300-mile sentences through `STORE_MESSAGE_KEYS` (`:284`) in one `role="alert"` line (`:80`). That follows translation sheet v1.9, which marks these rows "Language file/hardcode". The 300-mile sentence is the BS-3799 acceptance-criterion text word for word with no links (grill D5b, Asitha Navaratne with the developer, 3 Dec 2026). The empty card's two sentences have no sheet row yet, so they are English on every storefront.

**Contracts this section provides** (rows in `.scratch/work/BS-3803/agent-tech-spec.md` §4): C1 `participatingShops` (sorted, never `null`, unchanged by a failure; BS-3802 narrows it by model without a second Randem call), C2 the `stores` / `selectedStoreId` / `select` interface shared by list and map (BS-3802), C3 `selectedStore` with the shop's `emailAddress`, which this section never renders (BS-3804, BS-3805), C4 the compare (BS-3800), and C5 the address helper (BS-3805, on #1841).

**Where the build differs from the acceptance criteria.** PROVISIONAL (Pending PO confirmation on BS-3803): Product has not replied to `decisions-fyi.md`, and the developer accepted the risk on each row in `manifest.json` `acDeviations`.
- V1: AC3 asks for the not-found error "from the VSF config". It is a language-file key with the v1.9 sheet row 25 translations.
- V2: around the BS-3799 sentence, the prototype v1.8 empty card and a grey, locked map (from 1024px; hidden below) are added, which no criterion asks for.
- V3: AC6 says dragging pans the map. On phones (below 1024px) one finger scrolls the page instead, because a customer scrolling the form got stuck panning the map (grill D16, kept after senior review B1).

**Traps found while building.**
- *Map height.* From 1024px the map is always four store cards tall, measured by the list, set by the page as `--test-ride-map-height` on the store row (`TestRide.vue:88`) and read by the map (`TestRideStoreMap.scss:9`), even with fewer than four shops, and the empty card copies that height (`TestRideStoreList.scss:118`) (grill D15, which replaced a 200px and then a 300px floor). Randem dev has only two London shops, so a short map on the dev site is the data, not a bug.
- *Smoke on localhost.* The dev Maps key has no Geocoding API, so a typed postcode cannot be resolved locally. Smokes set a London place on the page instead.
- *Squash merge.* PR #1838 was squash-merged, so review fixes after the merge went on a new branch cut from `origin/dev` @ `243cf204`, not the old `feature/BS-3803-test-ride-store-selection`.

## Refinement precedents from the BS-3798 epic

These are Jira facts from the BS-3798 epic, not code claims. They moved here on 2026-10-28 from rule `02`, `.cursor/agents/ba-refinement-analyst.md`, and `/bearings`, which now describe the pattern without names. Re-check the ticket's current Jira history before reusing any of them.

- **Feature Descriptions vs. Story Description**: David Tidy, the PO, dropped assumptions A2, A3, and A7 from the epic's `Feature Descriptions` at 16:34 on 9 Oct 2026. `Story Description` stayed the creation snapshot and still lists them.
- **Tech lead comment**: Asitha Navaratne's implementation guidance in comments is the tech lead input to compare against the written acceptance criteria.
- **The epic's HTML prototype**: `online-booking-1.4.html` showed a remembered "Test ride requested" state and a desktop email button. BS-3807 overrides both, so they were Bucket A. On 27 Oct 2026 David marked prototype 1.4 "DO NOT USE" and pointed Feature Descriptions at prototype 1.8.
- **Bucket B (feasibility gap)**: BS-3799 AC4 assumed a country-wide store query, but Randem `GET /distance/nearby` only searches a 300-mile radius around one point. AC3 assumed the website could write missing email flags back to Salesforce, and no write-back API exists.
- **Bucket C (product contradiction)**: BS-3800 AC2 required nearest-first sorting on `/find-a-store`, while a story note edited the same minute said *"This should not change current store finder behaviour"*. BS-3802 carried both "Interest only" and "Filter stores by model stock" scenarios.
- **Build order used by `/bearings`**: BS-3799 store filtering, then BS-3800 sorting, then BS-3801..BS-3804 request form, then BS-3805..BS-3806 Engage emails, then BS-3808..BS-3811 entry points, then BS-3813 GTM tracking.
