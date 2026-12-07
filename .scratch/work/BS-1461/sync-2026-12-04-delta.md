---
ticket: BS-1461
purpose: /sync-ticket delta of 4 December 2026 (working note for the grill; folded into brief.md and po-questions.md once decided)
verifiedCommit: brompton-vsf@b006e7fe
verifiedOn: 2026-12-04
---

# BS-1461 — Jira delta since 12 November 2026

## 1. What Jira says (ticket text and comments)

The Jira baseline was comment `473444` (Udana Rathnayaka, 12 November 2026). The status is still `35. Defect`. Summary, acceptance criteria, story notes and the epic did not change: the changelog since then holds only assignee moves and a sprint carry-over.

- **`474886` — Kamil Stepien, 23 November 2026.** He assigned the ticket to David Tidy to cross-check the translations, and noted that the team had agreed on 4 November that the sheet was correct and is now verifying it again. This is a process complaint and changes no requirement.
- **`476297` — Johash Perera, 1 December 2026.** The developer posted question 1 of `po-questions.md` (the five weak store-type cells) and the second message (the nine live cells) to Jira. Questions 2 (scope and BS-1544) and 3 (Bike Hire Dock, Workshop and servicing, Test rides) were not posted.
- **`476307` — David Tidy, 1 December 2026, reply to `476297`.** He says the file he had already made covers these points and attaches `Store Finder Translations.xlsx` (attachment `1019889`, 13 KB, saved here as `jira-attachments/Store-Finder-Translations-2026-12-01.xlsx`). He then reassigned the ticket to Johash Perera.

## 2. What the workbook holds against the code on `origin/dev` @ `b006e7fe`

The workbook is one sheet, `Translations`, with English, French, German, Spanish, Italian, Dutch and Japanese columns and a Notes column. Rows 2 to 8 are the Store Type list. Rows 9 to 14 are six phrases that are already live; they cover the nine cells from the second message and also supply new wording for the other languages of those phrases.

### 2.1 Store Type list (answers PO question 1)

The English names match `composables/useStoreFinder/assets/index.ts:224-252` exactly, so they can be the dictionary keys. Brompton Bike Hire Dock (`index.ts:236`) is not in the workbook.

| English key | fr | de | es | it | nl | ja | David's note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| All Stores | Tous les magasins | Alle Geschäfte | Todas las tiendas | Tutti i negozi | Alle winkels | すべての店舗 | |
| Test Rides | Essais | Probefahrten | Pruebas | Prove su strada | Proefritten | 試乗 | Short filter labels |
| Brompton Junction Store | Magasin Brompton Junction | Brompton Junction Geschäft | Tienda Brompton Junction | Negozio Brompton Junction | Brompton Junction-winkel | Brompton Junction 店 | Option: "Brompton Junction" alone in every language; Japanese should follow Brompton Japan naming if any |
| Service Only | Atelier uniquement | Nur Werkstatt | Solo taller | Solo assistenza | Alleen werkplaats | メンテナンスのみ | "workshop only" |
| Electric Bike Retailers | Revendeurs vélos électriques | E-Bike-Händler | Distribuidores de bicis eléctricas | Rivenditori bici elettriche | E-bikedealers | 電動アシスト自転車取扱店 | Japanese option "Brompton Electric 取扱店" |
| Gold Retailer | Revendeur Gold | Gold-Händler | Distribuidor Gold | Rivenditore Gold | Gold-dealer | ゴールド取扱店 | "Gold" kept as tier name |
| Retailer | Revendeur | Händler | Distribuidor | Rivenditore | Dealer | 取扱店 | Spanish option "Tienda oficial" or "Punto de venta" (would change the Gold and Electric rows too) |

Every cell the independent check flagged is fixed: Dutch `Alle winkels`, Dutch `E-bikedealers`, Italian `Rivenditori bici elettriche`, German hyphens, and the Japanese cell is filled.

### 2.2 Live phrases (answers the second message, and goes further)

| Key in `lang/*.js` | Live on `origin/dev` (de / es / it / nl / fr / ja) | Workbook (de / es / it / nl / fr / ja) |
| :--- | :--- | :--- |
| `As soon as possible` | Sobald wie möglich / Lo antes posible / Appena possibile / Zo snel mogelijk / Dès que possible / 最短でのご案内を希望 | So bald wie möglich / Lo antes posible / Il prima possibile / Zo snel mogelijk / Dès que possible / できるだけ早く |
| `Apply` (date-time picker button, `StoreFinderDateTimePicker.vue:116`) | Anfragen / Confirmar / Confermare / Bevestig / Confirmer / 申し込む | Anwenden / Aplicar / Applica / Toepassen / Appliquer / 適用 |
| `All Bike Types` | Alle Bike Typen / Todos modelos de bicicletas / Tutti modelli di bici / Alle fietstypes / Tous les modèles / すべてのモデル | Alle Fahrradtypen / Todos los tipos de bici / Tutti i tipi di bici / Alle fietstypen / Tous les types de vélos / すべての車種 |
| `Product availability:` | Produktverfügbarkeit / Disponibilidad del producto / Disponibilità del prodotto / Product beschikbaarheid / Disponibilité des produits / 取扱モデル | Produktverfügbarkeit / Disponibilidad de productos / Disponibilità dei prodotti / Productbeschikbaarheid / Disponibilité des produits / 在庫状況 |
| `available near` (after the bold count, `StoreFinder.vue:29-30` and `:54-55`) | Händler in der Nähe / Tiendas disponibles cerca / Negozi disponibili nelle vicinanze / Nabije beschikbare winkels / Magasins à proximité / お近くの店舗 | Whole sentence "Stores available near {location}": Geschäfte in der Nähe von {location} / … / `{location} 周辺の店舗` (Japanese puts the place first) |
| `Test Ride` | no standalone key in the six files | Probefahrt / Prueba / Prova su strada / Proefrit / Essai / 試乗 |

Two of these change more than the nine cells. The `Apply` row translates the English word "Apply", while the live text and the developer's 1 December comment read it as "Confirm". The `available near` row is a whole sentence with a `{location}` placeholder, while the page builds the line from two pieces (bold count, then "available near", then the address) and Sindujan Krishnamoorthy's 7 July 2026 note asked to keep those pieces separate. The Spanish `Prueba de manejo` point (Book a Test Ride) is not in the workbook.

## 3. Decisions for the developer grill

1. Accept the Store Type rows as the answer to PO question 1 (and which of David's three options to take).
2. Brompton Bike Hire Dock and the two store-detail labels (question 3): stay English?
3. Scope: do rows 9 to 14 belong in this defect fix or a follow-up?
4. `Apply`: David's literal "Apply" or the "Confirm" reading?
5. `available near`: map the sentence onto the split line, or restructure the line with a placeholder?
