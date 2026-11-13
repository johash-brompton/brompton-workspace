# BS-1461 — Translation sheet verification, independent sources only (round 2)

> **Model Fit**: Tier Deep | **Mode**: Scout (Jira and the Google Sheet read only; no product file touched)
> **Supersedes**: `translation-sheet-verification.md`. That round used Brompton's own locale sites as evidence. They are partly untranslated and are the thing under test, so every "Brompton site" verdict in it is void.
> **Sheet**: "Test ride simple translations", Google Sheet `1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo`, read 12 Nov 2026. Merged code compared: `brompton-vsf` `origin/dev` @ `5c262cf7`.
> **Round-2 rule**: no brompton.com page, for any purpose. Evidence is dictionaries and language bodies, official UI style guides, and independent retailers and makers. The six reviewers did not see round 1's verdicts.

## 0. How strong is this evidence? Read before quoting any of it

The reviewers could not reach everything. Be precise about which verdicts you can defend as "cited".

| Reached and quoted | Not reached |
| :--- | :--- |
| **de**: Duden (`sobald`, `anfragen`, `Probefahrt`, `Nachmittag`, `Händler`, `Store`, Bindestrich rules D 26/28/29); Fahrrad-XXL and Canyon DE for line names | Microsoft German glossary; D 41/42 hyphen rules; Decathlon DE (403) |
| **fr**: Larousse (`essai`, `horaire`); OQLF (`revendeur`, `détaillant`); Académie française (accented capitals); Microsoft Win32 fr-FR guide; Decathlon FR, Moustache | Microsoft FR glossary; Le Robert, CNRTL, FranceTerme; Larousse `créneau`/`détaillant` (404 or truncated) |
| **es**: RAE DLE (`manejar`, `conducir`, `agendar`, `reservar`, `mañana`, `horario`) and DPD (`todo`, `cerca`, `tilde`). WebFetch got 403, but the built-in browser pane opened RAE fine | Fundéu; Microsoft ES glossary; DLE `hora`, `tarde`, `tienda`, `oro` |
| **it**: Treccani (`rivenditore`, `tutto`, `mattina`, `disponibilità`, `service`, `assistenza`); one Crusca answer (snippet only); Microsoft Windows Admin Center it-IT style guide (tooltips only) | Microsoft IT glossary; Decathlon IT (403); Crusca on `tutti i` |
| **nl**: Taaladvies Vlaanderen (`type/typen`, compounds written as one word); ANWB and Gazelle (the Belgian site) for `proefrit`; Encyclo for `namiddag` | `woordenlijst.org` (script-driven), Van Dale (429), Onze Taal, Microsoft NL glossary |
| **ja**: デジタル大辞泉 (`試乗`), 世界大百科事典 (`時刻` vs `時間`, `午前`/`午後`) via kotobank; Bridgestone Cycle and Yamaha for wording | Microsoft JA style guide (downloaded, text unreadable), NHK, bunka.go.jp, Apple |

**Microsoft's online terminology search was not reachable**, so the reviewers had no glossary support. I then downloaded Microsoft's own glossary file (`MicrosoftTermCollection.zip`, 176 MB, from `download.microsoft.com`, linked from learn.microsoft.com/globalization/reference/microsoft-terminology) and read the six TBX files for German, French, Spanish, Italian, Dutch and Japanese as plain text. Results are in section 2A. It covers six words only (Apply, Confirm, Time, Retailer, Service, Availability). Morning, Afternoon, Not sure, Date and time, As soon as possible, Book and Near have no glossary entry.

Two corrections to round 1, both now in the open:
- **Spanish `agendar`**: the current DLE entry carries no regional mark. Round 1's claim that it is Latin-American is withdrawn. It is a register choice; `reservar` is the plainer verb.
- **Spanish `manejar` (driving)**: this one is cited. DLE restricts the driving sense to named American countries, and Spain is absent, so `prueba de manejo` is wrong for es-ES.

## 1. The defect is not a wording problem

Udana's failure (comment `473444`): the Store Type dropdown prints English on all six shops because `StoreFinderForm.vue` prints `{{ storeType.name }}` with no `$t()` and the dictionaries have no keys for the eight names (`qa-store-type-diagnosis.md`). The wording for those keys is sheet rows 11–17, which hold the worst cells. Do not copy rows 11–17 into the dictionaries until section 2 is settled.

## 2. Verdicts by language

Legend, in order of how well you can defend them:
- **Cited wrong**: an opened independent page supports the finding.
- **Judgement wrong**: the reviewer is confident, but no page was opened. Needs a native speaker or the Microsoft glossary.
- **Cited ok**: an opened page supports the cell.
- **Plausible**: nothing found against it, nothing found for it. Not a pass.

Rows 19–27 (product line names) are untranslated everywhere. German: cited ok (Fahrrad-XXL keeps "Brompton C Line"). Other languages: plausible, since leaving product names alone is normal practice but no independent page was quoted.

### German

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 6 | `Sobald wie möglich` | **Cited wrong.** `sobald` is a conjunction; Duden writes the adverb as two words. Fix `So bald wie möglich`. Live today. | duden.de/rechtschreibung/sobald |
| 7 | `Anfragen` | **Cited wrong (meaning).** Duden: "sich mit einer Frage an jemanden … wenden". It does not mean confirm. Replace with `Bestätigen`, Microsoft's German term for "Confirm" (section 2A). `Übernehmen` was suggested in an earlier draft and is withdrawn: it means "apply" or "take over", not "confirm". Live today. | duden.de/rechtschreibung/anfragen; Microsoft Terminology Collection |
| 15, 16 | `E-Bike Händler`, `Gold Händler` | **Cited wrong (hyphenation).** Duden's compound rules put hyphens between the words: `E-Bike-Händler`, `Gold-Händler`. D 41/42 were not on the page fetched. | duden.de/sprachwissen/rechtschreibregeln/bindestrich |
| 18 | `Alle Bike Typen` | **Cited wrong.** Mixed English and German, breaks the same compound rule. `Alle Fahrradtypen` or `Alle Bike-Typen`. | same |
| 1 | `Bike Modell` | Judgement wrong. "Modell" is not "Typ"; nothing quoted. | none |
| 31 | `Nicht sicher` | Softened (Linguee, section 2C). Linguee's own example for "I'm not sure" is `Ich bin nicht sicher`, and `nicht sicher` is attested in clauses. The short label is understandable; the full phrase is clearer. Not an error. | Linguee |
| 2, 12 | `Probefahrt(en)` | Cited ok. | duden.de/rechtschreibung/Probefahrt |
| 10 | `Nachmittags` | Cited ok (lowercase adverb). | duden.de/rechtschreibung/Nachmittag |
| 17 | `Händler` | Cited ok as "dealer" (Duden). Caveat: under "Stores available near" it reads as the shop, so stores and dealers are not distinguished. | duden.de/rechtschreibung/Haendler |
| 9 | `Vormittags` | Plausible. Duden: lowercase adverb is right; narrower than "Morning" (roughly before noon). | duden.de/rechtschreibung/Vormittag |
| 11 | `Alle Stores` | Plausible. Duden lists `Store`, plural `Stores`; Rose Bikes uses it, Fahrrad-XXL says `Filiale`. | duden.de/rechtschreibung/Store_Lager |
| 8 | `Zeit` | Plausible. `Uhrzeit` is the clock-time word; `Zeit` also means duration. | duden.de/rechtschreibung/Uhrzeit |
| 28 | `Händler in der Nähe` | Needs a connector before the city (`in der Nähe von Berlin`), grammar-only. | none |
| 3, 4, 5, 13, 14, 29, 30 | | Plausible. | none |

### French

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 2 | `Essai` | Cited ok. | larousse.fr `essai`; decathlon.fr "Essai et conseil gratuits en magasin"; Moustache "Réserver un test" |
| 11 | `Tous les magasins` | Cited ok. | Moustache "Tous nos magasins" |
| 14 | `Atelier uniquement (entretien et réparation)` | Cited ok (but long for a dropdown). | decathlon.fr "Prestations atelier" |
| 15, 17 | `Revendeurs de vélos électriques`, `Revendeur` | Cited ok. OQLF equates `revendeur` with "dealer"; `détaillant` is the strict "retailer" but absent from French bike dealer pages seen. | OQLF fiche `revendeur`, fiche `detaillant` |
| 3, 8 | `Date et horaire souhaités`, `Horaire` | **Cited wrong-leaning.** CNRTL (TLFi) defines `horaire` as the schedule of hours of a service or timetable, not a clock time; Microsoft's French glossary uses `heure` for "Time"; Decathlon's booking says "créneau". Use `Heure`. | cnrtl.fr/definition/horaire; Microsoft Terminology Collection |
| 7 | `Confirmer` | Plausible. Microsoft's Win32 fr-FR guide restricts `Appliquer` to property sheets and prefers a specific verb, so `Confirmer` or `Valider` is better than a literal `Appliquer`. | learn.microsoft.com/fr-fr/windows/win32/uxguide/text-ui |
| 28 | `Magasins à proximité` | Judgement wrong as a prefix to a city: it needs `de`. | none (Larousse snippet had no `de` usage) |
| 18 | `Tous les modèles` | Plausible. Inconsistent with row 1 `Type de vélo`. | none |
| 12 | `Essais vélo` | Plausible. Unattested noun-noun form. | none |
| 1, 4–6, 9, 10, 13, 16, 29–31 | | Plausible. | none |

French has no cited-wrong cell. Round 1's French "errors" (row 12, row 13) were Brompton-site mismatches and have no independent support.

### Spanish (es-ES)

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 2, 5 | `Prueba de manejo`, `Agenda una prueba de manejo` | **Cited wrong for Spain.** DLE restricts the driving sense of `manejar` to named American countries; Spain is not listed. `conducir` is the general verb. `Prueba de conducción`. Live today. | dle.rae.es/manejar; dle.rae.es/conducir |
| 18 | `Todos modelos de bicicletas` | **Cited wrong.** `todo` takes a determiner (`todos los`). Live today. | rae.es/dpd/todo |
| 28 | `Tiendas disponibles cerca` | **Cited wrong.** `cerca` takes `de` before a place: `cerca de` + city. Live today. | rae.es/dpd/cerca |
| 14 | `Solo servicio técnico` | Cited ok on the accent (no tilde on `solo`). Wording plausible. | rae.es/dpd/tilde |
| 5 | `Agenda` | Not an error. DLE `agendar` has no regional mark. `Reserva` (DLE `reservar`) is plainer and is what Orbea Spain uses. | dle.rae.es/agendar; dle.rae.es/reservar |
| 9 | `Mañana` | Cited risk. DLE lists the adverb sense "the day after today", so alone it can read as "tomorrow". `Por la mañana` in composed labels. | dle.rae.es/mañana |
| 3 | `Fecha y horario preferidos` | Plausible. DLE `horario` senses are both about schedules; `hora` fits one slot. | dle.rae.es/horario |
| 15, 17 | `Tienda de bicicletas eléctricas`, `Tiendas` | Judgement wrong. Singular/plural mismatch with the other filter options, and `Tiendas` duplicates row 11's meaning. | none |
| 7 | `Confirmar` | Unverified. Microsoft glossary not reached. | none |
| 1, 4, 6, 8, 10–13, 16, 29–31 | | Plausible. | none |

### Italian

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 15 | `Rivendiri Electric` | **Cited wrong.** Treccani gives `rivenditore`; no `rivendiri` entry found (a search page showed no result text, so not hard proof). Almost certainly a typo. | treccani.it/vocabolario/rivenditore |
| 18 | `Tutti modelli di bici` | **Cited wrong.** The article is required: `Tutti i`. Also `tipi`, not `modelli`, to match row 1. | treccani.it/vocabolario/tutto |
| 28 | `Negozi disponibili nelle vicinanze` | **Cited wrong as a prefix to a city.** Treccani Sinonimi e Contrari lists `nelle vicinanze di` + place; Crusca (snippet only) says `vicino a Roma` needs the `a`. | treccani.it (prossimità synonyms); accademiadellacrusca.it consulenza `vicino-roma` |
| 9 | `Mattina` | Cited ok (`mattino` is an alternating synonym). | treccani.it/vocabolario/mattina |
| 11 | `Tutti i negozi` | Cited ok. | treccani.it/vocabolario/tutto |
| 29 | `Disponibilità del prodotto` | Cited ok on word sense. | treccani.it/vocabolario/disponibilita |
| 8 | `Orario` | Cited ok (revised). Treccani defines `orario` as a timetable, but Microsoft's Italian glossary uses `orario` for "Time" (section 2A), so keep it. | Microsoft Terminology Collection; treccani.it `orario2` (snippet) |
| 14 | `Service Only` | Plausible. Treccani registers `service` as a loanword; `assistenza` is the native word. | treccani.it/vocabolario/service |
| 7 | `Confermare` | Open (downgraded). `confermare` is Microsoft's term for "Confirm", but the glossary lists verbs in dictionary form and says nothing on button conjugation. The only support for the imperative `Conferma` is Microsoft's tooltip guidance. Needs a native check. | Microsoft Terminology Collection; learn.microsoft.com/it-it/windows-server/.../ui-text-style-guide |
| 13, 16, 17 | `Junction Stores`, `Rivenditori Gold`, `Rivenditori` | Judgement wrong. Plural for a single option. | none |
| 2, 5, 12 | `Prova`, `test ride`, `Prova bici` | Plausible but mixed. Treccani has `prova su strada`. | treccani.it `test`, `prova` |
| 1, 3, 4, 6, 10, 30, 31 | | Plausible. | none |

### Dutch

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 11 | `Namiddag` (under All Stores) | **Cited wrong.** Means late afternoon (12:00–18:00 per the Encyclo definition). It is a misaligned cell, not a translation choice. `Alle winkels`. | woorden.org/woord/namiddag (Encyclo) |
| 29 | `Product beschikbaarheid` | **Cited wrong.** The Flemish Taaladvies rule writes compounds as one word. `Productbeschikbaarheid`. The source is Flemish, and no entry for either spelling exists in the Woordenlijst. | vlaanderen.be Taaladvies, "engelse woorden aaneenschrijven" |
| 2 | `Proefrit` | Cited ok. | anwb.nl proefrit page; gazellebikes.com/nl-be/proefrit-bij-winkel (Belgian site) |
| 12 | `Testrit` | Judgement wrong on number only. The Woordenlijst lists `testrit` (plural `testritten`) as a valid word, so the word is fine; the singular on a plural filter option is the issue (section 2B). | woordenlijst.org `testrit` |
| 15 | `Electric Only` | Judgement wrong. Means "only electric", not "retailers of electric bikes". `E-bikedealers`. | none |
| 17 | `Verkoper` | Judgement wrong. Means a salesperson, not a shop or dealer. `Dealer`. | none |
| 28 | `Nabije beschikbare winkels` | Judgement wrong. No slot for the city. `Winkels in de buurt van`. | none |
| 31 | `Onzeker` | Judgement wrong. A mood, not a dropdown option. `Weet ik niet`. | none |
| 5, 12 | `testrit` vs `proefrit` | Resolved as a consistency issue only. Both are valid Woordenlijst words (`testrit`, `proefrit`, each with plural `-ritten`). Neither is an error; the sheet should pick one (row 2 already uses `Proefrit`). | woordenlijst.org `testrit`, `proefrit` |
| 1, 18 | `Fietstype`, `Alle fietstypes` | Plausible. Taaladvies Vlaanderen allows both `types` and `typen`. | vlaanderen.be taaladvies `type-types-typen` |
| 3 | `Voorkeursdatum en -tijd` | Plausible. The hyphen is grammatical, but the examples found drop the second element, not the first, so round 1's Onze Taal citation did not hold up. | vlaanderen.be taaladvies `weglatingsstreepje` |
| 7, 13, 14, 16, 30 | `Bevestig`, `Junction Stores`, `Service Only`, `Gold Dealer`, `Diensten beschikbaar` | Plausible, with plain improvements (`Bevestigen`, singular, `Alleen service`, `Beschikbare diensten`). | none |
| 4, 6, 8, 9, 10 | | Plausible. | none |

### Japanese

| Row | Cell | Finding | Evidence |
| :-: | :--- | :--- | :--- |
| 8 | `時間` | **Not an error (revised after the Microsoft glossary).** The encyclopedia separates `時刻` (a point on the clock) from `時間` (the length between), so `時刻` or `時間帯` is more precise. But Microsoft's Japanese glossary uses `時間` for "Time" (section 2A), so the sheet matches the platform standard. Optional refinement only. | kotobank.jp 時刻 (世界大百科事典); Microsoft Terminology Collection |
| 2 | `試乗` | Cited ok. | kotobank.jp 試乗 (デジタル大辞泉); bscycle.co.jp |
| 9, 10 | `午前`, `午後` | Cited ok (kotobank 時刻 entry, from a search snippet). | kotobank.jp 時刻 |
| 1 | `モデル選択` | Judgement wrong. An action phrase, not a field label. `モデル` or `車種`. | none |
| 7 | `申し込む` | Judgement wrong. "Sign up", not "confirm". `決定` or `確定`. The Microsoft JA guide downloaded but was unreadable. | none |
| 16 | `Gold` | Judgement wrong. Loses the retailer meaning next to row 17. | none |
| 31 | `未定` | Softened. デジタル大辞泉 defines `未定` as "まだ決まっていないこと" ("not yet decided", example: `日時は未定です`). For a model dropdown whose meaning is "I haven't decided", that fits reasonably; `わからない` would be plainer. Not an error. | kotobank.jp 未定 (デジタル大辞泉) |
| 17 | `正規販売店` | Plausible. `正規` ("authorised") is a stronger claim than Bridgestone's `販売店`/`取扱店`; confirm Brompton's own status. | custhelp.bscycle.co.jp |
| 12 | `試乗` | Plausible but identical to row 2; `試乗可能店舗` is clearer for a filter. | none |
| 6, 29 | `最短でのご案内を希望`, `取扱モデル` | Plausible. Row 6 reads as a sentence; row 29 means "models carried", not stock. | none |
| 15, 19, 24–27 | blank | **Open.** Blank means the English text shows on the Japanese shop. Round 1 called that fine because Brompton Japan does it; that reason is void, and no independent authority endorses it. Decide to fill them. | none |
| 3–5, 11, 13, 14, 18, 28, 30 | | Plausible. | none |

## 2A. Microsoft Terminology Collection, read directly

Source: `MicrosoftTermCollection.zip` (176,156,561 bytes, last modified 6 Feb 2025), official Microsoft download. Only the six language files were unpacked, into a separate folder, and parsed as text with a Python script run in isolated mode. Nothing in the archive was executed. Matching was on the exact English headword, so a phrase like "Date and time" finds nothing.

| English headword | de | fr | es | it | nl | ja |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Apply | anwenden | appliquer | aplicar | applicare | toepassen | 適用する |
| Confirm | bestätigen | confirmer | confirmar | confermare | bevestigen | 確認する |
| Time | Zeit | heure | hora | orario | tijd | 時間 |
| Retailer | Händler | détaillant | minorista | rivenditore | leverancier | 販売店 |
| Service | Dienst / Dienstleistung / Service | service | servicio | servizio | service | サービス |
| Availability | Verfügbarkeit | disponibilité | disponibilidad | disponibilità | beschikbaarheid | 可用性 (IT sense) |

What this settles, and what it does not:

1. **Row 7 "Apply".** No sheet cell uses the glossary's "Apply" word, but in a slot picker the button confirms. Against "Confirm": French `Confirmer`, Spanish `Confirmar`, Italian `Confermare` and Dutch `Bevestig` are the glossary's term. German `Anfragen` and Japanese `申し込む` match neither Apply nor Confirm, which strengthens both findings. The glossary lists verbs in dictionary form, so it says nothing on infinitive versus imperative on a button. **The Italian `Confermare` finding is therefore downgraded from "judgement wrong" to "open".**
2. **Row 8 "Time".** The sheet matches the glossary in German (`Zeit`), Spanish (`Hora`), Italian (`Orario`), Dutch (`Tijd`) and Japanese (`時間`). Only French differs: the glossary says `heure`, the sheet says `Horaire`, and Larousse defines `horaire` as a timetable, so French rows 3 and 8 should move to `Heure`. This **overrides two reviewer suggestions**: Italian `Ora` (Treccani-based) and Japanese `時刻` or `時間帯` (kotobank-based). The German preference for `Uhrzeit` is dictionary-only and `Zeit` is glossary-supported.
3. **Row 17 "Retailer".** Supported: German `Händler`, Italian `rivenditore` (singular), Japanese `販売店` (the sheet's `正規販売店` adds "authorised", which the glossary does not). French `détaillant` differs from the sheet's `Revendeur`, but OQLF equates `revendeur` with "dealer", so both are defensible. Spanish `minorista` is the glossary word; the sheet's `Tiendas` is not in it. Dutch gives `leverancier` (supplier), so **the glossary supports neither `Verkoper` nor `Dealer`**; the Dutch `Verkoper` finding rests on its dictionary meaning (salesperson), not on this file.
4. **Row 14, 30 "Service".** Consistent with the sheet everywhere. Dutch keeps `service`, so the untranslated Dutch `Service Only` is in line with Microsoft's Dutch.
5. **Row 29 "Availability".** Supports German `Produktverfügbarkeit` and the Dutch root `beschikbaarheid`. The Dutch compound spelling finding (one word) stands on its Taaladvies source. Japanese `可用性` is the IT-uptime sense, so it neither supports nor contradicts `取扱モデル`.
6. **No glossary entry** for Morning, Afternoon, Not sure, Date and time, As soon as possible, Book, Near, Nearby, Preferred or "test ride". Rows 3, 5, 6, 9, 10, 28 and 31 gain nothing from this file. For `test drive`, Microsoft keeps the English loanword in French, Italian and Dutch.

## 2B. Browser-pane retry of blocked dictionaries (what was reached)

| Source | Result |
| :--- | :--- |
| `woordenlijst.org` (Taalunie) | **Reached** through the search page `zoeken/?q=<word>` (WebFetch and URL fragments did not work). `testrit` and `proefrit` are both valid nouns (plurals `testritten`, `proefritten`). `namiddag`, `verkoper` and `dealer` are valid nouns. `productbeschikbaarheid`, `fietstype` and their open spellings are **not listed**: the Woordenlijst holds no entry for most compounds, so it neither confirms nor contradicts the one-word rule. It gives no meanings, so `Namiddag` = late afternoon still rests on Encyclo. |
| Van Dale | **Dead end.** The free online dictionary was shut down on 10 Dec 2025 (page notice); only a paid subscription remains. |
| CNRTL (TLFi) | **Reached.** `horaire` = timetable or schedule of hours, which supports French `Heure` over `Horaire` (see French table). |
| kotobank 未定 | **Reached.** Softens the Japanese `未定` finding (see Japanese table). |
| kotobank 申し込む | **Not reached.** The word URL returned 404 and the search page needs a button press. The `申し込む` finding stays judgement, supported only by the glossary showing it is not Microsoft's Apply or Confirm word. |
| Treccani `orario` | **Reached** (timetable sense), consistent with the revised Italian row 8. |
| Le Robert, Académie dictionary entries, Larousse `créneau`, DLE `hora`/`tarde`, Crusca on `tutti i`, Treccani `prova`/`ora` | Not retried. |

Net effect: the cited-wrong count stays at **14**. Two verdicts were softened (Dutch `testrit` as a word, Japanese `未定`) and one was strengthened (French `horaire`).

## 2C. Linguee lookups (you asked for it; lower-tier evidence)

Linguee is a bilingual dictionary plus a concordance of real translated pages (EU documents, company and maker sites). It shows what is attested and in which sense. It is not a language authority and its corpus section is marked "not reviewed", so each result below is a corroboration, not a ruling. Pages read: `linguee.com/english-<language>/search?query=…` through the browser pane.

| Row, language | Linguee result | Effect on the finding |
| :--- | :--- | :--- |
| 2, 5 es `prueba de manejo` | Linguee's own entry marks `manejar` (to ride/drive) **[Lat. Am.]**; `conducir` and `montar` are unmarked. Corpus: `pruebas de conducción` (Nissan), `recorrido de prueba`, `viaje de prueba` | **Corroborates the RAE finding** independently |
| 15, 17 es `Tienda…`, `Tiendas` | Retailer → `minorista`, `detallista`; "authorized retailer" → `detallista autorizado`, `vendedor autorizado`; "local retailer" → `distribuidor local`. `Tiendas` is not offered | Weakly supports "judgement wrong"; `Minorista` or `Distribuidor` are attested |
| 17 nl `Verkoper` | Retailer → `winkelier`, `detailhandelaar`, `kleinhandelaar`. `verkoper` appears only inside the example `online verkoper` | Weakly supports "wrong as a bare label"; alternatives are attested, `Dealer` is not offered |
| 31 nl `Onzeker` | Corpus renders "not sure" as `niet zeker` or `weet niet`; `onzeker` does not appear | Weakly supports changing it; `Niet zeker` is the attested form |
| 31 de `Nicht sicher` | Linguee's editorial example: "I'm not sure" → `Ich bin nicht sicher`; the corpus uses `nicht sicher sind` in clauses | **Downgraded** from judgement-wrong to plausible. The short label is understandable; `Ich bin nicht sicher` is the fuller attested form |
| 7 ja `申し込む` | Apply → `反映`, `当てはめる`; the corpus renders "apply for" as `申込み` | Confirms `申し込む` means "apply for", the wrong sense for a button that confirms a slot. Still judgement as to the right replacement |
| 31 ja `未定` | "Not sure" → `不明`, `確信が持てません`, `言い切れない`; `未定` is not offered | Neutral. Consistent with the softened finding |
| 7 de `Anfragen` | Apply → `anwenden`, `beantragen` (apply for), `übernehmen`; `anfragen` is not offered | Consistent with the Duden finding |
| 15–17 it `Rivenditori` | Retailer → `rivenditore` (primary); corpus also leaves `Retailer` in English | Supports the root word; plural remains judgement |
| 2, 5 it `test ride` | Ducati Italy writes `test ride` in Italian; the European Parliament page says `giro di prova` | The anglicism is attested, so `Prenota un test ride` is acceptable, as the earlier review said |
| 2, 5, 12 nl `testrit` / `proefrit` | Both listed; Trek (a bike maker) uses `testrit`, Triumph Belgium and eltis.org use `proefrit` | Confirms both are in real use; consistency is the only issue |

Net effect: the cited-wrong count stays at **14**. One finding was softened (German `Nicht sicher`), and several judgement rows now have weak independent corroboration.

## 3. What survives from round 1, and what does not

| Round 1 finding | Round 2 |
| :--- | :--- |
| de `Anfragen`, `Sobald wie möglich` | **Confirmed** by Duden, independently of Brompton |
| nl `Namiddag`, `Verkoper`, `Electric Only` | Confirmed (`Namiddag` cited, the others judgement) |
| it `Rivendiri` | Confirmed (Treccani) |
| es `manejo`, `cerca`, `Todos modelos` | Confirmed (RAE DLE and DPD) |
| es `agendar` is Latin-American | **Withdrawn** |
| fr `Essais vélo` and `Junction Store` wrong | **Withdrawn**, they were Brompton-site mismatches |
| fr `Revendeur Gold` vs `Revendeur Or` | **Withdrawn**, same reason |
| nl `testrit` wrong because Brompton says `proefrit` | **Downgraded** to "unresolved", needs Van Dale |
| ja blank cells fine | **Reopened**, see Japanese table |
| Test-ride term inconsistent in nl, fr, it | Weakened: the inconsistency exists in the sheet, but which single word is right is not settled independently |

## 4. Product's confirmation versus this report

Kamil's comment `471942` says David Tidy believes every sheet translation is correct. **Fourteen cells** are now **cited wrong** by independent sources: de rows 6, 7, 15, 16, 18; es rows 2, 5, 18, 28; it rows 15, 18, 28; nl rows 11, 29. (An earlier draft of this section said "eight", and I briefly counted Japanese `時間`; both were wrong. The Microsoft glossary removed the Japanese one.) **Nine of the fourteen are already in the merged dictionaries** and live on shops today: de 6, 7, 18; es 5, 18, 28; it 18, 28; nl 29. The other five (de 15, 16; es 2; it 15; nl 11) are in the sheet but not yet in code, because the store-type keys and the bare `Test Ride` key do not exist there yet. Suggested framing for David: "the sheet is the wording source; a check against dictionaries found these cells that would show visible errors. Do you want them corrected?"

## 5. What would still make this solid

1. ~~Microsoft glossaries~~ **Done** (section 2A). They settled `Time` and gave a Confirm/Apply baseline, but they cover only six headwords.
2. ~~Browser-pane retry~~ **Done in part** (section 2B). Original wording of this item, kept for the remaining gaps: **Browser-pane retry** of the blocked authorities, which worked for the RAE: `woordenlijst.org` and Van Dale (Dutch `testrit`/`proefrit`, `type`), Le Robert and CNRTL (French `horaire`/`créneau`), Treccani `orario` and `prova` pages opened in full, kotobank 決定/確定/申し込む and 取扱店.
3. **Native-speaker pass** on every "judgement wrong" row. No web research closes that.
4. Posting the cell questions and the scope question to David and Kamil. Nothing has been posted to Jira.

## How to Defend This in Refinement

- **Why this approach**: The company's own sites cannot audit the company's own translations, so round 2 used dictionaries, official language bodies and independent retailers only.
- **What we can and cannot claim**: Eight cells are cited wrong. Another two dozen are judgement. The Microsoft glossaries were not reachable, so `Apply` and `Time` have no glossary support in any language.
- **Why the defect is not "bad translations"**: QA's failure is the missing `$t()` on the store-type options. The sheet errors are a second, separate risk that appears the moment rows 11–17 are copied in.
