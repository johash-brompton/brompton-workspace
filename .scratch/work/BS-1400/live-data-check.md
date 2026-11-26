# `BS-1400`: Live site address check (2026-11-17)

> Read-only check. Only public Find a Store pages were opened, and the shop records each page had already loaded were read in the browser. No search, form, booking or extra API call was made. The `addressRows` logic from `StoreFinderDetails.vue` was run on those records in the browser to see what the new layout would show. Nothing on the live site changed.

## Why this check was run

`/senior-review` raised B1 because the local site's Randem data (the dealer API that supplies Find a Store's shops) did not match the mock-up. The local site reads a different Randem dataset from production, so the shop IDs differ and the records differ too. The live site settles which data the change will really meet.

## UK (`https://www.brompton.com/find-a-store`, `en-GB`, 339 shops)

- **B1 resolved.** Live Brompton Junction Covent Garden (`8c8ca773-32f2-4116-93b5-1e7b2cee7340`) stores street `69 Long Acre, Covent Garden`, city `London`, state `Greater London`, postcode `WC2E 9JS`, country `United Kingdom`. That is the record `agent-tech-spec.md` assumed, so the code gives the mock-up's five rows: `69 Long Acre,` / `Covent Garden,` / `London,` / `WC2E 9JS,` / `United Kingdom`. The `69, Long Acre` value exists only in the local dataset.
- **B2 context.** No live UK shop has an empty or missing street, city, postcode or country.
- **Data issue (not caused by this change).** 20 shops hold the whole address in the street field, so rows repeat. Clapham Cycle (`40766398-…`) shows `255 Lavendar Hill,` / `London,` / `SW11 1JD,` / `London,` / `SW11 1JD,` / `United Kingdom`, and Cyclefit (`55a6b819-…`) shows seven rows. Today's live page repeats the same parts on one line.
- 37 streets contain line breaks (for example `UNIT FIVE CYCLES` then `6 Bucknall Street`). The browser collapses them to a space, as it does today.
- 5 streets end in a comma (for example `6 Lissenden Gardens (KwikFit),`). The comma split drops the empty part, so no doubled comma shows.

## Japan (`https://jp.brompton.com/find-a-store`, `ja-JP`, 97 shops)

- **Empty-field check passes on live data.** 40 shops have an empty `state` (prefecture). The second row shows the city alone (for example `町田市`), with no blank row and no stray `, `.
- **B1 Japan stray comma: one stock location only.** Only "1 - JP Ecom stock" (`c109f02c-…`) has a street ending in a comma (`Japan, `). Live Toy Factory Tokyo and Fun Ride Cyclo Yamaguchi have no trailing comma; those values exist only in the local dataset.
- **Japanese order works on complete records.** Blue Lug Kamiuma renders `154-0011` / `東京都, 世田谷区` / `上馬2丁目38-5` / `Japan`.
- **Data issue (not caused by this change, but widespread).** The same 40 shops (41%) hold the whole Western-order address in the street field and leave the prefecture empty. Live Toy Factory Tokyo (`3e13b076-…`) renders:

  ```
  194-0004
  町田市
  鶴間3-4-1　グランベリーパークヒルサイドヴィラ1階　F104, 町田市, 東京都 194-0004 Japan
  Japan
  ```

  The postcode, city and country each appear twice. Today's live page repeats them on one line too, but the postcode-first layout makes it more visible.

## Status

Noted for now; no decision taken. The recommendation is a data clean-up in Salesforce (fill the prefecture, keep only the street in the street field) rather than a code heuristic, and Product should hear about the Japan share (41%) before release. A PO question and a PR/QA note have not been written yet.

## State row check for the defect fix (2026-11-23)

> Read-only, same method as above: public Find a Store pages on the live site, shop records the page had already loaded, and the fixed `addressRows` order (street, city, postcode, state, country, from `grill-log.md` D3) run on them in the browser. The dev dataset was also swept read-only through `GET /distance/nearby` (55 shops).

The fix shows the state on its own row after the postcode. Where Salesforce stores the same name in `city` and `state`, that name now appears twice on the page.

| Live storefront | Shops | Empty state (no row) | State equals city (city shown twice) | Example after the fix |
| :--- | ---: | ---: | ---: | :--- |
| UK `www.brompton.com`, `en-GB` | 339 | 40 | **65** (72 shops hold state `London`) | `1 Farringdon St,` / `St Pauls,` / `London,` / `EC4M 7LD,` / `London,` / `United Kingdom` |
| Germany `de.brompton.com`, `de-DE` | 190 | 51 | **22** (Berlin, Hamburg) | `Große Präsidentenstraße 10,` / `Berlin,` / `10178,` / `Berlin,` / `Germany` |
| US `us.brompton.com`, `en-US` | 44 | 6 | **4** (New York) | `66 2nd Avenue,` / `NEW YORK,` / `10003,` / `New York,` / `United States` |

Other shapes on live UK: 4 shops hold state `UK` (shown above `United Kingdom`), 5 shops hold the state inside the street (`70 London Road,` … `London,`). Dev data shows the same pattern (UK 8 of 30, Germany 1, Belgium 1, Spain 3) plus test records such as `windy street`.

Japan is not affected by this: its second row already joins state and city.
