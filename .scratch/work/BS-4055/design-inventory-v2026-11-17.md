# BS-4055 Design Inventory: prototype v2026-11-17

> **Prototype**: v2026-11-17 (no version in the file name; attachment date) | **URL**: Jira attachment `index-no-bread.html` on BS-4055, local copy `.scratch/work/BS-4055/_source/index-no-bread.html` (553,632 bytes) | **Content hash**: `75a8671953edc269` (full sha256 `75a8671953edc269a35b77c135f7281ef66afba4f7fdd8d93589d669a98fd839`)
> **Linked on epic**: 2026-11-17 16:16 UTC (attachment date; epic text "Final UX Design/Clickable Wireframe: See index-no-bread html file") | **Replaces**: none (first version)
> **Read on**: 2026-11-26 | **How read**: HTML only (source read and the inline scripts traced; no browser, nothing clicked, nothing rendered)

The prototype is indicative: the PO's rough guide to layout, order and flow, not a finished design. The acceptance criteria are the requirement and what QA tests (`.cursor/rules/02-ba-triage-discipline.mdc`). This file records what the design shows and decides nothing: section 3 lists each difference from the AC, and the developer settles each one in the grill.

Facts that hold for the whole file:

- It is one self-contained page: `<title>` "Digital Product Passport | Brompton (prototype)", `lang="en-GB"`, `robots noindex, nofollow`, theme colour `#002fa7`, fonts Figtree and Roboto Slab from Google Fonts. Scripts inside it are the QR generator (lines 644-2943), the passport data (2945-4041), the site chrome (4043-4217), jsPDF 2.5.1 (4219-4619), the PDF export (4621-4786) and the app router (4787-5158).
- Screens are hash routes read from `location.hash`: `#start` (default and fallback for any unknown hash), `#passport`, `#signin`, `#restricted`. There is no `?serial=` query parameter and no path segment: the page never reads `location.search` or `location.pathname`. The one passport is hard-coded as serial `BE24000187`, passport ID `BP-EU-27-000187-DEMO`.
- Nothing is loaded from a server. All 92 attribute values are embedded in the page. They come from `Battery_Passport_Attributes_v2_DT.xlsx`, tab "Passport Attributes v2.0", "on 16 Nov 2026" (script comment, line 2945). Checked against `passport-attributes-v2.xlsx` (attached 2026-11-17T17:30:54Z): all 92 titles and access groups match row for row (see `attribute-sheet-summary.md`). Value cells in the sheet's column Q were copied as written, including internal notes.
- Role and e-mail are kept in `sessionStorage` key `dpp-session`; the "show attribute meta" tick is kept in `dpp-meta`.

## 0. Brompton.com shell (around every screen)

| Part | What the HTML contains | Element id / class |
| :--- | :--- | :--- |
| Trust strip | Four items: "New colours just landed", "28 day satisfaction guarantee", "7-year frame warranty" (no link), "Flexible ways to pay" | `trust-strip` |
| Header | Burger button (aria-label "Open menu"), Brompton logo linking to brompton.com, main nav with four mega-menu groups (Bikes, Electric Bikes, Parts & Accessories, Stories) built from a `NAV` list of live brompton.com links (captured 8 Oct 2026), country link "United Kingdom" with a UK flag, "Find a store", "My account", "My cart" icon links | `menu-btn`, `logo-img`, `main-nav`, `mega-host`, class `site-header` |
| Mobile drawer | Dialog "Menu" with a "BROMPTON" text logo, close button, body filled by script | `drawer`, `drawer-close`, `drawer-body` |
| Hero | Eyebrow "Brompton Electric", h1 "Digital Product Passport", text "See what your battery is made of, how it was made, how it's performing and how to recycle it at the end of its life.", button-link "Find your passport" to `#start` | `hero-title`, `hero-cta` |
| Prototype note | "Prototype. Attribute list v2.0 with review values. Not a live battery passport." | class `proto-note` |
| Footer | Two lines: "Proof of concept for the EU Batteries Regulation (EU) 2023/1542 battery passport, due for LMT batteries from 18 February 2027." and "Fields and access tiers are illustrative. Verify against Annex XIII and the EN 182xx standards before build." There is no brompton.com site footer (newsletter, links, payment icons). | class `footer` |
| Breadcrumb | None on screen. The script has a `renderCrumbs()` function (Home / Electric Bikes / Digital Product Passport / Battery BE24000187 or Sign in) and CSS for `.crumbs`, but the page has no `#crumbs` element and nothing calls the function, so no breadcrumb renders. This matches the file name "no bread". | none |

The app mounts into `<div id="app" aria-live="polite">` inside `<main id="dpp">`. After a route change the page scrolls to the app area (`scrollToApp`).

---

## 1. Screens

### 1.1 Find your passport: entry page (`#start`, also the default and the fallback for an unknown hash)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Intro | heading + text | Eyebrow "Start here", h2 "Find your battery passport" | n/a | "Every Brompton Electric battery carries a QR code. It opens a passport with the battery's identity, compliance documents, materials, carbon footprint, recycling and performance information. Repairers, recyclers and authorities can sign in to see more." | none |
| Card 1: scan | card | Pill "Public"; h2 "Scan the battery" | n/a | "Owners and buyers scan the QR code on the battery with their phone camera." | none |
| QR code | SVG | alt "QR code that opens this battery passport" | n/a | Encodes `<current page URL without hash>#passport`. If the QR library fails: "QR library didn't load. Open the passport link directly." | `qr-start` |
| Simulate a scan | button | "Simulate a scan" | n/a | Goes to `#passport` | `data-go="passport"` |
| Card 2: lookup | card | Pill "Public"; h2 "Look up a serial number" | n/a | "On a desktop, enter the serial number printed under the QR code." | form `lookup` |
| Serial number | text input (mono) | "Battery serial number" | Required (empty is rejected) | Pre-filled with `BE24000187`. Help: "Example serial shown. Any other value shows the not-found state." No placeholder. `autocomplete=off`, `spellcheck=false`. Value is trimmed of all spaces and upper-cased before comparing. | `serial` / `serial` |
| Lookup error | error line | none | n/a | Empty: "Enter the serial number printed under the QR code." Wrong value: "No passport found for <VALUE>. Check the number on the battery label and try again." (VALUE is the upper-cased, space-stripped input.) Hidden until a failed submit; not cleared on a later edit. | `lookup-err` |
| Find passport | submit button | "Find passport" | n/a | A match goes to `#passport` | submit of `lookup` (`novalidate`) |
| Card 3: sign in | card | Pills "Legitimate interest" and "Authority"; h2 "Sign in for restricted data" | n/a | "Repairers, second-life operators and recyclers see battery status, health, composition and dismantling information. Authorities also see identifiers and test reports." | none |
| Sign in | button | "Sign in" | n/a | Goes to `#signin` | `data-go="signin"` |
| Journey list | ordered list | h2 "Journeys in this prototype" | n/a | "Scan or look up: QR on mobile, serial number on desktop" / "Read the public passport: 92 attributes in 7 sections" / "Sign in by role: Repairer, second life, recycler or authority" / "See restricted data: Attributes unlock by access group" | `j-title` |

*Behaviour*: the entry page is for any visitor and shows the QR only as a demonstration of what is printed on the battery. The "Simulate a scan" button and the serial lookup both go to the same single passport. There is no per-battery lookup: only `BE24000187` succeeds. There is no retry control beyond editing the field and pressing "Find passport" again.

### 1.2 Serial not found (state of 1.1, no route change)

Shown inside `lookup-err` when the serial is not `BE24000187`: "No passport found for <VALUE>. Check the number on the battery label and try again." The field keeps what was typed. The "empty" state shows "Enter the serial number printed under the QR code." Both are the only error states in the prototype; there is no network, timeout, server or "passport archived" state.

### 1.3 Passport page, public view (`#passport`, role = none)

Layout: three columns on desktop (min-width 1024px): side navigation, passport body, "Open on your phone" panel. On mobile the sections are collapsible and only the first is open; on desktop every section is open and its summary is not clickable.

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Reviewer bar | segmented radio + checkbox | "Reviewer: view as" with "Public", "Legitimate interest", "Authority"; checkbox "Show attribute #, requirement and access group" | optional | A reviewer tool: switches the viewing level without signing in and shows `#<n> . <requirement> . <access label>` under each attribute name. Toasts: "Viewing as public", "Viewing as legitimate interest", "Viewing as authority". | `data-level` buttons, `meta-toggle` |
| Passport header | section | Eyebrow "Digital battery passport", status pill "Active", h2 "Brompton Electric battery", variant "Model DZ-ZZ1481002 . 36 V . 9600 mAh" | n/a | Four facts: "Serial (demo)" BE24000187, "Passport ID" BP-EU-27-000187-DEMO, "Schema version" 1, "Last updated" 16 Nov 2026 | `pp-title` |
| Copy passport ID | button | "Copy passport ID" | n/a | Toast "Copied" (or shows the text if the clipboard is blocked) | `copy-id` |
| Copy link | button | "Copy link" | n/a | Copies `<page URL>#passport`; toast "Copied" | `copy-link` |
| Download PDF | button | "Download PDF" | n/a | Toast "Downloaded PDF" (public) or "Downloaded PDF including restricted information" (signed in). On failure: "Couldn't create the PDF. Refresh the page and try again." | `dl-pdf` |
| Access note (public) | banner | "Sign in" button | n/a | "You're viewing the public passport. Some information is only available for authorised users, such as repairers, recyclers and authorities." | `data-go="signin"` |
| Attribute search | search input | "Find an attribute" | optional | Placeholder "For example: voltage, warranty, recycled". Filters rows live by attribute name or any text in the row. No results: "No attributes match that search." | `attr-search`, `search-empty` |
| Side navigation | list of buttons | h3 "On this passport"; one button per section, with a lock count where attributes are restricted | n/a | Lock badge tooltip "<n> for authorised users only". Jumps to and opens the section. | `data-jump`, class `side-nav` |
| Sections | 7 collapsible blocks | see table below | n/a | Each header: count line "<n> attributes . <m> for authorised users only", h2 title, one-line summary | `sec-<id>` |
| Attribute row | definition row | attribute name (dt) and value (dd) | n/a | Restricted value text: "Only available for authorised users" with a padlock icon (verbatim; same text in the PDF). A missing value shows "No value provided". Rows with `Dynamic` values show the text "Dynamic data from BMS" in the dynamic style. | `attr-<n>` |
| Document link | link card | PDF icon, document name in bold, small "PDF document . opens in a new tab" | n/a | Opens the SharePoint link in a new tab (`target=_blank`). 11 attributes are links: public 26, 27, 28, 54, 55, 56; legitimate interest 45, 46, 47, 48; authority 29 (numbers are the sheet column A numbers, same as the prototype; see `attribute-sheet-summary.md`). | class `doc-link` |
| Symbol image | figure | image with caption | n/a | Attribute 23 "Separate collection symbol": embedded PNG with the caption "Crossed-out wheeled bin: collect separately, do not put in household waste" (value text begins as shown, rest not captured here) | class `symbol` |
| "Open on your phone" panel | aside | h3 "Open on your phone" | n/a | QR of the page URL; "This is the same code printed on the battery. Scanning it opens this passport." | `qr-side` |

The seven sections, in order, with the attribute count and access mix (from the embedded data):

| Id | Title | Summary line | Attributes | Public / Legit / Authority |
| :--- | :--- | :--- | --: | :--- |
| `general` | General battery and manufacturer information | Identity of the passport, the battery and the companies behind it | 22 | 17 / 1 / 4 |
| `labels` | Symbols, labels and documentation of conformity | Labels, safety information and compliance documents | 7 | 6 / 0 / 1 |
| `carbon` | Carbon footprint | Climate impact of making this battery | 8 | 8 / 0 / 0 |
| `duediligence` | Supply chain due diligence | How raw materials are sourced responsibly | 3 | 3 / 0 / 0 |
| `materials` | Battery materials and composition | Chemistry, critical raw materials and hazardous substances | 4 | 3 / 1 / 0 |
| `circularity` | Circularity and resource efficiency | Dismantling, spare parts, recycled content and end of life | 12 | 8 / 4 / 0 |
| `performance` | Performance and durability | Capacity, power, efficiency, lifetime and battery health | 36 | 17 / 19 / 0 |
| | | **Total** | **92** | **62 / 25 / 5** |

*Behaviour*: the tab-like navigation is a "jump to section" list, not tabs. The prototype shows the restricted attribute as a visible row with its name and the locked text, so a public visitor sees every attribute name. The page text for the restricted note and the PDF use the same wording. Of the 62 public attributes, the value shown is not a finished value for many (see section 3 row 2).

### 1.4 Sign in (`#signin`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Back link | link | "<- Back to public passport" | n/a | Goes to `#passport` | none |
| Heading | text | Eyebrow "Restricted access"; h2 "Sign in to see more of this passport" | n/a | none | none |
| Battery context | text | "Battery" | n/a | "Brompton Electric battery . BE24000187" | none |
| Work email | email input | "Work email" | Required | Placeholder "name@organisation.com"; `autocomplete=username`. Error (shared line `signin-err`): "Enter your work email, for example name@organisation.com." Check is `^[^@\s]+@[^@\s]+\.[^@\s]+$`. | `email` / `email` |
| Password | password input | "Password" | Required | No placeholder; `autocomplete=current-password`. Error: "Enter your password." No length or strength rule. | `password` / `password` |
| Role | radio group in a fieldset | Legend "I'm accessing this as a"; options "Repairer" (pill Legitimate interest), "Second-life operator" (Legitimate interest), "Recycler" (Legitimate interest), "Notified body, market surveillance authority or the Commission" (pill Authority) | Required (first option pre-selected) | none | `role-repairer`, `role-secondlife`, `role-recycler`, `role-authority` / `role` |
| Sign in | submit button | "Sign in" | n/a | Success: stores role and e-mail, toast "Signed in as <role label>", goes to `#passport`. Help: "Prototype: any email and password work. In a live service, roles come from a verified account, not a choice on this screen." | `signin-form` (`novalidate`) |
| No account | text | none | n/a | "No account? Organisations apply for access through the passport provider. (Not built in this prototype.)" | none |

*Behaviour*: sign-in is a full page (a route), not a modal. There is no forgot-password, no multi-factor step, no sign-up form, no error for a wrong password (any password is accepted), and no session timeout.

### 1.5 Passport page, signed in or previewing (`#passport` with a role, and `#restricted`)

The same page as 1.3 with these differences.

| Element | Visible copy | Notes |
| :--- | :--- | :--- |
| Access note, signed in | "Signed in as <Role label> (<email>). Your access to this passport is logged." and a "Sign out" button | Sign out: toast "Signed out", back to public view. |
| Access note, preview (reviewer bar, no e-mail) | "Previewing the passport as <an authority / a person with a legitimate interest>. In the live service this needs a verified sign-in." and a "Back to public view" button | Toast "Viewing as public". |
| Visible attributes | Legitimate-interest roles (Repairer, Second-life operator, Recycler) see Public + Legitimate interest (87). Authority sees all 92. | The locked text and the lock counts disappear for attributes at or below the level. |
| Still locked at legitimate interest | The 5 authority attributes (unique economic operator identifier, unique facility identifier, unique manufacturer identifier, third party service provider, results of test reports) show "Only available for authorised users" | Section count lines read "<n> attributes . <m> for authorised users only". |
| PDF | Same button; the PDF holds every attribute at the viewer's level (see 1.6) | Toast "Downloaded PDF including restricted information". |

`#restricted` renders the same view as `#passport` when a role exists; with no role it redirects to `#signin`.

### 1.6 Downloaded PDF (state created by "Download PDF")

Built in the browser by jsPDF, A4. Filename `Brompton-battery-passport-BE24000187.pdf` for the public view, `Brompton-battery-passport-BE24000187-legitimate-interest.pdf` or `-authority.pdf` when signed in. Page 1 header: "BROMPTON", "DIGITAL PRODUCT PASSPORT", "BROMPTON ELECTRIC", product name, variant, meta (SERIAL (DEMO), PASSPORT ID, SCHEMA VERSION, LAST UPDATED, DPP STATUS), a QR code of the page URL labelled "Scan to open the live passport". A note box: public view "Public view. Information marked 'Only available for authorised users' can be seen by repairers, recyclers and authorities after signing in." or signed in "Includes information for: <level>. Do not share outside your organisation." Then all seven sections with all 92 attributes in page order; restricted ones read "Only available for authorised users" in italics. Footer on every page: "PROTOTYPE. VALUES ARE REVIEW DATA, NOT A LIVE BATTERY PASSPORT.", "Generated <date time> . Page <n> of <N>", and "Regulation (EU) 2023/1542 battery passport. Snapshot only; the live passport may have changed since this date. View: <level>."

### 1.7 Mobile menu drawer and mega menu (shell states)

The burger button toggles `drawer` (`hidden` attribute, `aria-expanded`); the main-nav buttons open a mega menu inside `mega-host`. Both are copies of the brompton.com menu, not part of the passport flow.

### 1.8 Transient states

Toasts (role `status`, 2.2 seconds): "Copied", "Viewing as public", "Viewing as legitimate interest", "Viewing as authority", "Signed in as <role>", "Signed out", the two PDF toasts and the PDF failure text above. Search with no match shows "No attributes match that search." The QR-library failure text appears in the QR boxes.

---

## 2. Changes from the previous version

None. This is the first version of the prototype read for BS-4055 (no earlier attachment is on the epic).

---

## 3. Differences to discuss with the developer

Timestamps: epic created 2026-11-17T16:11:28Z; Feature Acceptance Criteria saved 2026-11-17T17:28:22Z (changelog); Solution Context last saved 2026-11-17T17:31:42Z; the issue's 2026-11-23T14:43:13Z update is a comment, not a criteria edit. Prototype attached 2026-11-17T16:16:00Z (the criteria were saved 72 minutes after the prototype, so on timing the AC wins). Attribute sheet attached 2026-11-17T17:30:54Z. The AC text quoted below is the wording given to this design pass; the epic's own text was not re-read here. Bloomreach-driven copy (hero, intros, button labels, help lines) is one grouped row. `Recommended` is "AC wins" unless the AC is silent.

| Story | Element | Jira text says (AC saved at) | Design v2026-11-17 shows (linked at) | Recommended | Disposition |
| :--- | :--- | :--- | :--- | :--- | :--- |
| BS-4055 (epic) | Opening the passport | AC (a): "scanning its QR code opens a passport with every public attribute populated" (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | The scan lands on `#passport`; the QR in the prototype only encodes the page URL plus `#passport`, no battery id, so every QR opens the one hard-coded battery (2026-11-17 16:16) | AC wins; QR payload (battery id in path or query) is open for the grill | Discuss |
| BS-4055 | "Every public attribute populated" | All public attributes carry a value (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | Of 62 public attributes the page shows non-values for 22: 14 "EU will publish a delagated act on 18 Aug 2026/2027 for the method...", 3 "Rasied this request to GW...", 2 "Dynamic data from BMS" (attributes 4 and 5), 1 "Null" (24), 1 "Need to check with Brompton IT..." (1), 1 "This Value is for EV battery, not for LMT battery" (60). Values are copied from sheet column Q including internal notes and the typo "delagated" (2026-11-17 16:16) | AC wins; the real values source (CSI / EDI) decides what appears, not the review text | Discuss |
| BS-4055 | Entry point | User story: enter it on a dedicated portal on brompton.com; AC (a) covers the QR route only (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | A "Find your battery passport" page with a "Simulate a scan" card, a serial-number lookup (default value `BE24000187`, not-found and empty errors) and a sign-in card, under a hero banner and a journeys list (2026-11-17 16:16) | Build the serial lookup (it is the "enter it" story); the scan simulator, the journeys list and the pre-filled value are prototype aids, leave out | Discuss |
| BS-4055 | URL carrying the identity | AC silent on the URL shape (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | No `?serial=` and no path segment; route is only `#passport` (2026-11-17 16:16) | AC silent: ask how a scan and a serial lookup each resolve to one battery | Discuss |
| BS-4055 | Public / repairer / authority views | Each of public, repairer, authority sees its own access group and above; every other attribute shows "Only available for authorised users" (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | Three levels (Public 0, Legitimate interest 1, Authority 2) with the same locked wording; matches the AC. Goes beyond it: the legitimate-interest level covers Repairer, Second-life operator and Recycler; the AC names only "repairer" (2026-11-17 16:16) | AC wins on levels and wording; confirm whether second-life operator and recycler are in scope | Discuss |
| BS-4055 | Role chosen at sign-in | Users "log in" (Solution Context) (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | The user picks their own role in a radio list on the sign-in form and any e-mail and password work; the prototype says live roles come from a verified account (2026-11-17 16:16) | Prototype is a stand-in; the role must come from the account, so the identity provider is an open question | Discuss |
| BS-4055 | Sign-in surface | Repairers, recyclers and authorities log in (Solution Context) (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | A full sign-in page with work e-mail and password, no forgot-password, no sign-up ("Organisations apply for access through the passport provider. (Not built in this prototype.)"), and the line "Your access to this passport is logged" (2026-11-17 16:16) | AC silent on account creation, logging and mechanics: ask Product | Discuss |
| BS-4055 | PDF download | Repairers, recyclers and authorities log in and can download the data in a .pdf file (Solution Context) (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | A "Download PDF" button on every passport view including the public one; the PDF holds the viewer's level only and is generated in the browser, with a QR code and a footer disclaimer (2026-11-17 16:16) | AC wins: PDF for signed-in users; the public PDF is beyond the story, decide in the grill | Discuss |
| BS-4055 | Reviewer bar | Not in the AC (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | "Reviewer: view as" Public / Legitimate interest / Authority, which bypasses sign-in, plus a "Show attribute #, requirement and access group" tick (2026-11-17 16:16) | Leave out (review tool, no live equivalent) | Discuss |
| BS-4055 | Passport page extras | Not in the AC (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | Seven collapsible sections with a side navigation and lock counts, attribute search "Find an attribute", "Copy passport ID", "Copy link", "Open on your phone" QR panel, header facts (status pill "Active", serial, passport ID, schema version, last updated) (2026-11-17 16:16) | Build as indicative only where Product wants it; the AC asks for the attributes and the restriction text, nothing else | Discuss |
| BS-4055 | Showing locked rows | AC: all other attributes show "Only available for authorised users" (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | Locked rows still show their attribute name with the text and a count of locked rows per section; matches the AC wording (2026-11-17 16:16) | Agrees; the exposed names mean the label list is public | Agrees |
| BS-4055 | Document links | Not stated in the AC (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | 11 attributes are "PDF document . opens in a new tab" links, six of them public (26, 27, 28, 54, 55, 56), all to `bromptonbicycleuk.sharepoint.com` folders, i.e. internal SharePoint addresses a public visitor cannot open (2026-11-17 16:16) | AC silent: ask where documents live for the live page (CSI, EDI or a public file store) | Discuss |
| BS-4055 | Dynamic data | Not stated in the AC (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | 17 attributes are `Dynamic` and show the fixed text "Dynamic data from BMS" in the prototype; two of them (attributes 4 and 5) are public (2026-11-17 16:16) | AC silent on freshness and source; sheet column O has the update rules ("Up-to-date" for 14) | Discuss |
| BS-4055 | Page shell and copy | AC silent (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | brompton.com trust strip, header with mega menu, UK country flag, hero "Digital Product Passport" and eyebrow "Brompton Electric", no breadcrumb, no site footer; en-GB copy only (2026-11-17 16:16) | Grouped row: headings, intros, button labels and help lines are Bloomreach-driven with a UK English fallback; confirm whether the passport page is a Bloomreach page or sits outside the CMS | Discuss |
| BS-4055 | Unsupported states | AC silent (AC 2026-11-17 17:28; Solution Context 2026-11-17 17:31) | No archived/superseded passport state, no load error, no server-side not-found beyond the serial message; sheet has a "DPP Status" attribute with Active / Archived (2026-11-17 16:16) | AC silent: ask what an archived or unknown passport shows | Discuss |
