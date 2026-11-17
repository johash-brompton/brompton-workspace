---
question: How do real retail sites display a physical shop address for Japan, in the Japanese and English site?
answeredOn: 2026-11-17
confidence: low
---

## Answer
Only 3 pages (2 companies' stores, Apple and Rapha) loaded with an address, fewer than the 6 requested. All three show the Japanese order: postcode first, then prefecture+city/ward+block, then building, with no country. No English-language page with an address could be confirmed, so the English question is unanswered.

## Evidence
- Apple Japan Ginza, https://www.apple.com/jp/retail/ginza/ (Japanese page): "104-0061" / "東京都中央区銀座3-5-12" / "サヱグサビル". 3 lines, line breaks, no 〒, no country, no separators. Order: postcode, prefecture+ward+block (one unspaced string), building.
- Apple Japan Shibuya, https://www.apple.com/jp/retail/shibuya/ (Japanese page): "150-0041" / "東京都渋谷区神南1-20-9" / "公園通りビル". Same 3-line pattern, under an "住所" label.
- Rapha Tokyo, https://content.rapha.cc/jp/en/clubhouses/tokyo (URL path says "en"; the page language was not confirmed, and the address came back in Japanese): "150-0001, 東京都渋谷区神宮前5-29-1". 1 line, comma after postcode, no 〒, no building, no country. This is the only comma separator seen.
- Not loaded or no address text: Apple English (apple.com/retail/ginza, apple.com/jp/en/retail/ginza: 404), MUJI (timeout), Patagonia Japan (holding page), Starbucks Japan (search page, no addresses), Uniqlo (locator is JS-only; other URL 404), tokyobike (404). Amazon Japan checkout not tried. All unconfirmed.
- Fetch results are from a summarising fetch tool, so line breaks and spacing are as reported by it, not raw HTML.

## Unknowns and follow-ups
- Recurring patterns on English pages: unknown. No English-language page was confirmed, so no claim about Western vs Japanese order can be made.
- Narrow follow-up: fetch raw HTML of 3 or more English store pages (Apple Japan English store page, Uniqlo or MUJI store detail in English, Starbucks Japan English store detail, Amazon.co.jp English address form) and record the address order. A browser is likely needed for the JS pages.
