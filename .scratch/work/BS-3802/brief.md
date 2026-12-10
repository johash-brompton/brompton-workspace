# BS-3802 — Request form: choose model(s) of interest (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_TO_IMPLEMENT` (8 GREEN / 0 RED Requirements)
> **Jira**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-15`); re-checked at `origin/dev` @ `724f0182` (`2026-10-27`) and at `origin/dev` @ `5c262cf7` (`2026-11-11`), where the `useStoreFinder` helper and composable, the Find a Store dropdowns, and `lang/*.js` changed; citations to those files are at `5c262cf7`

David Tidy closed the shop-list choice on this story on 21 and 22 Oct 2026. On 4 Nov 2026 at 08:48 UTC he answered the matching question on the parent epic: he believes the model-to-shop and shop-to-model limits already exist and "should use the existing calls". That matches the design below, so nothing is reopened.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story fills the model section of the new test-ride form at `/find-a-store/test-ride`. The page shell is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The customer tells the shop which Brompton lines they hope to ride, and that choice also decides which shops stay on the list. Vue Storefront (also called Alokai) is the website framework. It runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser.

David Tidy saved the original scenarios at **11:42 UK time on 9 Oct 2026**. At **17:39** the same day he added the shop-list and grey-out scenarios and left Interest only in place. He then changed the field three more times:

- **21 Oct 2026, 09:59 UK**: he struck "Selecting store before model" and "Interest only". Asitha Navaratne had asked on **13 Oct 2026 at 07:08 UK** whether "availability" in Interest only meant inventory of the selected model, or whether the shop has that model. David struck the scenario. Asitha's only later comment, at **10:21** the same morning, says "items will not be greyed out".
- **22 Oct 2026, 16:24 UK**: the shop-list scenario now says the stores returned are only stores that stock those exact models and are flagged as Test Ride.
- **27 Oct 2026, 09:25 UK**: the first group is named Standard, where it used to say Pedal. The Given line now reads "I Selectstandard or electric options". The When line is still "I select one or more models".

The live scenarios say:

- From anywhere other than a bike page, the field shows **Any model**.
- From a bike page for a model line, for example C Line, that line is already selected. [BS-3811](https://brompton.atlassian.net/browse/BS-3811) owns the bike-page button and says the customer can add more lines after they arrive.
- The dropdown has two groups. Standard: T Line, C Line, P Line, G Line, A Line. Electric: Electric T Line, Electric C Line, Electric P Line, Electric G Line. The chosen lines show in the field.
- After one or more lines are chosen, the shops returned are only shops that stock those exact models and are flagged as Test Ride.
- Choosing **Any model** clears the other selections.
- The grey-out scenario and Interest only are struck through. Renewed bikes are still named in the parent feature, which David re-saved at **09:19 UK on 27 Oct 2026** and left as "Renewed bikes are not available for test ride." That save changed the prototype link to version 1.8 and marked version 1.4 "DO NOT USE". It left "Demo bike availability by store" out of this phase, and it left the form line that calls this field model interest.

The user-story outcome, saved at **14:15 on 9 Oct**, is that the shop can prepare for the visit and ask relevant questions. The story note still says a mapping from the BigCommerce product to a model line is needed for the bike-page pre-select. BigCommerce is the commerce system that stores the bike the customer was looking at.

Neighbouring stories already fix the words around this control. [BS-3804](https://brompton.atlassian.net/browse/BS-3804) sends the chosen lines to the customer profile as one comma-separated list. [BS-3805](https://brompton.atlassian.net/browse/BS-3805) emails the shop those lines, or the words Any model. [BS-3807](https://brompton.atlassian.net/browse/BS-3807) tells the customer, when they picked specific lines, that availability may vary and they should call. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) says a test-ride action on a shop page or on Find a Store keeps today's screen. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) keeps the participating shop list so this story can narrow it.

### 1.2 How the Website Works Today (Codebase Reality)

The new address is not a page yet. Find a Store is registered only as `/find-a-store` and `/find-a-store/stores/:id`. Booking today starts after the customer opens a shop. The Book a Test Ride overlay builds a single bike dropdown from that shop's record, and it always ends with the words Not Sure.

Randem Retail is the dealer directory the website searches. Salesforce is where staff maintain shop flags. Those flags arrive already copied onto each Randem shop, inside an attributes list. A line flag such as `C_Line_Dealer__c` means the shop is listed as selling that range. It is not a count of demo bikes in the shop today. The website's Salesforce connection only reads knowledge articles, so this form cannot ask Salesforce whether a demo bike is on the floor.

The nine lines in the story match the flags the website already knows. There is no Electric A Line flag and no Renewed flag. The Test Ride flag is `Test_Ride__c`. Find a Store's Test Rides filter keeps a shop when that value lowercases to `true`.

```14:23:brompton-vsf/composables/useStoreFinder/types/index.ts
  A_LINE = 'A_Line_Dealer__c',
  C_LINE = 'C_Line_Dealer__c',
  P_LINE = 'P_Line_Dealer__c',
  G_LINE = 'G_Line_Dealer__c',
  T_LINE = 'T_Line_Dealer__c',

  ELECTRIC_C_LINE = 'Electric_C_Line__c',
  ELECTRIC_P_LINE = 'Electric_P_Line__c',
  ELECTRIC_G_LINE = 'Electric_G_Line_Dealer__c',
  ELECTRIC_T_LINE = 'Electric_T_Line__c'
```

```39:49:brompton-vsf/composables/useStoreFinder/types/index.ts
export const ATTRIBUTE_META_CONFIG = {
  [StoreAttributeName.A_LINE]: { label: 'A Line', type: 'bike' },
  [StoreAttributeName.C_LINE]: { label: 'C Line', type: 'bike' },
  [StoreAttributeName.P_LINE]: { label: 'P Line', type: 'bike' },
  [StoreAttributeName.G_LINE]: { label: 'G Line', type: 'bike' },
  [StoreAttributeName.T_LINE]: { label: 'T Line', type: 'bike' },
  
  [StoreAttributeName.ELECTRIC_C_LINE]: { label: 'Electric C Line', type: 'electric' },
  [StoreAttributeName.ELECTRIC_P_LINE]: { label: 'Electric P Line', type: 'electric' },
  [StoreAttributeName.ELECTRIC_G_LINE]: { label: 'Electric G Line', type: 'electric' },
  [StoreAttributeName.ELECTRIC_T_LINE]: { label: 'Electric T Line', type: 'electric' },
```

Find a Store has a separate single-select bike dropdown. Its first choice is All Bike Types, which keeps every shop. Choosing one line keeps shops whose matching flag lowercases to `true`. That filter accepts one line at a time. The unit test locks the single-line case (`tests/unit/composables/useStoreFinder/helpers.spec.ts:359-382`). The Test Rides dropdown is a different branch of the same function: it keeps `Test_Ride__c` and does not also require a line (`helpers/index.ts:72-73`).

```49:51:brompton-vsf/composables/useStoreFinder/helpers/index.ts
const hasAttribute = (location: RandemLocationInformation, name: StoreAttributeName, value: string): boolean => {
  return location?.attributes?.some(attr => attr.name === name && attr.value.toLowerCase() === value) ?? false;
};
```

```109:111:brompton-vsf/composables/useStoreFinder/helpers/index.ts
  if (bikeType && bikeType !== '*') {
    return stores.filter(store => hasAttribute(store.locationInformation, bikeType, 'true'));
  }
```

The overlay dropdown is stricter than that filter. It keeps an attribute only when the value is exactly the lowercase string `true`, then adds Not Sure. The control is one `<select>`, so the customer can pick one label. The submitted value is that label.

```158:162:brompton-vsf/components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue
    const bikeOptions = computed(
      () => {
        const options = props.selectedStore.attributes.map(attribute => attribute.value === 'true' ? mapAttributeToBikeType(attribute.name): null).filter(bikeType => bikeType);
        return [...options, 'Not Sure'];
      }
    );
```

```29:39:brompton-vsf/components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue
          <select 
            v-if="inputType === 'dropdown'"
            :name="`store-finder-contact-form-${name}`"
            :value="value"
            @input="$emit('input', $event.target.value)"
            :aria-invalid="errors[0] ? true : null"
            :aria-describedby="errors[0] ? `store-finder-contact-${name}-error` : null"
            :data-testid="`store-finder-contact-form-${name}-input`" 
          >
            <option v-if="!options || (options && options.length && options.length === 0)" disabled>No options available</option>
            <option v-for="option in options" :key="option">{{ option }}</option>
          </select>
```

The bike page does not send a model. Its links are the literal path `/find-a-store` (`pages/Product/Product.vue:289` and `:354`). The product record has a name, a SKU, numeric category ids, and a free-text custom field `BRAND__Text`. There is no C Line field on that record (`helpers/customFieldsMapper.ts:1-15`, `.wiki/domain/page-surfaces.md`). Stock lookups exist for the web shop (`useRandem.getStocksByProductId`). The store finder and the test-ride form do not call them, and they are web stock, not demo bikes at a shop.

```mermaid
flowchart TD
    PDP["Bike page today"]
    Finder["Find a Store"]
    Overlay["Book a Test Ride overlay: one line, plus Not Sure"]
    Flags["Shop flags: listed as selling a range, and Test Ride"]
    NewForm["New form model section"]
    Any["Any model: participating shops stay"]
    Lines["Chosen lines: every selected flag, plus Test Ride"]

    PDP -->|"/find-a-store, no model"| Finder --> Overlay
    Overlay --> Flags
    NewForm --> Any
    NewForm --> Lines
    Lines --> Flags
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: The shop page overlay asks for one bike line, built from the ranges that shop is listed as selling, and ends with Not Sure. Find a Store can filter its list by one of those ranges, or by the Test Ride flag on its own. Neither screen knows whether a demo bike is in the shop today.
- **Point 2 (What we are changing surgically)**: On the new form only, show Any model, or a multi-select in the Standard and Electric groups. When the customer has chosen lines, keep a participating shop only when every chosen line flag and the Test Ride flag lowercase to true. Pre-select a line when the bike page passes one of those nine names. Leave the shop-page overlay and the Find a Store bike dropdown as they are.
- **Point 3 (What Product settled)**: On 21 Oct 2026 David struck Interest only and the grey-out scenario. On 22 Oct he kept the shop filter and added the Test Ride flag. Asitha wrote the same morning that items will not be greyed out. On 27 Oct David named the first group Standard. Every line in the two groups stays clickable. The parent feature, re-saved the same morning, still leaves demo-bike availability out of this phase, so "stock" is the selling flag already on the shop.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses the nine labels and flags in `ATTRIBUTE_META_CONFIG`, and it copies the case-insensitive flag check in `hasAttribute` into a helper that runs on the request page's own shop list. The control mounts in the Model(s) section [BS-3801](https://brompton.atlassian.net/browse/BS-3801) leaves for it, under that section's heading, and opens with the help line "Select all that interest you." that BS-3801's contract C1 gives it. The list it narrows is the participating array [BS-3803](https://brompton.atlassian.net/browse/BS-3803) keeps, so this story does not call the dealer directory again. It produces the comma-separated line list that [BS-3804](https://brompton.atlassian.net/browse/BS-3804) and [BS-3805](https://brompton.atlassian.net/browse/BS-3805) already expect.
- **Alternative we rejected**: Editing `getFilteredStores` so Find a Store's one-line filter becomes a multi-line filter. That function is shared with `/find-a-store`, and [BS-3801](https://brompton.atlassian.net/browse/BS-3801) keeps that page's test-ride screen. A second rejected path is calling the web-stock lookup and presenting it as demo availability. That lookup is the online shop's stock, and the feature says demo-bike availability by store is out of this phase. A third rejected path is greying out lines after a shop is chosen, because David struck that scenario and Asitha said items will not be greyed out.
- **System invariants protected**: Shop lists stay on Randem. Line flags stay "listed as selling", and this page applies them only to its own participating list, together with `Test_Ride__c`. `getFilteredStores` and `helpers.spec.ts:359-382` stay green. The overlay on the shop page stays a single select ending in Not Sure. New analytics stay with [BS-3813](https://brompton.atlassian.net/browse/BS-3813) and do not copy the current overlay's hashed email and phone. All 11 storefronts use the same nine English product names already shown in Find a Store. The words Any model, Standard, and Electric are fixed English on this control. The section heading above the field can still differ by market, because [BS-3801](https://brompton.atlassian.net/browse/BS-3801) shows that heading from [BS-3812](https://brompton.atlassian.net/browse/BS-3812)'s copy group, which falls back to the UK English Models when a market leaves it blank. Bloomreach is the content system editors use to change copy without a code release.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "Interest only and the stock filter were both in the story. Which one do we build?"**
   - **Your Answer**: David struck Interest only at 09:59 UK on 21 Oct 2026 and left the shop-list scenario in place. At 16:24 UK on 22 Oct he added "and are flagged as Test Ride". We narrow the participating shops to ones listed for every chosen line, with the Test Ride flag true. Choosing Any model clears the lines and shows the participating shops again.

2. **Q: "Can we filter by shops that actually have that demo bike today?"**
   - **Your Answer**: The website can see a flag that the shop is listed as selling that range, and a flag that the shop offers test rides. The store finder does not call a demo-stock feed. The stock call on the bike page is web stock for the online shop. David re-saved the parent feature at 09:19 UK on 27 Oct 2026 and left "Demo bike availability by store" out of this phase.

3. **Q: "Should a chosen shop grey out the other models?"**
   - **Your Answer**: David struck that scenario at 09:59 UK on 21 Oct 2026. Asitha commented at 10:21: "items will not be greyed out". Every line in Standard and Electric stays clickable, including after the customer picks a shop.

4. **Q: "Should the existing Book a Test Ride overlay become this multi-select?"**
   - **Your Answer**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801), saved at 14:14 on 9 Oct, says a test-ride action on a shop page or on Find a Store continues with the existing screen. This control belongs on `/find-a-store/test-ride` only.

5. **Q: "The bike page has no C Line field. How does pre-select work?"**
   - **Your Answer**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) owns the button and its Technical Analysis says that story passes the line on the link. This story pre-selects a line when the link carries one of the nine names, and the customer can add more. An unknown or missing name shows Any model. Matching the product name or `BRAND__Text` to those nine names, with Electric C Line winning over C Line, is the mapping note on this story.

6. **Q: "If they pick C Line and Electric C Line, must a shop sell both?"**
   - **Your Answer**: Yes. "Those exact models" means the shop is listed for every selected line. A shop listed for only one of them stays off the list. The Test Ride flag must also lowercase to true. Any model does not run that line check.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`, re-checked at `5c262cf7`.
> - **Working Fallback / Colleague Recommendation**: Confirmed decision on a GREEN row. A provisional approach only while a row is RED.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | From anywhere other than a bike page, the model field shows "Any model". | The overlay ends with "Not Sure" and is built after a shop is open (`StoreFinderBTRF.vue:158-162`). The new page does not exist yet. | Feasible on the new form. | New model control inside the model section from [BS-3801](https://brompton.atlassian.net/browse/BS-3801). Do not edit the overlay. | Show Any model when no line was passed in. Choosing Any model clears specific lines and shows the participating shops again. Choosing a line clears Any model. | `GREEN` |
| **AC2** | A test-ride action on a bike page for a model line pre-selects that line. Story note: map the BigCommerce product to a model line. | The bike page links to `/find-a-store` with no model (`Product.vue:289`, `:354`). The product has a name and free-text `BRAND__Text`. It has no line enum. | Feasible once [BS-3811](https://brompton.atlassian.net/browse/BS-3811) passes one of the nine names. This story reads that name. | This form only. The bike-page link is BS-3811. | Pre-select a known line and allow more. An unknown name shows Any model. Match Electric C Line before C Line when BS-3811 builds the name. | `GREEN` |
| **AC3** | Multi-select in two groups: Standard (T, C, P, G, A Line) and Electric (Electric T, C, P, G Line). Selections show in the field. David Tidy renamed Pedal to Standard on 27 Oct 2026 09:25 UK. | `ATTRIBUTE_META_CONFIG` has those nine labels (`types/index.ts:39-49`). Find a Store's dropdown is one line, in a different order, defaulting to All Bike Types (`assets/index.ts:314-356`). The overlay `<select>` holds one value (`StoreFinderContactFormField.vue:29-39`). | Feasible as a new control. Electric A Line is in neither the story nor the flag list. | New control. Leave `storeFinderBikeTypes` and the overlay options unchanged. | Use the story's group order on the new form. The headings the customer sees are Standard and Electric. The field shows the chosen labels. | `GREEN` |
| **AC4** | After one or more models are chosen, the stores returned are only stores that stock those exact models and are flagged as Test Ride. David Tidy added the Test Ride clause on 22 Oct 2026 16:24 UK. The Given line, edited 27 Oct 2026 09:25 UK, reads "I Selectstandard or electric options". | `getFilteredStores` can keep shops with one line flag (`helpers/index.ts:89-91`) or, in a different branch, with `Test_Ride__c` (`helpers/index.ts:72-73`). The line flag means the shop is listed as selling that range. There is no demo-stock call from the finder. | A listed-as-selling filter plus the Test Ride flag is feasible on the request page's own list. Live demo stock is not feasible. Feature Descriptions, re-saved 27 Oct 2026 09:19 UK, still puts demo-bike availability by store out of this phase. | A new helper on the participating list from [BS-3803](https://brompton.atlassian.net/browse/BS-3803). Do not change the shared one-line filter or `helpers.spec.ts:359-382`. Do not start a second dealer search. | Keep a shop when every selected line flag and `Test_Ride__c` lowercase to `true`. Any model skips the line check. "Selectstandard" means the Standard or Electric groups. | `GREEN` |
| **AC5** | Struck by David Tidy on 21 Oct 2026 09:59 UK. The withdrawn scenario said unavailable models are greyed out and not clickable when a shop is chosen first. Asitha Navaratne, 21 Oct 2026 10:21 UK: "items will not be greyed out". | The overlay only offers lines whose value is exactly `true`, plus Not Sure. It hides the others. It does not grey them out. | Grey-out from the selling flags would have been feasible. The scenario is withdrawn. | Form control only. | Every line in Standard and Electric stays clickable, including after a shop is selected. | `GREEN` |
| **AC6** | Choosing "Any model" clears the other selections. | The overlay has no Any model option and holds one value. | Feasible. | Form control only. | Any model and specific lines are mutually exclusive. Clearing the last line returns to Any model. The shop list returns to the participating shops. | `GREEN` |
| **AC7** | Struck by David Tidy on 21 Oct 2026 09:59 UK. The withdrawn scenario said no shop or model is greyed out or filtered by availability, and that Renewed bikes are not offered. | The finder can filter by one selling flag. The overlay hides lines the open shop is not listed for. Renewed is absent from `ATTRIBUTE_META_CONFIG`. Feature Descriptions, re-saved 27 Oct 2026 09:19 UK, still says demo-bike availability by store is out of scope, and Renewed bikes are not available for test ride. | The "do not filter" line is withdrawn, so AC4 stands. The Renewed exclusion still stands from the parent feature, and there is no Renewed flag to show. | Same helper as AC4. The model control does not gain a disabled state. | Renewed stays off the list. The shop list follows AC4. No line is greyed out. | `GREEN` |
| **D1** | No criterion asks for it. From the prototype (indicative): v1.8 shows "Select all that interest you." under the model heading. [BS-3801](https://brompton.atlassian.net/browse/BS-3801)'s contract C1 gives the line to this picker (18 Nov 2026). | The request page does not exist yet, and no help text sits above any finder control today. | Feasible: one fixed sentence in the new control. | New control only. No Bloomreach field, so [BS-3812](https://brompton.atlassian.net/browse/BS-3812)'s copy contract does not move. | Decided by developer in grill, 18 Nov 2026: show the sentence above the field button in English on every market, like the line names. The developer is checking it with the team and the PO, because the criteria describe a dropdown and the line comes from v1.8's tick-box list (`grill-log.md` D1). | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Jira sync on 8 Dec 2026 (QA test evidence, comment by Udana Rathnayaka, 7 Dec 2026 09:29 UTC; epic re-saved 13:27 UTC)**: The ticket is now "70. Dev Completed" and the comment reports DEV testing with screenshots for the default, PDP pre-select, multi-select, store-finder narrowing, and reset scenarios. The criteria hash is unchanged, so rows AC1 to AC7 stay. Three points: (1) the comment calls the default and reset label "No Preference (as per the prototype)" where the criteria say "Any model"; the criteria stay the requirement and the difference is pending D6 in `grill-log.md` for the developer. (2) "For some bike models a parent model field needs to be added in BigCommerce" repeats the story note on the BigCommerce-to-line mapping (AC2) and adds no new rule; the spec's name and `BRAND__Text` mapping stays. (3) The epic Feature Descriptions hash is unchanged, so the epic save changed no text this story relies on. No PO question is answered or opened.

- **Jira sync on 2 Dec 2026 (acceptance criteria hash flagged, four comments, three image attachments)**: The live acceptance criteria still read as rows AC1 to AC7 (Standard group, Test Ride flag, two struck scenarios), and the changelog holds no acceptance-criteria edit after David Tidy's 27 Oct 2026 save, so the new hash is a fingerprint difference, not new text. On 1 Dec 2026 Asitha Navaratne asked David Tidy for "the images used in the model select component" (08:04 UTC, with a screenshot). David attached `Standard 1.jpg`, `Electric 1.jpg` and `No Pref 1.jpg` to the story (09:08 and 10:28 UTC), said they are full size and that Asitha must advise the size to optimise them to (09:09 UTC). Asitha replied at 11:35 UTC that he will open the dev PR on 2 Dec. The criteria say nothing about images, so no requirement row changes. The pictures are a design asset for the picker, recorded as pending D5 in `grill-log.md` (developer-owned; the criteria stay the requirement). The comments answer no PO question.

- **Jira sync on 26 Nov 2026 (acceptance criteria and story notes flagged, comment by Kamil Stepien)**: The sync flagged new hashes for the acceptance criteria, the story notes, and the epic Feature Descriptions. The changelog holds no edit to any of them after David Tidy's 27 Oct 2026 09:25 UTC save, and the live criteria read the same as rows AC1 to AC7 (Standard group, Test Ride flag, two struck scenarios). The hash change is a fingerprint difference, not new text, so no requirement moves. The only Jira edits since 11 Nov are the status move to "40. In Dev" and Developer set to Asitha Navaratne on 25 Nov 2026 (08:57 UTC). Kamil Stepien's comment of 25 Nov 2026 07:45 UTC says this story can be worked on once BS-3901 and BS-3801 are delivered. That is build order, matching the existing BS-3801 blocker row, and it answers no PO question.

- **BS-3801 changed C1 again (sibling sync, 26 Nov 2026)**: The row now also fixes the Send Request button look, the page gutters, the heading sizes, and the below-1024px column. None of that touches the model section except one sentence that already holds here: the section has no help line, and this story adds "Select all that interest you." with its picker. No acceptance criterion or plan node changes.

- **BS-3812 now lists this story as consumer of C4 (sibling sync, 22 Nov 2026)**: Bloomreach already holds `testRideFormConfig.intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem`, `box3Heading`, and `box3MultiSelectItem`. BS-3812 leaves the choice of whether the picker reads them to this story. The spec keeps the fixed English labels (no Bloomreach field), so the build is unchanged. The decision is the developer's, so it sits in `grill-log.md` as pending D4 with a recommendation, not as a PO question.

- **BS-3801 now names this story as consumer of C1 (sibling sync, 11 Nov 2026)**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) fixed the page shell order and moved its sentences into [BS-3812](https://brompton.atlassian.net/browse/BS-3812)'s single `testRideConfig` group. The model section opens with its heading from BS-3812's reader, so the field mounts below that heading. The page mounts no Bloomreach content area and keeps Send Request as its last element, so this story adds nothing after the button. No acceptance criterion changes.

- **BS-3801 changed C1 on 18 Nov 2026 (sibling sync)**: After its developer grill, [BS-3801](https://brompton.atlassian.net/browse/BS-3801) took the v1.8 help line "Select all that interest you." off the page shell and gave it to this story's picker, and its Send Request button now keeps its normal look while [BS-3804](https://brompton.atlassian.net/browse/BS-3804) owns the in-flight state. In the same grill [BS-3812](https://brompton.atlassian.net/browse/BS-3812)'s fallback for the model heading became "Which model(s) do you want to try?" (was "Models"); this control does not read that heading. No Jira text mentions the help line (search on 18 Nov 2026), and no acceptance criterion changes. The developer decided to build it as fixed English (row D1) and will check it with the team and the PO.

- **BS-3803 now names this story as consumer of C1 and C2 (sibling sync, 7 Nov 2026)**: [BS-3803](https://brompton.atlassian.net/browse/BS-3803) owns `participatingShops` (C1, never null, narrow a copy) and the list and map props (C2). When the narrowed array drops the selected shop, the page selects the first remaining shop or null. This adds the reselect step to the wiring here and changes no acceptance criterion.

- **Jira re-read on 11 Nov 2026 (Ready for Dev, Kamil Stepien 07:41 UTC)**: The ticket moved to "30. Ready for Dev" and the sync flagged the Acceptance Criteria and Story Notes hashes. The changelog holds no acceptance-criteria edit after David Tidy's 27 Oct 2026 09:25 UK save, which this brief already reflects (Standard group, Test Ride flag, struck scenarios), so the hash difference adds no requirement. The one text the brief had not recorded is Asitha Navaratne's Technical Analysis of 28 Oct 2026: reuse the `StoreFinderBTRF` form with a bike-type prop, make the model field a Standard and Electric multi-select, and let "All Models" clear the selection. It is a developer suggestion, not a requirement. The multi-select, the two groups, and the clearing rule match AC3 and AC6. Reusing `StoreFinderBTRF.vue` itself is a design choice the spec keeps separate (new `TestRideModelField`, overlay untouched) to protect the shop-page overlay that BS-3801 keeps. No acceptance criterion or contract changes.
- **The shop list narrows, and nothing is greyed out**: David Tidy, 21 Oct 2026 09:59 UK, struck Interest only and "Selecting store before model". On 22 Oct 2026 16:24 UK the shop-list scenario still said stores that stock those exact models, and he added "and are flagged as Test Ride". Asitha Navaratne, 21 Oct 2026 10:21 UK: "items will not be greyed out". Any model clears the lines and shows the participating shops from [BS-3803](https://brompton.atlassian.net/browse/BS-3803). One or more lines keep a shop only when every selected line flag and `Test_Ride__c` lowercase to `true`.
- **Any model is the default, and it clears specific lines**: Acceptance criteria, David Tidy, 9 Oct 2026 11:42, scenarios Default selection and Back to Any model. Never struck. The new form uses that label. The shop-page overlay keeps Not Sure because [BS-3801](https://brompton.atlassian.net/browse/BS-3801) at 14:14 keeps the existing screen.
- **The nine lines, with Standard ahead of Electric**: Acceptance criteria, Select multiple models. David Tidy renamed Pedal to Standard on 27 Oct 2026 09:25 UK. The lines match `ATTRIBUTE_META_CONFIG` at `0a068e28`. Electric A Line is absent from the story and from the flags. Find a Store's dropdown order stays A, C, P, T, G. The Given line "I Selectstandard or electric options" is the same scenario: the customer is choosing from those two groups.
- **Renewed bikes are not offered**: Interest only contained that sentence and is struck. Feature Descriptions, re-saved 27 Oct 2026 09:19 UK, still says "Renewed bikes are not available for test ride." The flag map has no Renewed entry.
- **Demo bikes on the floor stay out of this phase**: The same 09:19 save still says "Demo bike availability by store" is out of scope. The word "stock" in the child scenario is the selling flag on the shop record. The finder has no demo-bike feed, and the bike-page stock call is web stock. Asitha Navaratne asked on 13 Oct 2026 at 07:08 UK whether "availability" in the later-struck Interest only scenario meant inventory of the selected model, or whether the shop has that model. David struck that scenario on 21 Oct. Asitha's only later comment is "items will not be greyed out", and nothing newer has been posted.
- **The prototype link does not reopen the shop list**: The 09:19 save marked prototype 1.4 "DO NOT USE" and pointed at prototype 1.8. The child scenarios from 21 and 22 Oct are the customer behaviour.
- **Bike-page pre-select is a known line on the link**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) Technical Analysis says that story handles the redirect with a query parameter. This story pre-selects one of the nine labels and allows more. A missing or unknown label shows Any model. The product has no line enum, so the mapping is name and `BRAND__Text`, with the longer Electric name winning.
- **The email and the profile receive the labels later**: [BS-3804](https://brompton.atlassian.net/browse/BS-3804) and [BS-3805](https://brompton.atlassian.net/browse/BS-3805). This story keeps the selected labels, or Any model, for those stories to send.
- **Epic reply on 4 Nov 2026 (David Tidy, 08:48 UTC, reply to Johash Perera's question 1 on BS-3798)**: He believes that choosing a model already limits the shops returned, that choosing a shop already limits the models shown, and that this story only presents it differently and "should use the existing calls". Checked against `origin/dev` @ `724f0182`. Model to shops is true for one line at a time: Find a Store keeps a shop when that line's flag lowercases to `true` (`composables/useStoreFinder/helpers/index.ts:109-111`). Shop to models is true on the shop-page overlay, which hides lines whose flag is not exactly `true` (`StoreFinderBTRF.vue:158-162`); it hides, it does not grey out. Both read the same flags, such as `C_Line_Dealer__c`, which say the shop is listed as selling that range and say nothing about a demo bike on the floor. "Existing calls" holds: this story makes no new Randem or Salesforce call and filters the participating list [BS-3803](https://brompton.atlassian.net/browse/BS-3803) already holds. Two parts of the claim do not carry over. The existing filter takes one line, so choosing several needs the new helper. The store-first narrowing of models stays out because David struck that scenario on 21 Oct 2026 and no scenario has been re-added. The old "only tell the shop, or limit the shops" question is therefore answered in favour of limiting the shops, which is Bucket A. The same epic reply also drops Junction pinning, which belongs to BS-3803 and not this story.
- **Jira Story Points set to 4.5 (David Tidy, 4 Nov 2026 08:37 UTC)**: A sizing field edit, not a requirement. Our Dev Total stays 2.5.
- **AND versus OR is settled with the shop list**: "Those exact models" means the shop is listed for every selected line. A shop listed for only one of them stays off the list.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. Live demo stock is a ceiling inside AC4, not a question. The parent feature still excludes it, and the website cannot show it.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The contradiction between Interest only and the shop-list scenario ended when David struck Interest only on 21 Oct 2026. The grey-out scenario was struck in the same edit.
