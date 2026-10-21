# BS-3802 — Request form: choose model(s) of interest (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (4 GREEN / 3 RED Requirements)
> **Jira**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-15`)

This is the same model-list decision as question 2 on the parent feature pack. One Product answer covers both.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story fills the model section of the new test-ride form at `/find-a-store/test-ride`. The page shell is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The customer tells the shop which Brompton lines they hope to ride, so the shop can prepare and ask useful questions. Vue Storefront (also called Alokai) is the website framework. It runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser.

David Tidy saved the original scenarios at **11:42 UK time on 9 Oct 2026**. At **17:39** the same day he added two scenarios and left the earlier ones in place. Nothing in this field is struck through. The live scenarios say:

- From anywhere other than a bike page, the field shows **Any model**.
- From a bike page for a model line, for example C Line, that line is already selected. [BS-3811](https://brompton.atlassian.net/browse/BS-3811) owns the bike-page button and says the customer can add more lines after they arrive.
- The dropdown has two groups. Pedal: T Line, C Line, P Line, G Line, A Line. Electric: Electric T Line, Electric C Line, Electric P Line, Electric G Line. The chosen lines show in the field.
- After one or more lines are chosen, the shops returned are only shops that stock those exact models.
- If the customer picks a shop first, models that shop does not have are greyed out and cannot be clicked.
- Choosing **Any model** clears the other selections.
- **Interest only**: after the customer selects any model, no shop and no model is greyed out or filtered by availability. Renewed bikes are not offered.

The user-story outcome was extended at **14:15** the same day: the shop can prepare for the visit and ask relevant questions. The story note still says a mapping from the BigCommerce product to a model line is needed for the bike-page pre-select. BigCommerce is the commerce system that stores the bike the customer was looking at.

The parent feature's actively edited field is **Feature Descriptions**, last saved at **16:34** the same day, before the 17:39 additions. Its scope calls this field **model interest**. Its out-of-scope list still says: "Demo bike availability by store. Renewed bikes are not available for test ride." The epic **Story Description** is the older snapshot and contains that same out-of-scope sentence. The 17:39 edit is newer than the feature field, and it did not strike Interest only. Both customer outcomes are still written down.

Asitha Navaratne's Technical Analysis, saved at **07:05 on 13 Oct 2026**, says shops will have to be filtered by exact model. Three minutes later he asked, with no reply yet, whether "availability" in Interest only means the inventory of that bike, or whether the shop has that bike model at all. That note leans toward filtering. It does not delete Interest only.

Neighbouring stories already fix the words around this control. [BS-3804](https://brompton.atlassian.net/browse/BS-3804) sends the chosen lines to the customer profile as one comma-separated list. [BS-3805](https://brompton.atlassian.net/browse/BS-3805) emails the shop those lines, or the words Any model. [BS-3807](https://brompton.atlassian.net/browse/BS-3807) tells the customer, when they picked specific lines, that availability may vary and they should call. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) says a test-ride action on a shop page or on Find a Store keeps today's screen.

### 1.2 How the Website Works Today (Codebase Reality)

The new address is not a page yet. Find a Store is registered only as `/find-a-store` and `/find-a-store/stores/:id`. Booking today starts after the customer opens a shop. The Book a Test Ride overlay builds a single bike dropdown from that shop's record, and it always ends with the words Not Sure.

Randem Retail is the dealer directory the website searches. Salesforce is where staff maintain shop flags. Those flags arrive already copied onto each Randem shop, inside an attributes list. A line flag such as `C_Line_Dealer__c` means the shop is listed as selling that range. It is not a count of demo bikes in the shop today. The website's Salesforce connection only reads knowledge articles, so this form cannot ask Salesforce whether a demo bike is on the floor.

The nine lines in the story match the flags the website already knows. There is no Electric A Line flag and no Renewed flag.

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

Find a Store has a separate single-select bike dropdown. Its first choice is All Bike Types, which keeps every shop. Choosing one line keeps shops whose matching flag lowercases to `true`. That filter accepts one line at a time. The unit test locks the single-line case (`tests/unit/composables/useStoreFinder/helpers.spec.ts:359-382`).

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
    Flags["Shop flags: listed as selling a range"]
    NewForm["New form model section"]
    Choice{"Product decision"}
    Interest["Every participating shop stays"]
    Narrow["Shops listed for every chosen line"]

    PDP -->|"/find-a-store, no model"| Finder --> Overlay
    Overlay --> Flags
    NewForm --> Choice
    Choice --> Interest
    Choice --> Narrow
    Narrow --> Flags
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: The shop page overlay asks for one bike line, built from the ranges that shop is listed as selling, and ends with Not Sure. Find a Store can filter its list by one of those ranges. Neither screen knows whether a demo bike is in the shop today.
- **Point 2 (What we are changing surgically)**: On the new form only, show Any model, or a multi-select in the two groups the story names. Pre-select a line when the bike page passes one of those nine names. Leave the shop-page overlay and the Find a Store bike dropdown as they are.
- **Point 3 (What is blocked or needs PO confirmation)**: Interest only says the list does not change. Two later scenarios say the list shrinks to shops that stock the chosen models, and that other models are greyed out. We can do the second reading only as "listed as selling this range." We cannot do live demo stock. Until Product answers, every participating shop stays on the list.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses the nine labels and flags in `ATTRIBUTE_META_CONFIG`, and it would reuse the case-insensitive flag check in `hasAttribute` if Product later chooses to narrow the list. The control mounts in the page section [BS-3801](https://brompton.atlassian.net/browse/BS-3801) leaves for it, and it produces the comma-separated line list that [BS-3804](https://brompton.atlassian.net/browse/BS-3804) and [BS-3805](https://brompton.atlassian.net/browse/BS-3805) already expect.
- **Alternative we rejected**: Editing `getFilteredStores` so Find a Store's one-line filter becomes a multi-line filter. That function is shared with `/find-a-store`, and [BS-3801](https://brompton.atlassian.net/browse/BS-3801) keeps that page's test-ride screen. A second rejected path is calling the web-stock lookup and presenting it as demo availability. That lookup is the online shop's stock, and the feature says demo-bike availability by store is out of this phase.
- **System invariants protected**: Shop lists stay on Randem. Line flags stay "listed as selling," unless Product explicitly asks us to treat them as a filter. `getFilteredStores` and `helpers.spec.ts:359-382` stay green. The overlay on the shop page stays a single select ending in Not Sure. New analytics stay with [BS-3813](https://brompton.atlassian.net/browse/BS-3813) and do not copy the current overlay's hashed email and phone. All 11 storefronts use the same nine English product names already shown in Find a Store. The words Any model fall back to UK English when a market's Bloomreach config has no label yet. Bloomreach is the content system editors use to change copy without a code release.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "Interest only and the stock filter are both in the story. Which one do we build?"**
   - **Your Answer**: That is the question in `po-questions.md`. Interest only has been there since 11:42. At 17:39 David added the filter and the grey-out lines and did not strike Interest only. Feature Descriptions at 16:34 still says demo-bike availability by store is out of scope, and the form is model interest. Asitha's 13 Oct note leans toward filtering and then asks what availability means. If we hear nothing before planning, the customer can pick lines, every participating shop stays, nothing is greyed out, and the email carries the lines. Renewed stays off the list either way.

2. **Q: "Can we filter by shops that actually have that demo bike today?"**
   - **Your Answer**: The website can see a flag that the shop is listed as selling that range. The store finder does not call a demo-stock feed. The stock call on the bike page is web stock for the online shop. The feature out-of-scope line names demo-bike availability by store. If Product wants a shorter list, the honest version is "shops listed as selling every line the customer picked."

3. **Q: "Should the existing Book a Test Ride overlay become this multi-select?"**
   - **Your Answer**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801), saved at 14:14 on 9 Oct, says a test-ride action on a shop page or on Find a Store continues with the existing screen. This control belongs on `/find-a-store/test-ride` only.

4. **Q: "The bike page has no C Line field. How does pre-select work?"**
   - **Your Answer**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) owns the button and its Technical Analysis says that story passes the line on the link. This story pre-selects a line when the link carries one of the nine names, and the customer can add more. An unknown or missing name shows Any model. Matching the product name or `BRAND__Text` to those nine names, with Electric C Line winning over C Line, is the mapping note on this story. It does not need a Product decision.

5. **Q: "If they pick C Line and Electric C Line, must a shop sell both?"**
   - **Your Answer**: That question only exists if Product chooses the shorter list. The words "those exact models" mean the shop is listed for every selected line. A shop listed for only one of them stays off the list. Under the recommended fallback, the combination rule never runs.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | From anywhere other than a bike page, the model field shows "Any model". | The overlay ends with "Not Sure" and is built after a shop is open (`StoreFinderBTRF.vue:158-162`). The new page does not exist yet. | Feasible on the new form. | New model control inside the model section from [BS-3801](https://brompton.atlassian.net/browse/BS-3801). Do not edit the overlay. | Show Any model when no line was passed in. Choosing Any model clears specific lines. Choosing a line clears Any model. | `GREEN` |
| **AC2** | A test-ride action on a bike page for a model line pre-selects that line. Story note: map the BigCommerce product to a model line. | The bike page links to `/find-a-store` with no model (`Product.vue:289`, `:354`). The product has a name and free-text `BRAND__Text`. It has no line enum. | Feasible once [BS-3811](https://brompton.atlassian.net/browse/BS-3811) passes one of the nine names. This story reads that name. | This form only. The bike-page link is BS-3811. | Pre-select a known line and allow more. An unknown name shows Any model. Match Electric C Line before C Line when BS-3811 builds the name. | `GREEN` |
| **AC3** | Multi-select in two groups: Pedal (T, C, P, G, A Line) and Electric (Electric T, C, P, G Line). Selections show in the field. | `ATTRIBUTE_META_CONFIG` has those nine labels (`types/index.ts:39-49`). Find a Store's dropdown is one line, in a different order, defaulting to All Bike Types (`assets/index.ts:314-356`). The overlay `<select>` holds one value (`StoreFinderContactFormField.vue:29-39`). | Feasible as a new control. Electric A Line is in neither the story nor the flag list. | New control. Leave `storeFinderBikeTypes` and the overlay options unchanged. | Use the story's group order on the new form. The field shows the chosen labels. | `GREEN` |
| **AC4** | Shops returned are only shops that stock those exact models. Selections still show in the field. Added 9 Oct 2026 17:39. | `getFilteredStores` can keep shops with one line flag (`helpers/index.ts:109-111`). The flag means the shop is listed as selling that range. There is no demo-stock call from the finder. | A listed-as-selling filter is feasible and still contradicts Interest only. Live demo stock is not feasible. | A new helper on the form's own list. Do not change the shared one-line filter or `helpers.spec.ts:359-382`. | Question 1. If Product is silent, do not filter the shop list. | `RED` |
| **AC5** | If a shop is chosen first, unavailable models are greyed out and not clickable. Added 9 Oct 2026 17:39. | The overlay only offers lines whose value is exactly `true`, plus Not Sure. It hides the others. It does not grey them out. | Grey-out from the selling flags is feasible and contradicts Interest only. Grey-out from demo stock is not feasible. | Form control only. | Question 1. If Product is silent, every line in the two groups stays clickable. | `RED` |
| **AC6** | Choosing "Any model" clears the other selections. | The overlay has no Any model option and holds one value. | Feasible. | Form control only. | Any model and specific lines are mutually exclusive. | `GREEN` |
| **AC7** | Interest only: no shop or model is greyed out or filtered by availability. Renewed bikes are not offered. Live since 11:42. | The finder can filter by one selling flag. The overlay hides lines the open shop is not listed for. Renewed is absent from `ATTRIBUTE_META_CONFIG`. Feature Descriptions at 16:34 says demo-bike availability by store is out of scope, and Renewed bikes are not available for test ride. | The Renewed exclusion is feasible. "Do not filter" and AC4/AC5 cannot ship together. | Same as AC4 and AC5. | Question 1. Renewed stays off the list in both readings. If Product is silent, nothing is filtered or greyed out. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Any model is the default, and it clears specific lines**: Acceptance criteria, David Tidy, 9 Oct 2026 11:42, scenarios Default selection and Back to Any model. Never struck. The new form uses that label. The shop-page overlay keeps Not Sure because [BS-3801](https://brompton.atlassian.net/browse/BS-3801) at 14:14 keeps the existing screen.
- **The nine lines and their group order**: Acceptance criteria, Select multiple models, 11:42. They match `ATTRIBUTE_META_CONFIG` at `0a068e28`. Electric A Line is absent from the story and from the flags. Find a Store's dropdown order stays A, C, P, T, G.
- **Renewed bikes are not offered**: Interest only, 11:42, and Feature Descriptions out of scope, still present at 16:34: "Renewed bikes are not available for test ride." The flag map has no Renewed entry.
- **Bike-page pre-select is a known line on the link**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) Technical Analysis says that story handles the redirect with a query parameter. This story pre-selects one of the nine labels and allows more. A missing or unknown label shows Any model. The product has no line enum, so the mapping is name and `BRAND__Text`, with the longer Electric name winning.
- **The email and the profile receive the labels later**: [BS-3804](https://brompton.atlassian.net/browse/BS-3804) and [BS-3805](https://brompton.atlassian.net/browse/BS-3805). This story keeps the selected labels, or Any model, for those stories to send.
- **AND versus OR is not a separate question**: It only matters if Product chooses the shorter list. "Those exact models" then means the shop is listed for every selected line.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- **Live demo stock inside the filter reading**: AC4 and AC5 say "stock" and "unavailable." The finder can read a selling flag. It cannot see a demo bike in the shop today. That ceiling is stated inside the filter option of question 1. It is not a second question, because live stock is not a choice we can offer.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- **Interest only versus filter and grey-out (AC4, AC5, AC7)**: Interest only has been in the story since 11:42. At 17:39 David added "stock those exact models" and "grey out unavailable models" without striking Interest only. Feature Descriptions at 16:34 still calls the field model interest and puts demo-bike availability by store out of scope. Asitha's Technical Analysis at 13 Oct 07:05 leans toward filtering. His 07:08 question is unanswered. Question 1.
