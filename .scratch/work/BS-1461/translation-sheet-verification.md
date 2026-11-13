# BS-1461 — Translation sheet cell-by-cell verification

> **SUPERSEDED (12 Nov 2026).** This round used Brompton's own locale sites as evidence, which is invalid for auditing Brompton's translations. Do not quote any "Brompton site" verdict below. Use `translation-sheet-verification-independent.md`.

> **Model Fit**: Tier Deep (six languages, 31 rows each) | **Mode**: Scout (read-only; Jira and Google Sheet read only, nothing in a product repo touched)
> **Sheet read**: "Test ride simple translations", Google Sheet `1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo`, gid 0, read 12 Nov 2026 through the built-in browser (gviz HTML export plus screenshots for colours).
> **Codebase compared**: `brompton-vsf` `origin/dev` @ `5c262cf7` (`git fetch --all --prune` run; local `HEAD` is 2 behind, so values were read with `git show origin/dev:lang/<xx>.js`).
> **Jira read**: BS-1461 status `35. Defect`, 11 comments. The defect is Udana Rathnayaka's comment `473444` (12 Nov 2026).

## 0. Read this first: how strong is this evidence?

You asked for high-trust sources only. Here is what the six reviewers actually reached.

| Source class | Reached? |
| :--- | :--- |
| Brompton's own locale sites (`de.`, `fr.`, `es.`, `it.`, `nl.`, `jp.brompton.com`) | Yes, all six. They are the strongest evidence in this report. |
| Duden (German) | Yes, for "so bald wie möglich" only. |
| Onze Taal / Taaladvies (Dutch) | Yes, for the hyphen and compounding rules. `woordenlijst.org` has no entry for either spelling of "productbeschikbaarheid". |
| RAE / Fundéu (Spanish) | **No.** `dle.rae.es` and `rae.es` returned 403. Every Spanish grammar verdict is the reviewer's own knowledge. |
| Treccani / Crusca (Italian) | **Not opened.** Italian grammar verdicts are own knowledge. |
| Larousse / FranceTerme (French) | **Not opened.** |
| Japanese dictionaries or Microsoft/Apple style guides | **Not opened.** |
| Bike-brand sites (Decathlon, Canyon, Gazelle, …) | **Not opened.** |

Consequences you should carry into the meeting:

1. A verdict marked **Brompton site** is solid: it says what that shop's own site writes.
2. A verdict marked **grammar** is a competent reading, not a citation. Do not present it as source-backed.
3. **Brompton's own sites show the store-type filter and the "Stores available near" line in English** on all six shops (that is the same defect QA found). So there is no Brompton precedent for rows 11–17 and 28 in most languages.
4. I did not re-verify the subagents' fetches. They saw WebFetch summaries, not raw HTML, so exact capitalisation is not guaranteed.
5. **None of this is a native-speaker review.** For the contested cells (section 3) a native speaker or Brompton's local market team should have the last word.

## 1. The defect itself is not a wording problem

Udana's failure is the store-type dropdown printing English on all six shops. That is a code gap, already diagnosed in `qa-store-type-diagnosis.md`: `StoreFinderForm.vue` prints `{{ storeType.name }}` with no `$t()`, and the six dictionaries have no keys for the eight names. Fixing it needs the template change and new dictionary keys (about 0.5 SP in that diagnosis), and the wording for those keys comes from sheet rows 11–17, which are the cells with the most errors below. **Do not copy rows 11–17 into the dictionaries until the cells in section 3 are fixed.**

## 2. Sheet versus merged code

For every key I compared (`Bike Type`, `Preferred Date and Time`, `Book a Test Ride`, `As soon as possible`, `Apply`, `Time`, `Morning`, `Afternoon`, `All Bike Types`, `Not Sure`, `Product availability:`, `Services available:`, `available near`), the six `lang/*.js` files on `origin/dev` hold exactly the sheet cell. So the code is faithful to the sheet. The errors below are **in the sheet and therefore already live**, except rows 11–17 which are not in the code yet.

Not in the sheet, in the code: "Brompton Bike Hire Dock", "Workshop and servicing", and the "Test rides" service label (Kamil, comment `471184`). No translation exists for them anywhere.

Yellow cells in the sheet have no legend: French rows 3, 7, 8; Spanish 3, 7; Italian 1, 3, 7, 8; Dutch 1, 3, 7; most of the Japanese column. Ask the sheet owner what the colour means (my guess, unverified: cells edited after the first draft).

## 3. Verdict summary (31 rows per language)

| | Correct | Acceptable | Wrong |
| :--- | :-: | :-: | :-: |
| German | 16 | 13 | 2 |
| French | 16 | 13 | 2 |
| Spanish | 17 | 8 | 6 |
| Italian | 18 | 7 | 6 |
| Dutch | 15 | 7 | 9 |
| Japanese | 8 (+1 unverified) | 12 | 10, of which 5 are blank cells (see note) |

"Correct" includes the nine product-line rows, where every Brompton site keeps the English line names (A Line … Electric G Line). "Acceptable" means understandable but not Brompton's own wording or not ideal.

### 3.1 Cells I would stop and fix before anyone relies on them

| Lang | Row | Sheet cell | Problem | Better wording | Evidence |
| :--- | :-: | :--- | :--- | :--- | :--- |
| nl | 11 All Stores | `Namiddag` | Means "late afternoon". Copy-paste error. | `Alle winkels` | Plain meaning; Taaladvies not needed |
| nl | 15 Electric Bike Retailers | `Electric Only` | Changes the meaning (dealers accredited for Brompton Electric) | `Dealers elektrische fietsen` | Brompton NL uses "Elektrische fietsen" and "Retailers" |
| nl | 17 Retailer | `Verkoper` | Means salesperson | `Retailer` (Brompton NL) or `Dealer` | Brompton NL |
| it | 15 Electric Bike Retailers | `Rivendiri Electric` | Typo, not an Italian word | `Rivenditori Brompton Electric` | Brompton IT |
| de | 7 Apply | `Anfragen` | Means "enquire". Live in the date picker today. | `Übernehmen` or `Bestätigen` | Microsoft German docs (weak) |
| de | 6 As soon as possible | `Sobald wie möglich` | Spelling error. "Sobald" is a conjunction. Live in the date picker today. | `So bald wie möglich` | Duden `sobald` and `sobald-so-bald` |
| it | 7 Apply | `Confermare` | Infinitive on a button | `Conferma` | Grammar only |
| it | 18 All bike types | `Tutti modelli di bici` | Missing article | `Tutti i tipi di bici` | Grammar only |
| es | 2, 5 Test Ride, Book | `prueba de manejo`, `Agenda…` | "Manejo" and "agendar" are Latin-American; Brompton ES says "prueba de conducción" | `Prueba de conducción`, `Reserva una prueba de conducción` | Brompton ES |
| es | 28 Stores available near | `Tiendas disponibles cerca` | A place name follows, so it needs "cerca de" | `Tiendas cerca de` | Grammar only (RAE blocked) |
| es | 18 All bike types | `Todos modelos de bicicletas` | Missing article | `Todos los tipos de bicicleta` | Grammar only |
| nl | 29 Product availability | `Product beschikbaarheid` | Dutch compounds into one word | `Productbeschikbaarheid` | Taaladvies general rule (no entry for either spelling) |
| nl | 5, 12 Book, Test Rides | `testrit`, `Testrit` | Brompton NL says `proefrit`; row 2 already uses `Proefrit`; row 12 is singular for a plural option | `Boek een proefrit`, `Proefritten` | Brompton NL |
| nl | 28 Stores available near | `Nabije beschikbare winkels` | Word order breaks "131 … near Amsterdam" | `Winkels in de buurt van` | Judgement |
| nl | 31 Not sure | `Onzeker` | Describes a mood, not a dropdown option | `Weet ik niet` | Judgement |
| fr | 12 Test Rides | `Essais vélo` | Not natural French; clashes with rows 2 and 5 | `Tours d'essai` | Brompton FR menu "Faire un tour d'essai" |
| fr | 13 Brompton Junction Store | `Brompton Junction Store` | Brompton FR writes "La boutique Brompton Junction" | `Boutique Brompton Junction` | Brompton FR |
| it | 14, 16, 17 | `Service Only`, `Rivenditori Gold`, `Rivenditori` | Brompton IT uses `Solo assistenza`, `Rivenditore Oro`, `Rivenditore` (singular for a single option) | as stated | Brompton IT |
| ja | 1 Bike Type | `モデル選択` | Means "select model", an action, not a label | `ラインナップ` (Brompton JP's own filter header) or `モデル` | Brompton JP |
| ja | 7 Apply | `申し込む` | "Sign up", reads like submitting an application | `確定` or `適用` | Judgement, no style guide opened |
| ja | 16 Gold Retailer | `Gold` | Indistinguishable from the Retailer option | `Gold Retailer` (as the JP site shows) or `ゴールド販売店` | Brompton JP |
| ja | 31 Not sure | `未定` | "Undecided/TBD" | `わからない` / `まだ決まっていない` | Judgement |

**Japanese blank cells** (rows 15, 19, 24–27): the reviewer flagged them WRONG, but Brompton Japan itself leaves A Line, the Electric lines and the store types in English, and the code falls back to the English key when a cell is blank. So blank is a safe outcome, not a defect. I counted them in the "Wrong" column above for transparency; treat them as "fine, keep blank".

### 3.2 Whole-sheet pattern: test ride terminology is inconsistent in four languages

Brompton's own sites use one noun per language. The sheet mixes two or three.

| Lang | Brompton site | Sheet mixes |
| :--- | :--- | :--- |
| nl | proefrit | Proefrit / testrit / Testrit |
| fr | tour d'essai, essayer | Essai / Réserver un essai / Essais vélo |
| it | giro di prova | Prova / test ride / Prova bici |
| es | prueba de conducción | prueba de manejo / Pruebas de conducción |
| de | Probefahrt | consistent |

### 3.3 Row-by-row verdicts for the cells not listed in 3.1

Verdicts by the language reviewers; "site" means that shop's own Brompton site, "grammar" means no citation.

| Row | de | fr | es | it | nl | ja |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 Bike Type | Acceptable (site writes `Bike Modell`) | Correct (site) | Correct (site) | Acceptable (site: `Tipo di bici`) | Acceptable (site: `Type fiets`) | **Wrong** |
| 2 Test Ride | Correct (site) | Acceptable | **Wrong** | Acceptable | Correct (site) | Correct (site) |
| 3 Preferred date and time | Acceptable (`Zeit` stiff, `&` informal) | Acceptable (`heure` is usual) | Acceptable | Correct (grammar) | Correct (Onze Taal hyphen rule) | Unverified |
| 4 Try Brompton | Correct (site: `Brompton testen`) | Acceptable (site: `Essayer un vélo Brompton`) | Acceptable | Correct (site) | Acceptable | Acceptable (leave English, no JP tagline exists) |
| 5 Book a test ride | Correct | Acceptable | **Wrong** | Acceptable | **Wrong** | Acceptable |
| 6 As soon as possible | **Wrong** | Correct | Correct | Correct | Correct | Acceptable |
| 7 Apply | **Wrong** | Acceptable (`Valider` also fine) | Acceptable | **Wrong** | Acceptable | **Wrong** |
| 8 Time | Acceptable (`Uhrzeit` usual) | Acceptable, weak (`Heure` usual) | Correct | Correct | Correct | Acceptable (`時間帯` more exact) |
| 9 Morning | Acceptable | Correct | Acceptable (`Mañana` can read "tomorrow") | Correct | Correct | Correct |
| 10 Afternoon | Acceptable | Correct | Correct | Correct | Correct | Correct |
| 11 All Stores | Acceptable (anglicism; site says `Geschäfte`) | Correct | Correct | Correct | **Wrong** | Acceptable |
| 12 Test Rides | Correct | **Wrong** | Correct (site) | Acceptable | **Wrong** | Acceptable (same as row 2) |
| 13 Junction Store | Correct | **Wrong** | Correct | Acceptable (plural) | Acceptable (plural) | Correct |
| 14 Service Only | Acceptable (English; `Nur Service`) | Acceptable (too long; site: `Entretien seulement`) | Acceptable | **Wrong** | **Wrong** | Acceptable |
| 15 Electric Bike Retailers | Acceptable (hyphenate `E-Bike-Händler`) | Correct | **Wrong** (singular) | **Wrong** | **Wrong** | blank, see note |
| 16 Gold Retailer | Acceptable (site: `Gold-Händler`) | Acceptable (site finder `Revendeur Or`, FAQ `Gold`) | Acceptable (site: `Establecimiento Oro`) | **Wrong** | Acceptable (site: `Gouden Retailer`) | **Wrong** |
| 17 Retailer | Correct | Correct | **Wrong** | **Wrong** | **Wrong** | Acceptable |
| 18 All bike types | Acceptable (`Alle Modelle` cleaner) | Acceptable (`Tous les types de vélo` matches row 1) | **Wrong** | **Wrong** | Acceptable (`fietstypen`) | Acceptable |
| 19–27 Line names | Correct | Correct | Correct | Correct | Correct | Correct where filled |
| 28 Stores available near | Acceptable (conflicts with `Stores`/`Geschäfte`) | Acceptable (needs `de`/`près de` before city) | **Wrong** | Acceptable (`di` before city) | **Wrong** | Acceptable |
| 29 Product availability | Correct | Acceptable | Acceptable | Correct | **Wrong** | Acceptable |
| 30 Services available | Acceptable | Acceptable | Correct | Correct | Acceptable (`Beschikbare diensten`) | Acceptable |
| 31 Not sure | Acceptable (`Nicht sicher` can read "unsafe") | Acceptable | Acceptable (gendered) | Acceptable (gendered) | **Wrong** | **Wrong** |

### 3.4 Two structural points the reviewers raised

1. **Phrase order for "Stores available near".** The page prints a bold count, then this phrase, then the city. Spanish, Dutch, French, Italian and German all need a connecting word before the city (`cerca de`, `in de buurt van`, `près de`, `di`, `von`). The sheet cells for those languages have no such word, and the spec's key table says "address with no linking word". Whatever the cells say, the sentence cannot be grammatical in Spanish, Dutch and Italian without a change.
2. **All caps in "Try Brompton"** (rows 4): French, German, Spanish and Dutch reviewers all say the capitals belong in CSS. Also the spec notes "Try Brompton" is not displayed anywhere on the page.

## 4. Conflict with Product's confirmation

Kamil's comment `471942` (4 Nov 2026) says David Tidy "believes all the translations in the spreadsheet are correct". This report disagrees on at least 22 cells (section 3.1). I did not read David's reasoning. The safest framing for the meeting is not "David was wrong". It is: "David confirmed the sheet as the wording source. A language check against the Brompton shops' own sites and basic grammar found these cells that would put visible errors on live shops. Do you want to correct them?" Two of them, German `Anfragen` and `Sobald wie möglich`, are already merged and live on the German shop today.

## 5. What would make BS-1461 solid

1. **Scope decision (David or Kamil)**: add the store-type options to BS-1461 and close BS-1544, or fail QA against the agreed scope. The diagnosis's recommendation stands.
2. **Cell decisions**: send section 3.1 to David (you post it; agents never write to Jira). Ask especially about Dutch `Namiddag`, Italian `Rivendiri`, Dutch `Electric Only`, German `Anfragen`, and the three labels missing from the sheet.
3. **Native-speaker check** on the cells marked "grammar" or "judgement" in section 3.1. This is the one gap that no web research here can close.
4. **Then** implement the template change plus keys, with `:value` staying English (search, flags, GTM, `ssrRef` all depend on it).
5. Restore a dictionary test (removed on 29 Oct at Sindujan's request) or add a small one for the store-type keys, so a wrong key fails Jest instead of QA.

## How to Defend This in Refinement

- **Why this approach**: We read the live sheet itself and checked it against each shop's own Brompton site first, then against language authorities where reachable. It exposes the cells Product confirmed that would show a visible error.
- **What we can and cannot claim**: Brompton-site evidence is firm. Grammar-only evidence is a reviewer's reading, and the RAE, Treccani, Larousse and Japanese references were not reached. Say so.
- **Why the defect is not "bad translations"**: QA's failure is the missing `$t()` on the store-type options. The sheet errors are a second, separate risk that surfaces the moment we copy rows 11–17 in.
