---
question: Order, separators, line count and postcode position of a Japanese address in Japanese script and in romanised English (Japan Post, UPU S42, CLDR/libaddressinput)
answeredOn: 2026-11-17
confidence: medium
---

## Answer
Japanese script (libaddressinput JP `fmt`): 〒 + postcode, then prefecture, then the address line (city/ward, town, block numbers, and building/room), then organisation, then name: 4 to 5 lines, postcode FIRST. Romanised (Japan Post international guidance and libaddressinput `lfmt`): reverse order, building/room first, then house number/street/town, then city + prefecture, then postcode + country last. The Japan Post page shows five rows. The libaddressinput template has the name, organisation, "address, prefecture" and postcode, and a comma joins the address and prefecture. Building name is not its own field in libaddressinput (it sits inside the address line `%A`). Japan Post's English example does give it its own row (row 2) when applicable. UPU S42 was NOT confirmed.

## Evidence
- JP Japanese-script format string "〒%Z%n%S%n%A%n%O%n%N" (postcode with 〒, newline, prefecture, newline, address lines, org, name); require "ASZ" — https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/JP (fetched 2026-11-17)
- JP Latin format "%N%n%O%n%A, %S%n%Z": name, org, address then ", " prefecture, newline, postcode last. No country line in the template (country is added by the sender's country rules) — same URL.
- Japan Post international mail layout rows: 2 "Name of the building, like an apartment bldg. and room number (if applicable)"; 3 "House number, street, town/village"; 4 "City, Prefecture/State/Province"; 5 "Postal Code, Country" (row 1 is the name) — https://www.post.japanpost.jp/service/send/oversea/use/label/howto_en.html
- Japan Post: "Write name at the first row, and then address (inverse order of Japansese way) at the second and following raws." — https://www.post.japanpost.jp/question/oversea/45_en.html
- Japan Post postcode manual shows address order ward/town, then block (三丁目16番4号), then building name, then room (マンション205号), after the postcode; building and room come last in the Japanese order — http://www.post.japanpost.jp/service/search/zipcode/zipmanual/p06.html (barcode examples only, not a layout rule)

## Unknowns and follow-ups
- UPU S42 template for Japan: not fetched (budget). Unconfirmed.
- Japan Post's own Japanese-language page on envelope layout (〒 placement, line breaks, whether building name goes on its own line) was not found; the zipmanual p05/p06 pages are barcode-focused. Unconfirmed: whether Japanese-script building names are conventionally on a separate line (libaddressinput merges them into the address line).
- CLDR postalCodeData/addressFormat for JP not read directly; libaddressinput is the only data source confirmed.
- Whether commas separate romanised rows on the envelope: Japan Post example shows "City, Prefecture/State/Province" with a comma; other row separators are line breaks. Whether the displayed (not mailed) form is one line is a design choice, not covered by these sources.
- Follow-up: fetch UPU S42 Japan sheet and Japan Post's Japanese 宛名の書き方 page.
