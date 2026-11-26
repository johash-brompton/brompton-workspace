# BS-3801 vs origin/dev drift preview (#1833)

- Date: 2026-11-26
- BS-3801 branch: `origin/feature/BS-3801-test-ride-page-shell` @ `54241cd7` (cut from `61bc4263`)
- `origin/dev` @ `5ab9b7b6` (adds BS-1400 commits `d06bc739`, `3460ed3c` and their merges, plus #1833 `5ab9b7b6`)
- Method: read-only `git diff 61bc4263 <ref> -- <path>` on each side. No merge was run, so "clean" below is a prediction from line positions, not a trial merge.
- BS-1400 touches none of the four shared files. It changes only StoreFinderDetails (vue, scss, spec). BS-3801 does not touch StoreFinderDetails, so no overlap.
- Files changed on both sides: exactly four. `composables/useBloomreachVsfConfig/index.ts`, `types/bloomreach/VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `tests/__mocks__/bloomreachVsfConfig.mock.ts`.
- Files only on dev (no overlap with BS-3801): StoreFinderBTRF vue/spec, StoreFinderDetails vue/scss/spec, `composables/useRandem/index.ts` and `types/index.ts`, `integrations/src/testRide/{index,testRideService,types}.ts`.

Result: no textual conflict is expected in any of the four files. Every pair of hunks is on separate lines.

---

## 1. `composables/useBloomreachVsfConfig/index.ts`

Conflict: no (nearby but separate). In the base file, #1833 changes only line 65 (the `termsAndConditionsCheckboxLabel` line, plus a trailing comma). BS-3801 adds the destructure entry at base lines 33-34 and inserts the `testRideFormConfig.value = ...` block after base line 69 (`headerConfig.value = ...`). Lines 66-69 lie between the two changes, so git should merge them cleanly. The diff context windows overlap on lines 67-68, but the changed lines do not touch.

#1833 hunk:
```diff
         termsAndConditionsCheckboxLabel: sanitizeHtmlValue(document.formConfig?.termsAndConditionsCheckboxLabel),
+        testRideDetailsConsentLabel: sanitizeHtmlValue(document.formConfig?.testRideDetailsConsentLabel)
```

BS-3801 hunks:
```diff
     headerConfig
+    ,testRideFormConfig        (destructure list: "headerConfig," then "testRideFormConfig")
...
       headerConfig.value = document.headerConfig;
+      testRideFormConfig.value = !document.testRideFormConfig ? null : { ...whatToExpectItems sanitized... };
```

Resolved text if git does ask for help (keep both, nothing else changes):
```ts
      formConfig.value = {
        marketingSignUpCheckboxLabel: sanitizeHtmlValue(document.formConfig?.marketingSignUpCheckboxLabel),
        termsAndConditionsCheckboxLabel: sanitizeHtmlValue(document.formConfig?.termsAndConditionsCheckboxLabel),
        testRideDetailsConsentLabel: sanitizeHtmlValue(document.formConfig?.testRideDetailsConsentLabel)
      };
      myRegisteredBikesPageConfig.value = document.myRegisteredBikesPageConfig;
      checkoutLoginPageConfig.value = document.checkoutLoginPageConfig;
      headerConfig.value = document.headerConfig;
      testRideFormConfig.value = !document.testRideFormConfig ? null : {
        ...document.testRideFormConfig,
        whatToExpectItems: {
          ...document.testRideFormConfig.whatToExpectItems,
          value: sanitizeHtml(document.testRideFormConfig.whatToExpectItems.value, {
            allowedTags: [ 'b', 'i', 'em', 'strong', 'a', 'ul', 'li' ],
            allowedAttributes: { 'a': [ 'href', 'target' ] }
          })
        }
      };
```

## 2. `types/bloomreach/VueStorefrontConfigBR.ts`

Conflict: no. #1833 adds one line inside `VueStorefrontFormConfigBR` (base line ~62-63). BS-3801 adds a new `VueStorefrontTestRideFormConfigBR` interface after `VueStorefrontHeaderConfigBR` (base ~122) and one line inside `VueStorefrontConfigBR` (base ~132). About 60 lines apart.

#1833 hunk:
```diff
 export interface VueStorefrontFormConfigBR {
   marketingSignUpCheckboxLabel: string;
   termsAndConditionsCheckboxLabel: string;
+  testRideDetailsConsentLabel: string;
 }
```

BS-3801 hunks: new interface `VueStorefrontTestRideFormConfigBR` (13 required fields, 4 optional) and `testRideFormConfig?: VueStorefrontTestRideFormConfigBR;` at the end of `VueStorefrontConfigBR`.

Resolved: keep both, i.e. `VueStorefrontFormConfigBR` ends with `testRideDetailsConsentLabel: string;` and `VueStorefrontConfigBR` ends with `testRideFormConfig?: ...`. No manual edit needed.

## 3. `stores/bloomreachVsfConfig.ts`

Conflict: no. #1833 adds one getter line after `termsAndConditionsCheckboxLabel` (base ~40). BS-3801 changes the import list (line 11), the state interface (line ~24) and the state initialiser (line ~38), all above the getters. The nearest BS-3801 change (`headerConfig: null,` plus `testRideFormConfig: null` at ~38) is still 2 lines before the getter line, separated by `}),` and `getters: {`.

#1833 hunk:
```diff
     termsAndConditionsCheckboxLabel: (state): string => state.formConfig?.termsAndConditionsCheckboxLabel,
+    testRideDetailsConsentLabel: (state): string => state.formConfig?.testRideDetailsConsentLabel,
```

BS-3801 hunks: import `VueStorefrontTestRideFormConfigBR`; `testRideFormConfig: VueStorefrontTestRideFormConfigBR | null;` in the state interface; `testRideFormConfig: null` in state.

Resolved: keep both. The store gets the new state field and the new getter, which are independent names.

## 4. `tests/__mocks__/bloomreachVsfConfig.mock.ts`

Conflict: no. #1833 edits the `formConfig` object (base ~187-190). BS-3801 changes the import on line 1 and appends a new exported `createTestRideFormConfigMock` after the closing `});` of `createBloomreachVsfConfigMock` (base ~250). Both are far from each other.

#1833 hunk:
```diff
-    termsAndConditionsCheckboxLabel: '...terms</a>'
+    termsAndConditionsCheckboxLabel: '...terms</a>',
+    testRideDetailsConsentLabel: 'I consent to my details being shared with the store for the purpose of this test ride'
```

BS-3801 hunks: `import { VueStorefrontConfigBR, VueStorefrontTestRideFormConfigBR } from '~/types';` and the new `createTestRideFormConfigMock` export.

Resolved: keep both. Note the BS-3801 mock is a separate factory. `createBloomreachVsfConfigMock()` on both branches has no `testRideFormConfig` key, and the BS-3801 specs merge it in with `{ ...bloomreachVsfConfigMock, testRideFormConfig }`. No change to the main factory is needed.

---

## Semantic-risk section

1. Two separate config groups, no name clash. #1833 adds a field to the existing `formConfig` group (`testRideDetailsConsentLabel`). BS-3801 adds a new top-level group `testRideFormConfig`. The names differ (`testRideDetailsConsentLabel` vs the BS-3801 `crmSignup`, `inlineCardHeading` etc.), so nothing shadows anything. The loader keeps them in separate store refs.
2. Loader sanitize lists do not clash. #1833 passes its label through `sanitizeHtmlValue` (the helper at the top of the file, returns `''` for non-strings). BS-3801 sanitises only `whatToExpectItems.value` with its own tag list. The rest of `testRideFormConfig` is stored as it arrives. If the page later renders another BS-3801 field as HTML (for example `crmSignup`), that is a BS-3801 follow-up, not a merge issue.
3. The mock needs both groups only for tests that read both. Right now none do. `load.spec.ts` line 45 (`formConfig` `toStrictEqual` the mock) passes after the merge, because the loader now copies `testRideDetailsConsentLabel` and the dev mock contains it. Note that on the BS-3801 branch alone, that spec would fail once the mock gains the field without the loader change; merging both sides together fixes that, so do not take only one side of `index.ts` or the mock.
4. Do not resolve with "take theirs/ours" on whole files. Taking dev's version of any of the four files would silently drop BS-3801's group (the page and its tests would then fail at compile or at runtime); taking BS-3801's version would drop #1833's consent label and break StoreFinderBTRF.
5. StoreFinderBTRF and useRandem (#1833) do not affect the test ride page. `pages/TestRide/TestRide.vue` reads only `testRideFormConfig` from the store and imports `PageHero` and the image helpers. It imports no StoreFinderBTRF, no `useRandem`, and no logger. `TestRide.spec.ts` (lines ~102-115) asserts that the source does not contain `StoreFinderBTRF`, `useStoreFinder`, `sendBookTestRideEmail`, or `useLogger`. The #1833 diff adds none of those strings to `TestRide.vue`, so that guard stays green. The new `sendTestRideConsentDeclinedEvent` is a different name from anything the guard lists.
6. Route clash check. `nuxt.config.js` is untouched by dev since `61bc4263`, so BS-3801's `/find-a-store/test-ride` route merges without conflict. Dev's #1833 consent checkbox lives in the Book a Test Ride modal on the store pages, which is a different surface from the BS-3801 page. If the product later wants the consent checkbox on the new page, that is a new ticket decision, not part of this merge.
7. Unrelated to BS-3801 but worth knowing: #1833 adds a Bloomreach consent event with a `TODO: confirm the consent category name` (`category: 'test_ride_details'`) in `integrations/src/testRide/testRideService.ts`. That is a dev-side open item, not caused by the merge.
8. Residual uncertainty: line-position reasoning predicts a clean merge, but git compares changed regions with zero or one lines of slack. Region separations here are 4 lines in `index.ts` (changed line 65 vs insertion after 69), 2 lines in the store, and far apart elsewhere, so the risk is low. Confirm with `git status` right after the merge.

## Jest specs to run after merging

Run from `brompton-vsf`:

1. `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` (BS-3801's three new tests, plus the existing `formConfig` strict-equal test that needs both sides present).
2. `pages/TestRide/TestRide.spec.ts` (BS-3801 page shell; includes the forbidden-import guard).
3. `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` (#1833 consent checkbox; confirms the store getter and mock merged correctly).
4. `components/brompton/organisms/RegistrationForm/RegistrationForm.spec.ts` (reads `formConfig` from the shared mock).
5. `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` (BS-1400 changes, no overlap, quick sanity check).
6. Any spec for `useRandem` and `integrations/src/testRide` (if present, dev-only change; run for a green baseline).

Also run ReadLints / `npx tsc --noEmit` (or the repo's type check) on the four merged files, since a mock or type that lost one of the two groups would show up there first.
