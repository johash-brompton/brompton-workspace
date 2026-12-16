# BS-4055 Design Inventory: prototype v2026-12-07

> **Prototype**: v2026-12-07 (no version in the file name; attachment date) | **URL**: Jira attachment `index (9).html` on BS-4055, local copy `.scratch/work/BS-4055/_source/index-9.html` (550,023 bytes) | **Content hash**: `30031d021860cdd8` (full sha256 `30031d021860cdd83b40cea624327dfb20fa699390617a0c01a0f4311f603be2`)
> **Linked on epic**: 2026-12-07 16:00 UTC (attachment date 2026-12-07T16:00:39Z) | **Replaces**: v2026-11-17 (`index-no-bread.html`; no "DO NOT USE" marker was read, this is a newer attachment)
> **Read on**: 2026-12-16 | **How read**: HTML only (source read as text, the app script traced, the two files diffed with `diff` and md5 per script block; no browser, nothing clicked, nothing rendered)

The prototype is indicative: the PO's rough guide to layout, order and flow, not a finished design. The acceptance criteria are the requirement and what QA tests (`.cursor/rules/02-ba-triage-discipline.mdc`). This file records what the design shows and decides nothing: section 3 lists each difference from the AC, and the developer settles each one in the grill.

Facts that hold for the whole file:

- It is one self-contained page: `<title>` "Digital Product Passport | Brompton (prototype)", `lang="en-GB"`, `robots noindex, nofollow` (unchanged), theme colour `#002fa7`, fonts Figtree and Roboto Slab from Google Fonts. Scripts: QR generator (lines 631-2930), passport data (2931-4028), jsPDF 2.5.1 (4029-4430), PDF export (4431-4597), app router (4598-5082). The old "site chrome" script (menu, mega menu, trust strip, drawer) is gone.
- **Routing is still hash only.** Routes read from `location.hash`: `#start` (default and fallback for any unknown hash), `#passport`, `#signin`, `#register` (new), `#registered` (new), `#restricted`. The file has no `/battery/{serial}` path, no `?serial=` query, and no read of `location.search` or `location.pathname`. The one passport is hard-coded as serial `BE24000187`, passport ID `BP-EU-27-000187-DEMO`. The QR in the PDF still encodes `<page URL without hash>#passport`, with no battery id.
- **No domain is named.** The strings `passport.brompton.com` and `id.brompton.com` do not appear. The only `brompton.com` text left is a manufacturer address line inside attribute data ("Website: www.brompton.com") and the dead breadcrumb function's links.
- Nothing is loaded from a server. All 92 attribute values are embedded and are byte-identical to v2026-11-17 (the data script block has the same md5 in both files, as do the QR library, jsPDF and PDF export blocks). Counts, access groups and values below therefore carry over from `design-inventory-v2026-11-17.md` section 1.3 and `attribute-sheet-summary.md`: 92 attributes in 7 sections, 62 Public / 25 Legitimate interest / 5 Authority.
- Role and e-mail are kept in `sessionStorage` key `dpp-session`; the "show attribute meta" tick in `dpp-meta`.
- Wording in the new file says "product" in several places where v2026-11-17 said "battery" (see section 2).

## 0. Page shell (around every screen)

| Part | What the HTML contains | Element id / class |
| :--- | :--- | :--- |
| Header | One bar with a 4px blue top border and a single h1 link "Brompton Digital Product Passport" to `#start`; sticky from 768px wide. No logo image, no menu, no account or cart links. | class `dpp-header`, `dpp-title` |
| Trust strip, mega menu, drawer, hero | Removed. There is no brompton.com trust strip, burger, main navigation, country link, "Find a store", "My account", "My cart", hero banner or "Find your passport" button. | none |
| Prototype note | "Prototype. Attribute list v2.0 with review values. Not a live product passport." (first line of `<main>`) | class `proto-note` |
| Footer | Two static lines, unchanged: "Proof of concept for the EU Batteries Regulation (EU) 2023/1542 battery passport, due for LMT batteries from 18 February 2027." and "Fields and access tiers are illustrative. Verify against Annex XIII and the EN 182xx standards before build." No links, no brompton.com footer. | class `footer` |
| Breadcrumb | None on screen. The unused `renderCrumbs()` function is still in the script but there is no `#crumbs` element. | none |

The app mounts into `<div id="app" aria-live="polite">` inside `<main id="dpp">`. After a route change the page scrolls to the app area. The document title per route is "<screen> | Digital Product Passport | Brompton (prototype)" (start: "Digital Product Passport | Brompton (prototype)"; passport: "Battery BE24000187 | ..."; signin: "Sign in | ..."; restricted: "Restricted data | ..."; register: "Create an account | ..."; registered: "Application received | ...").

---

## 1. Screens

### 1.1 Find your product passport: entry page (`#start`, also the default and the fallback for an unknown hash)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Intro | heading + text | Eyebrow "Start here", h2 "Find your product passport" | n/a | "Brompton products that need a Digital Product Passport carry a QR code on the product or its label. Scan it, or enter the serial number, to see what the product is made of, how and where it was made, its compliance documents, and how to repair, reuse or recycle it. Owners, repairers, recyclers and authorities can sign in to see more." | none |
| Card 1: lookup | card | Pill "Public"; h2 "Look up a serial number" | n/a | "On a desktop, enter the serial number printed under the QR code." | form `lookup` (`novalidate`) |
| Serial number | text input (mono) | "Product serial number" | Required (empty is rejected) | Pre-filled with `BE24000187`. No placeholder. `autocomplete=off`, `spellcheck=false`. Value is trimmed of all spaces and upper-cased before comparing. | `serial` / `serial` |
| Lookup error | error line, role alert | none | n/a | Empty: "Enter a serial number". Wrong value: "Serial number not recognised". Red text with a red "!" icon; the field gets a red border and pink background (`is-invalid`, `aria-invalid`). The error clears as soon as the person types in the field. | `lookup-err` |
| Find passport | submit button | "Find passport" | n/a | A match goes to `#passport` | submit of `lookup` |
| Prototype hint | text | none | n/a | "Prototype: BE24000187 opens the passport. Enter 999999999 to see the error." | class `lookup-hint` |
| Card 2: sign in | card | Pills "Legitimate interest" and "Authority"; h2 "Sign in for restricted data" | n/a | "Repairers, second-life operators and recyclers see product status, health, composition and dismantling information. Authorities also see identifiers and test reports." | none |
| Sign in | button | "Sign in" | n/a | Goes to `#signin` | `data-go="signin"` |
| Create account link | link (new) | "Create an account" in "Don't have an account? Create an account" | n/a | Goes to `#register` | class `create-link` |
| Journey list | ordered list | h2 "Journeys in this prototype" | n/a | "Scan or look up: QR on mobile, serial number on desktop" / "Read the public passport: 92 attributes in 7 sections" (count computed from the data) / "Sign in by role: Repairer, second life, recycler or authority" / "See restricted data: Attributes unlock by access group" | `j-title` |

*Behaviour*: the "Scan the battery" card with the QR code and the "Simulate a scan" button no longer exist, so the page has two cards, not three. There is no way to open the passport from the entry page except by typing `BE24000187`. Only that serial succeeds.

### 1.2 Serial not recognised (state of 1.1, no route change)

The page stays on the lookup form and shows "Serial number not recognised" in red under the field (text above). The field keeps what was typed. The empty state shows "Enter a serial number". These are the only error states in the prototype; there is no network, timeout, server or archived-passport state.

### 1.3 Passport page, public view (`#passport`, role = none)

Layout: two columns on desktop (min-width 1024px): side navigation and passport body. The v2026-11-17 right-hand "Open on your phone" panel is no longer rendered. On mobile the sections are collapsible and only the first is open; on desktop every section is open.

| Element | Kind | Label as shown | Required or optional | Visible copy | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Reviewer bar | segmented radio + checkbox | "Reviewer: view as" with "Public", "Legitimate interest", "Authority"; checkbox "Show attribute #, requirement and access group" | optional | Unchanged from v2026-11-17: switches level without signing in; toasts "Viewing as public / legitimate interest / authority". | `data-level` buttons, `meta-toggle` |
| Passport header | section | Eyebrow "Digital battery passport", status pill "Active", h2 "Brompton Electric battery", variant "Model DZ-ZZ1481002 . 36 V . 9600 mAh" | n/a | Facts: "Serial (demo)" BE24000187, "Passport ID" BP-EU-27-000187-DEMO, "Schema version" 1, "Last updated" 16 Nov 2026 | `pp-title` |
| Download PDF | button | "Download PDF" (the only button left in the header) | n/a | Toast "Downloaded PDF" (public) or "Downloaded PDF including restricted information" (signed in or previewing). On failure: "Couldn't create the PDF. Refresh the page and try again." The button shows on the public view too. | `dl-pdf` |
| Access note (public) | banner | "Sign in" button | n/a | "You're viewing the public passport. Some information is only available for authorised users, such as repairers, recyclers and authorities." | `data-go="signin"` |
| Attribute search | search input | "Find an attribute" | optional | Placeholder "For example: voltage, warranty, recycled". No results: "No attributes match that search." | `attr-search`, `search-empty` |
| Side navigation | list of buttons | h3 "On this passport"; one per section with a lock count | n/a | Lock tooltip "<n> for authorised users only". | `data-jump` |
| Sections and attribute rows | 7 collapsible blocks, 92 rows | unchanged | n/a | Restricted value text "Only available for authorised users"; missing value "No value provided"; `Dynamic` values shown as "Dynamic data from BMS". Section ids, titles, counts and the 11 SharePoint document links are as in v2026-11-17 section 1.3. | `sec-<id>`, `attr-<n>` |

*Behaviour*: "Copy passport ID" and "Copy link" are gone from the header. The "Open on your phone" QR panel is gone (the function `sidePanel()` is still in the script but `viewPassport()` never calls it).

### 1.4 Sign in (`#signin`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Back link | link | "<- Back to public passport" | n/a | Goes to `#passport` | none |
| Heading | text | Eyebrow "Restricted access"; h2 "Sign in to see more of this passport" | n/a | none | none |
| Battery context | text | "Battery" | n/a | "Brompton Electric battery . BE24000187" | none |
| Work email | email input | "Work email" | Required | Placeholder "name@organisation.com"; `autocomplete=username`. Error (shared `signin-err`): "Enter your work email, for example name@organisation.com." Check `^[^@\s]+@[^@\s]+\.[^@\s]+$`. | `email` |
| Password | password input | "Password" | Required | `autocomplete=current-password`. Error: "Enter your password." No length rule, no show/hide, no "forgot password" link. | `password` |
| Role | radio group | Legend "I'm accessing this as a"; "Repairer", "Second-life operator", "Recycler" (pill Legitimate interest each), "Notified body, market surveillance authority or the Commission" (pill Authority) | Required (first pre-selected) | none | `role-repairer`, `role-secondlife`, `role-recycler`, `role-authority` / `role` |
| Sign in | submit button | "Sign in" | n/a | Success: stores role and e-mail, toast "Signed in as <role label>", goes to `#passport`. Help: "Prototype: any email and password work. In a live service, roles come from a verified account, not a choice on this screen." | `signin-form` |
| Create account (new) | text + link button | "Don't have an account?" and a ghost button "Create an account" | n/a | Goes to `#register`. Replaces the v2026-11-17 line "No account? Organisations apply for access through the passport provider. (Not built in this prototype.)" | class `create-cta` |

*Behaviour*: no forgot-password or password-reset screen, no second factor, no code step, no Microsoft Entra or other identity-provider branding, no wrong-password error (any password works), no session timeout.

### 1.5 Create an account (`#register`, new)

Page copy: "<- Back to sign in" (to `#signin`), eyebrow "Restricted access", h2 "Create an account", hint "Brompton checks every application before giving access to restricted passport information. We'll email you when your account is approved." Form `register-form` is `novalidate`. Errors show per field under it (red "!" line, role alert, red border) and clear when the person edits that field. On submit the first invalid field gets focus.

| Element | Kind | Label as shown | Required or optional | Visible copy (help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Name | text | "Your full name" | Required | Error "Enter your full name". `autocomplete=name`. | `reg-name` |
| Email | email | "Email address" | Required | Placeholder "name@organisation.com"; help "Use your work email address."; error "Enter an email address in the correct format, like name@organisation.com" (same regex as sign in). | `reg-email` |
| Category | radio group (fieldset) | Legend "Category you're applying for"; "Repairer", "Remanufacturer or 2nd life operator", "Recycler", "Authority"; none pre-selected | Required | Error "Select the category you're applying for". Choosing "Authority" swaps the fields below. | `cat-repairer`, `cat-secondlife`, `cat-recycler`, `cat-authority` / `category` |
| Organisation | text | "Legal company name" (label becomes "Authority name" when Authority is chosen) | Required | Errors "Enter your legal company name" / "Enter the authority name". `autocomplete=organization`. | `reg-org` |
| Company registration number | text (mono), shown for the three company categories only | "Company registration number" | Required (company categories) | Help "As shown on your national company register."; error "Enter your company registration number". | `reg-crn` (in `company-only`) |
| Member state | select, shown for Authority only | "Member state" | Required (Authority) | Placeholder option "Select a member state"; 27 EU states from Austria to Sweden; error "Select your member state". | `reg-ms` (in `authority-only`) |
| Authority role | select, Authority only | "Authority role" | Required (Authority) | Placeholder option "Select a role"; options "Notified body", "Market surveillance authority", "European Commission"; error "Select your authority role". | `reg-role` |
| Password | password | "Password" | Required | Help "At least 12 characters."; error "Password must be at least 12 characters". Length is the only rule. `autocomplete=new-password`. | `reg-pw` |
| Create account | submit button | "Create account" | n/a | Success goes to `#registered`. Help: "Prototype: nothing is sent or stored." | submit of `register-form` |

*Behaviour*: there is no password-confirm field, no terms or privacy tick, no consent box, no verification code, no second-factor set-up, and no e-mail address check beyond the pattern. The role a person gets is the category they chose here (the prototype stores nothing).

### 1.6 Application received (`#registered`, new)

Reached only after a valid `#register` submit; with no stored application it redirects to `#register`. Eyebrow "Application received", h2 "Thanks, we've received your application", text "We've sent a confirmation to <email>. Brompton will check your details and email you when your account is approved. Until then, you can still see the public passport." A summary list repeats Name, Email, Category, "Legal company name" or "Authority name", then "Company registration number" (company) or "Member state" and "Authority role" (authority). Button "Back to the passport" to `#passport`. The two e-mails are described in words only (a confirmation now, an approval later); no e-mail content is shown.

### 1.7 Passport page, signed in or previewing (`#passport` with a role, and `#restricted`)

Unchanged from v2026-11-17 section 1.5: access note "Signed in as <Role label> (<email>). Your access to this passport is logged." with "Sign out" (toast "Signed out"); preview note "Previewing the passport as <an authority / a person with a legitimate interest>. In the live service this needs a verified sign-in." with "Back to public view"; Legitimate-interest roles see 87 attributes and Authority sees 92; `#restricted` shows the passport when a role exists and redirects to `#signin` otherwise.

### 1.8 Downloaded PDF

Byte-identical script to v2026-11-17, so unchanged: A4, filename `Brompton-battery-passport-BE24000187.pdf` (public) or `...-legitimate-interest.pdf` / `...-authority.pdf`, QR "Scan to open the live passport" encoding `<page URL>#passport`, all 92 attributes at the viewer's level, footer "PROTOTYPE. VALUES ARE REVIEW DATA, NOT A LIVE BATTERY PASSPORT." The public view can download it.

### 1.9 Transient states

Toasts (2.2 seconds): "Copied" (no longer reachable from the UI), "Viewing as public / legitimate interest / authority", "Signed in as <role>", "Signed out", the two PDF toasts and the PDF failure text. Search with no match: "No attributes match that search." QR-library failure text: "QR library didn't load. Open the passport link directly." (only reachable in code now, no QR is drawn on screen).

---

## 2. Changes from v2026-11-17

Method: `diff` of the two files, md5 per script block, and a read of the new app script. Unchanged: the QR library, the 92-attribute data block (and so counts and access groups 62 / 25 / 5), jsPDF, the PDF export, `robots noindex, nofollow`, theme, fonts, the footer text, the reviewer bar, the "Journeys in this prototype" list, the passport header facts, search, side navigation and the sign-in form fields.

| Screen | Element | v2026-11-17 | v2026-12-07 |
| :--- | :--- | :--- | :--- |
| Routing | Route format | Hash routes `#start`, `#passport`, `#signin`, `#restricted` | Still hash routes, plus `#register` and `#registered`. No `/battery/{serial}` path, no `?serial=` query. |
| Routing | Domain | None named | None named: `passport.brompton.com` and `id.brompton.com` do not appear. |
| Shell | brompton.com chrome | Trust strip, header with burger, logo, four mega-menu groups, country flag, store/account/cart icons, mobile drawer, hero banner "Digital Product Passport" with "Find your passport" button | All removed. One header bar with the text "Brompton Digital Product Passport" (link to `#start`). No site footer was there before and none was added. |
| Shell | Prototype note | "Not a live battery passport." | "Not a live product passport." Still shown. |
| Shell | Footer | Two static lines | Same two static lines, not editable copy. |
| Entry | Card "Scan the battery" | QR code (`qr-start`) and "Simulate a scan" button to `#passport` | Removed. The page has two cards (lookup, sign in). |
| Entry | Intro and labels | "Find your battery passport"; "Every Brompton Electric battery carries a QR code..."; label "Battery serial number" | "Find your product passport"; "Brompton products that need a Digital Product Passport carry a QR code on the product or its label..."; label "Product serial number". Sign-in card says "product status" not "battery status". |
| Entry | Unknown serial | Error "No passport found for <VALUE>. Check the number on the battery label and try again."; empty "Enter the serial number printed under the QR code."; error not cleared on edit; plain error text | "Serial number not recognised"; empty "Enter a serial number"; red "!" line, red field border and pink background; error clears on typing. Still stays on the lookup page. |
| Entry | Prototype hint | "Example serial shown. Any other value shows the not-found state." | "Prototype: BE24000187 opens the passport. Enter 999999999 to see the error." |
| Entry | Create account | Not present | Link "Don't have an account? Create an account" under the Sign in button. |
| Entry | Journeys list | Present | Present, unchanged. |
| Sign in | Account line | "No account? Organisations apply for access through the passport provider. (Not built in this prototype.)" | "Don't have an account?" plus button "Create an account" to `#register`. |
| Sign in | Password reset, 2FA | None | None. No forgot-password link or screen, no second-factor step. |
| Register | Whole screen | Not present | New: name, email, category (Repairer / Remanufacturer or 2nd life operator / Recycler / Authority), legal company name or authority name, company registration number (company), member state and authority role (Authority), password (12+ characters). Section 1.5. |
| Registered | Whole screen | Not present | New confirmation with the entered details; says a confirmation was sent and Brompton will email when approved. Section 1.6. |
| Passport | Layout | Three columns incl. "Open on your phone" QR panel | Two columns; the QR panel is not rendered. |
| Passport | Header buttons | "Copy passport ID", "Copy link", "Download PDF" | "Download PDF" only. |
| Passport | Reviewer bar | Present | Present, unchanged ("view as" Public / Legitimate interest / Authority and the attribute meta tick). |
| Passport | Attributes and access | 92: 62 / 25 / 5 | Identical (data block unchanged). |
| PDF | Content | As described | Identical (script unchanged). |
| Code | Dead code | `renderCrumbs()` unused | `renderCrumbs()` and `sidePanel()` unused. |

---

## 3. Differences to discuss with the developer

Timestamps: prototype v2026-12-07 attached 2026-12-07T16:00:39Z. The epic's Feature Acceptance Criteria / Jira text was edited 2026-12-10 (the date given to this pass; the exact AC save time was not re-read here, and the AC wording below is the summary given to this design pass, not the epic text itself). The password-reset requirement comes from a Jira comment dated 2026-12-10. The epic's current notes on the prototype (Jira field, no date given to this pass): the prototype bar must not be in the final product; "Journeys in this prototype" not shown; the footer should be editable copy; the passport page quick links that flip between restricted and public data are not required. `Recommended` is "AC wins" unless the AC is silent. Nothing is decided here.

| Story | Element | Jira text says (AC saved at) | Design v2026-12-07 shows (linked at) | Recommended | Disposition |
| :--- | :--- | :--- | :--- | :--- | :--- |
| BS-4055 (epic) | Where the site lives | Standalone site on `passport.brompton.com`, not on the commerce platform (Jira text edited 2026-12-10) | A self-contained single HTML page with its own small header; it no longer borrows the brompton.com trust strip, menu or hero, which fits a standalone site. No host name appears anywhere in the file (2026-12-07 16:00) | AC wins; the prototype is silent on the host | Discuss |
| BS-4055 | QR URL shape | QR opens `passport.brompton.com/battery/{serial_number}` (Jira text edited 2026-12-10) | Hash routes only (`#start`, `#passport`, ...). No `/battery/{serial}` path and no `?serial=`; the QR encodes `<page URL>#passport` with no serial, and is only drawn inside the PDF now (2026-12-07 16:00) | AC wins; path-based routing is not in the design | Discuss |
| BS-4055 | Unknown serial | Falls back to the lookup page with a red "not recognised" message (Jira text edited 2026-12-10) | Lookup page stays, red "Serial number not recognised" with red field border and pink background, clears on typing. Reached from the typed-serial form; the prototype has no path URL to arrive from (2026-12-07 16:00) | Agrees on the message and style; confirm it also applies when a QR URL carries an unknown serial | Discuss |
| BS-4055 | Entra sign-in | Sign-in through Microsoft Entra (Jira text edited 2026-12-10) | A custom form with work email, password and a role radio list; no Entra or identity-provider wording. The prototype says roles should come from a verified account, not the screen (2026-12-07 16:00) | AC wins; the role choice on the sign-in form is a stand-in | Discuss |
| BS-4055 | Registration, manual approval, two emails | Registration with manual approval and two emails (Jira text edited 2026-12-10) | `#register` form (name, email, category, legal company or authority name, company registration number, or member state and authority role, password 12+) then `#registered`; copy says a confirmation is sent now and an approval email follows. No email content is shown, and which fields the AC requires is not listed in the summary given to this pass (2026-12-07 16:00) | Agrees on the flow; check the field list and the two email texts against the AC | Discuss |
| BS-4055 | 2FA after account creation | 2FA after account creation (Jira text edited 2026-12-10) | No second-factor set-up or code step on `#registered` or at sign in (2026-12-07 16:00) | AC wins; not designed | Discuss |
| BS-4055 | Password reset | Password reset (Jira comment 2026-12-10) | No forgot-password link or screen on `#signin` (2026-12-07 16:00) | AC wins (comment is newer than the prototype); not designed | Discuss |
| BS-4055 | noindex / nofollow on all pages | All pages noindex and nofollow (Jira text edited 2026-12-10) | One `<meta name="robots" content="noindex, nofollow">` in the single page head, so every hash screen shares it. A hash route cannot carry its own robots tag, and the real site's path pages and any response headers are not shown (2026-12-07 16:00) | Agrees for the page; AC wins for the rest | Discuss |
| BS-4055 | PDF download for signed-in users | PDF download for signed-in users (Jira text edited 2026-12-10) | "Download PDF" is on every passport view including the public one; the PDF holds the viewer's level (2026-12-07 16:00) | AC wins: signed-in users only; the public download is beyond the AC | Discuss |
| BS-4055 | Prototype bar (epic note, current) | Prototype bar must not be in the final product (Jira prototype notes, current) | The yellow "Prototype. Attribute list v2.0 with review values. Not a live product passport." note and the "Reviewer: view as" bar are both still on screen, as are the "Prototype: ..." help lines (2026-12-07 16:00) | Leave out of the build | Discuss |
| BS-4055 | "Journeys in this prototype" (epic note) | Not shown (Jira prototype notes, current) | The list is still on the entry page (2026-12-07 16:00) | Leave out | Discuss |
| BS-4055 | Footer (epic note) | Footer should be editable copy (Jira prototype notes, current) | Two fixed lines hard-coded in the page: the EU Batteries Regulation proof-of-concept line and the "Fields and access tiers are illustrative" line. These read as prototype text too (2026-12-07 16:00) | Footer text is a content field; what it says is for Product | Discuss |
| BS-4055 | Restricted / public quick switch (epic note) | Quick links flipping between restricted and public data not required (Jira prototype notes, current) | The "Reviewer: view as" Public / Legitimate interest / Authority bar and the "Show attribute #..." tick are on the passport page, plus "Back to public view" in the preview note (2026-12-07 16:00) | Leave out of the build | Discuss |
