<!--
Design inventory: one file per epic per prototype version, shared by every child story.
Path: .scratch/work/<EPIC-ID>/design-inventory-v<version>.md (a standalone story with its own prototype uses its own folder).
Written by /refine-story Step 1b the first time any child of the epic is refined against this version; later children reuse it
and only append rows to section 3 for their own stories. A new version gets a new file; the old one stays as history.
The header line with `Content hash` is read by `node scripts/check-prototype.mjs ack <TICKET-ID>`: keep the hash exactly as
`node scripts/check-prototype.mjs hash <url>` printed it.
-->
# `BS-3798` Design Inventory: prototype v1.8

> **Prototype**: v1.8 | **URL**: `https://bitmassive.github.io/mockups/online-booking-1.8.html` | **Content hash**: `5b1cc6954a9d8be1`
> **Linked on epic**: `2026-10-27 09:19 UTC` | **Replaces**: v1.4 (`"DO NOT USE"`)
> **Read on**: `2026-11-18` | **How read**: HTML only

The prototype version the epic names as current is a requirement source with the same standing as the acceptance criteria
(`.cursor/rules/02-ba-triage-discipline.mdc`). This file records what the design shows. It does not decide anything:
section 3 lists each disagreement with the AC, and each one becomes a Bucket C question unless a Jira edit explicitly excludes the screen.

**How this was read.** No browser was available for this pass, so nothing was clicked through. The prototype is a single HTML
file in which JavaScript functions draw every screen (`pageHome`, `pageArticle`, `pagePDP`, `pageTestRide`, `pageConfirm`,
`pageEmail`, the sheets in `bkSheetHTML`, and the Bloomreach Engage tray in `TRAY_HTML` and `TRAY_FACTORY`). Every label, id and
behaviour below was read from those functions in the fetched copy (3,390 lines, title "Test ride visibility v1.8"), and the
designer's own per-screen notes come from `notes()`. Layout claims, such as what sits beside what at 1024px, come from the
stylesheet and were not seen rendered. The content hash above was re-run on 2026-11-18 and still prints `5b1cc6954a9d8be1`.

The prototype has a control panel beside the phone. "Today" shows the live site as it is now, and "Proposed" shows the design.
The address fragment is `#<mode>/<page>`, for example `#future/testride`. Opening the file with no fragment starts on the form
page, in Proposed mode, with no request sent and the top image switched off (the v1.8 comment on line 3380 says so).

---

## 1. Screens

### 1.1 Today: the live site with the black top banner (`#today/home`, `#today/article`, `#today/pdp`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Top banner | banner | "Book a test ride at your nearest store or authorised retailer." | n/a | Close button "Close banner" | `.topban`, `data-action="closetop"` |
| Banner button | button | `Book a Test Ride` | n/a | The prototype shows a toast "Today this goes to /find-a-store/test-ride" | `data-action="todaylink"` |
| Chat bubble | button | (icon) | n/a | aria-label "Chat with customer service" | `todaychat` |

*The designer's notes say the banner sits on every page with copy that repeats itself, closing it hides it only until the next
page, the bike page's only store entry is "Find your nearest store", the guide has no test ride prompt, and about 1% of visitors
click the banner. This is the baseline the epic wants to lift to at least 3%. The form, confirmation and email pages are not
reachable in this mode.*

### 1.2 Home page with the sticky test ride tray (`#future/home`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Tray | region | aria-label "Test ride" | n/a | n/a | `.btr-tray` inside `.btr-root` |
| Tray button | link | `Take a test ride` (shown in capitals; nine languages, e.g. es "Prueba una bici", de "Probefahrt machen") | n/a | Links to `/find-a-store/test-ride` on the visitor's regional domain | `.btr-cta`, `data-btr="cta"` |
| Chat button | button | (icon); "Ask a question" beside the icon on tablet and desktop | n/a | aria-label "Ask a question: chat with customer service" | clicks the site's own hidden launcher `protoChat` |
| Minimise control | button | aria-label "Hide the test ride bar" / "Show the test ride bar" | n/a | Four designs selectable in the panel: 1b Chevron icon (default), 2 Handle, 7b Fold icon, 7c Fold animated | `CONFIG.minimizeStyle` |
| Tray colours | setting | Themes 1, 2 (default), 3 | n/a | 1 white with black icon; 2 white with `#002FA7` icon; 3 `#111111` with white text | `CONFIG.ctaTheme` |
| Inline page content | page | Hero "Fold it. Carry it. Ride anywhere.", "The Brompton Lines" rail with Pedal / Electric toggle, "Great reasons to buy online", "Stories" | n/a | Standard footer ("Join our community", About us, Support, "© Brompton Bicycle Retail Limited. 2026") | `pageHome`, `footer()` |

*The tray is the Bloomreach Engage weblayer itself (Bloomreach Engage is the marketing tool that injects banners and pop-ups into
the live site without a code release), mounted inside the phone. Its settings say it always shows on the home page, shows on
articles from 80% scroll depth, is hidden on `/find-a-store/test-ride`, `/schedule-test-ride`, `/cart` and `/checkout`, and is
hidden everywhere else until those pages are agreed (`extraShowPaths` is empty). Notes: chat sits at the tray's left end and the
minimise control on the right. Minimising leaves chat where it was plus a small button to bring the tray back, and the choice
lasts for the browser session (`minimizeMemory: 'session'`). The old top banner slot is removed. The tray lifts the site's cookie
banner 8px above itself when a selector is configured (it is empty in the prototype, and v1.8 draws no cookie banner).*

### 1.3 Tray states after minimising and after a request (`#future/home`, `#future/article`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Minimised, chevron style | button | bike icon and chevron beside chat | n/a | The white tray disappears completely; chat stays exactly where it was | `minimizeStyle: 'chevron-bike'` |
| Minimised, handle style | button | drawer pull at the bottom of the screen | n/a | n/a | `'handle'` |
| Minimised, fold styles | button | bike icon and an arrow; 7c folds an animated bike before sliding (0.88s) and unfolds it after (0.8s) | n/a | n/a | `'fold-bike'`, `'fold-animated'` |
| Sent state | button | `Sent` (es "Enviada", de "Gesendet", …) | n/a | Tapping reopens the confirmation (1.11) | `COPY.requested`; storage key `bt_test_ride` |

*After a request the tray shows "Sent" for `requestWindowDays: 14` (the code comment points at "brief, open question 1"). On phones
the tray stays minimised after a request: chat plus a green tick, and tapping the tick reopens the confirmation. The form sends
the customer back with `?test_ride_requested=<id>`, which opens the confirmation.*

### 1.4 Article page (`#future/article`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Inline card heading | text | `Try one at a store near you` | n/a | n/a | `.inline-cta h3` |
| Inline card body | text | "Book a free test ride at a Brompton store or one of our retail partners near you. Ride as many models as you like." | n/a | n/a | `.inline-cta p` |
| Inline card button | button | `Book a free test ride` | n/a | Opens the form page | `data-go="testride"` |
| Inline card, after a request | card | pill "Request sent", heading "Test ride requested", "[store] will contact you to arrange an appointment.", button `View request` | n/a | n/a | `.inline-cta.booked`, `data-action="details"` |

*Notes: the inline card sits at roughly 50% of the article (between the fourth and fifth sections of the sample guide). The tray
starts minimised (chat and the restore button) and opens by itself at 80% scroll depth, then stays open for that page view;
scrolls in the first 600ms are ignored. A visitor who minimised it on an earlier page keeps it minimised.*

### 1.5 Bike page, C Line 12-speed (`#future/pdp`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Link under Add to cart | button | `Book a free test ride` (bicycle icon) | n/a | Jumps to the test ride block | `data-action="jump"` |
| Existing store link | button | `Find your nearest store` | n/a | n/a | `.aux` |
| Test ride block | card | Same card as the article (1.4) | n/a | Placed above "Reviews & Questions"; opens the form with C Line pre-selected | `section.pdp-cta#testride` |

*Notes: no sticky tray on bike pages; chat stays in the same position on its own. The link under Add to cart is marked "Proposed
addition". Customers who already sent a request see it in the block instead. With "Market has participating stores" switched
off, the link and block are not drawn.*

### 1.6 Request form, phone layout (`#future/testride`; prototype address bar `brompton.com/schedule-test-ride`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Top image | image | Shantell Martin Brompton artwork | off by default | Only drawn when the panel toggle "Remove the form page's top image" is unticked; `noHero: true` in `fresh()` and on a no-fragment open | `.bk-intro .img`, toggle `tNoHero` |
| Heading | h1 | `Try a Brompton` | n/a | n/a | `.bk-intro h1` |
| Intro | text | "Take a spin, see the fold, and get all your questions answered." | n/a | n/a | `.bk-intro p` |
| Already-requested notice | notice | "You've already requested a test ride at [store]." + `View request` | n/a | Only when a request exists | `.bk-notice` |
| Reschedule notice | notice | "Rescheduling your ride on [date] in the [period]. Choose a new time below." | n/a | Only in the reschedule path | `.bk-notice.resched` |
| Models heading | h2 | `Which model(s) do you want to try?` | n/a | Help "Select all that interest you." | `#bkbike`, `.bk-help` |
| No preference card | toggle button | `No preference` | selected by default | "Try a variety of bikes to see what you like best." | `data-bike="Not sure"`, `aria-pressed` |
| Standard card | checkbox group | `Standard`: A Line, C Line, P Line, T Line, G Line | optional | n/a | `bkm-std-0` … `bkm-std-4`, `data-model` |
| Electric card | checkbox group | `Electric`: Electric C Line, Electric P Line, Electric T Line, Electric G Line | optional | n/a | `bkm-elec-0` … `bkm-elec-3`, `data-model` |
| Store heading | h2 | `Select your closest store` | n/a | n/a | `#bkloc` |
| Location line | text + link | "Showing locations near [area]" | n/a | Area is a link (simulated IP lookup, London WC2) | `bknear`, `bkarea`, `data-action="editpc"` |
| Postcode search | input + button | placeholder `Postcode`, button `Search` | n/a | Error "We couldn't find that postcode. Try a central London one, such as SE1 or N1." | `bkpcin` (autocomplete `postal-code`), `data-action="pcgo"`, `bkpcerr` |
| Map | map | aria-label "Map of nearby test ride locations" | n/a | Drag, pinch, double-tap, + and −; scroll-wheel zoom off | `bkmap` |
| Store cards | buttons | name, street and city, "[x.x] mi away"; tick on the selected card | one selected | Four at a time; `Load more stores` adds four more | `bkcards`, `data-store`, `data-action="morestores"` |
| Contact heading | h2 | `Your contact details` | n/a | n/a | `bkriderh` |
| First name | text input | `First Name` | required | none shown; field flashes when empty on Send | `bkfn` / `given-name` |
| Last name | text input | `Last Name` | required | as above | `bkln` / `family-name` |
| Email | email input | `Email` | required | "Did you mean [fix]?" for common domain typos; "Invalid email" | `bkem` / `email`, `bkemmsg` |
| Phone | tel input | `Phone` | required | "Invalid phone number" (7 to 15 digits, optional +); no country code picker | `bkph` / `tel`, `bkphmsg` |
| Message | textarea | `Message (optional)` | optional | Placeholder "Anything the store should know?" | `bkmsg` / `message` |
| Terms | checkbox | "I have read and agree to the test ride terms and conditions." | required | Link opens the terms sheet (1.10); box flashes when unticked on Send | `bkterms`, `data-action="terms"` |
| Marketing | checkbox | "I'd like to receive news and offers from Brompton." | optional | n/a | `bkmkt` |
| Send Request | button | `Send Request` | n/a | Drawn with a disabled look (`tr-disabled-look`) until first name, last name, a valid email, a valid phone and terms are filled, and a store is available | `bksubmit`, `data-action="bksubmit"` |
| Page end | text | `© Brompton 2026` | n/a | Replaces the site footer on this page | `.bk-foot` |

*Pressing Send Request while the button looks disabled still runs: each missing field flashes, the terms box flashes, and the page
scrolls to the first problem; nothing is sent. With everything valid, the request is stored and the customer goes to the
confirmation (1.11). The visible chrome on this page is narrower than elsewhere: the header row keeps the menu button, logo and
flag, the "Search for items" bar is hidden (`.screen.focused .hsearch{display:none}`), the desktop navigation links are drawn only
on the home, article and bike pages, the tray and chat button are hidden (`chatHidePaths` includes this path), and the standard
footer is not drawn (`render()` skips `footer()` for the form, confirmation and email pages).*

*Designer's notes for this page, in order: location comes from the IP address, is used once to sort stores, never stored, with no
permission prompt, and the postcode is tappable. The nearest store is pre-selected and bikes do not change it. Bike choice is
interest only: no bike or store is ever greyed out, and the store confirms models when it calls (`carries()` returns true for
every store). v1.4: a request, not a booking, with no date or time. No tray on this page; it is just the form, ending with Send
Request. Map gestures as above. Bikes default to Any model, or to the model page the customer came from (toggle "Arrived from the
C Line page"). v1.8: models as three cards, and ticking a bike clears No preference while choosing No preference clears every
tick. "Site navigation, search and chat are hidden on this page." Store data comes from a mock catalog standing in for the live
Salesforce to Bloomreach link.*

*Store pins are coloured by tier: a Brompton Junction store (a Brompton-run flagship shop) is navy with a gold ring, retail partners
use another colour. Cards carry no separate store-type label; the Junction name itself contains "Brompton Junction".*

### 1.7 Request form: no test ride store within 300 miles (`#future/testride`, after a postcode search)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Search message | text | "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance." | n/a | "nearest authorized dealer here" links to `https://www.brompton.com/find-a-store`; "contact us" opens chat | `bkpcerr`, `data-action="chat"` |
| Card area | status | `No test ride stores nearby` | n/a | "Search a different postcode to see stores you can visit." | `.bk-empty` in `bkcards` |
| Map | map | greyed, zoomed out two levels | n/a | n/a | `.bk-locwrap.nostores` |
| Desktop summary | text | Store selection "None selected" | n/a | "No stores nearby. Try another postcode." | `bknudge` |

*`STORE_RADIUS_MI=300`. While no store is available, Send Request keeps its disabled look and pressing it moves focus back to the
postcode input. A code comment says "contact us" opens the Salesforce chat on the live site.*

### 1.8 Request form: market with no participating stores (panel toggle "Market has participating stores" off)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Message | text | "Test rides aren't available in this market yet. Find a store to see a Brompton in person." | n/a | Page ends with "© Brompton 2026" | `.bk-copy` |

*Notes: in such a market the tray, the inline card and the bike-page block are hidden and chat keeps its own position.*

### 1.9 Request form, desktop layout (from 1024px, read from the stylesheet only)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Store and map row | layout | cards on the left, map on the right | n/a | Map height runs from the top of the first card to the bottom of the fourth (`--maph`); after Load more the card list keeps its height and scrolls | `.bk-locwrap`, `.bk-cardcell`, `.bk-mapcell` |
| Request summary | aside | `Your test ride request` | n/a | "Bike selection" (No preference or the bikes chosen), "Store selection" (name and address), then "We'll send your details to the store. They'll reach out to arrange an appointment." | `bknudge` |
| Names | layout | First Name and Last Name stay side by side | n/a | Email and Phone share a row | `.bk-row2.keep`, `.bk-row2` |

*This screen was not seen in a browser in this pass. The BS-3901 brief records a browser re-check on 5 Nov 2026 (equal columns, form
capped at 1400px).*

### 1.10 Terms and conditions sheet (from the form's terms link)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Sheet | dialog | `Terms and Conditions` | n/a | Physical-ability and risk paragraph; "Some stores may require a temporary security hold on a credit card to secure the bicycle during your test ride."; "For more information, review our Privacy Policy." | `#sheet`, `bkSheetHTML('terms')` |

### 1.11 Request sent: confirmation sheet (`#future/confirm`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Title | h2 | `Request sent!` (nine languages) | n/a | "[store] will contact you shortly to arrange an appointment. See you soon!" | `btr-sheet-title`, `.btr-lead` |
| Store card | card | store name and address | n/a | n/a | `.btr-card` |
| Bikes card | card | bikes chosen, or "Any model" | n/a | "Availability may vary. Please call to confirm for specific models." or, for Any model, "The store will help you find the right one" | `.btr-card` |
| What to expect | list | `What to expect` | n/a | "The store will contact you to arrange an appointment." / "Bring a photo ID and credit card" / "Some stores require a security hold for high value bikes. Call for details." | `.btr-expect` |
| Primary action | link | `Call store` (`tel:`); on a desktop with mouse and no touch, `Email store` (`mailto:`) when the store has an email | n/a | n/a | `data-btr="call"` / `"email"`, `emailStoreOnDesktop: true` |
| Secondary action | link | `Directions` | n/a | Google Maps directions to the store's coordinates | `data-btr="directions"` |
| Close | button | aria-label "Close" | n/a | Pinned top right | `.btr-sheet-x` |

*Notes: after Send Request the customer returns to the page they came from with this sheet open, up to 80% of the screen and
scrollable. While it is open the tray slides off the bottom and slides back when it closes. On phones the tray then stays
minimised with a green tick that reopens this sheet. The sheet belongs to the Bloomreach tray, not to the form page.*

### 1.12 Customer email (`#future/email`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Header | text | From "Brompton <rides@brompton.com>", subject "Your test ride request" | n/a | n/a | `.mail-from`, `.mail-subj` |
| Hero | text | `Request sent!` | n/a | "[store] will contact you shortly to arrange an appointment." | `.em-hero` |
| Rows | list | Location (name and address), Phone (tappable), Bikes | n/a | n/a | `.em-row` |
| What to expect | list | same three lines as 1.11 | n/a | n/a | `.em-expect` |
| Actions | buttons | `Call store`, `Directions` | n/a | n/a | `.em-acts` |

*Notes: the email is filled from the request and has no date, time or check-in code until the store confirms.*

---

## 2. Changes from the previous version

v1.4 was reachable on 2026-11-18 (HTTP 200, 1,577 lines, title "Test ride visibility v1.4: mobile prototype") and was compared
function by function with v1.8. Intermediate versions are named only in v1.8 code comments (v1.5 tray as a weblayer, v1.6b model
cards, v1.7 two-step model choice and tiered pins); they were not fetched.

| Screen | Element | v1.4 | v1.8 |
| :--- | :--- | :--- | :--- |
| Form | Top image | Always shown (Electric G Line riding photo) | Shantell Martin artwork, switched off by default; new panel toggle "Remove the form page's top image" |
| Form | Intro sentence | "It's a fun way to get all your questions answered! Submit this form and the store will contact you to schedule an appointment." | "Take a spin, see the fold, and get all your questions answered." |
| Form | Model choice | One dropdown field (`bkdd`) with Any model, then pedal and electric columns | Three cards: No preference (selected), Standard and Electric with a tick box per bike |
| Form | Name | One "Name" label with two inputs, placeholders "First name" / "Last name" | Two labelled fields "First Name" and "Last Name" with `name` and autofill attributes, inside a `<form autocomplete="on">` |
| Form | Phone country code | Button `pickcc` beside the phone input, opening a "Country code" sheet | Plain phone input, no picker |
| Form | Message | Absent | Optional textarea `bkmsg`, "Anything the store should know?" |
| Form | No store within 300 miles | Absent | Search message, "No test ride stores nearby" card, greyed map, Send blocked (1.7) |
| Form | Desktop layout | None (mobile-only prototype) | Cards and map side by side from 1024px, plus the "Your test ride request" summary (1.9) |
| Form | Designer note | n/a | Adds the three-card model note; keeps "Site navigation, search and chat are hidden on this page." |
| Home / article | Sticky element | The prototype's own bar: chat button left, "Test Ride a Brompton" with a bike image; no close or minimise | Bloomreach Engage weblayer tray: "Take a test ride" in nine languages, four minimise designs, three colour themes |
| Home | Where the bar shows | Home page "and PLPs", no close button | Home page only; other pages wait for `extraShowPaths` |
| Article | Before 80% scroll | Chat floats on its own, no bar | Tray shows minimised (chat and restore button) |
| After a request | Bar state | "Test ride requested" with a calendar-check icon | "Sent"; on phones minimised with a green tick |
| Confirmation | Where the customer lands | Home page with the confirmation open | The page they came from with the confirmation open; tray slides away while it is open |
| Confirmation | Desktop action | Call store only | Email store on desktop when the store has an email |
| Confirmation | Top icon | Check-mark circle above "Request sent!" | No icon |
| All pages | Cookie banner | Prototype draws a cookie dialog that stacks above the bar | No cookie banner drawn; the tray has an empty `cookieBannerSelector` setting |
| File open | Start screen | Restores the last saved state | No fragment starts fresh on the form page with no top image and no request |

---

## 3. Design vs. acceptance criteria

One row per element where a child story's AC and this prototype differ, or where the design shows something no story owns.
`AC saved` and `Linked on epic` put both on the same newest-edit-wins timeline. `Disposition` is one of:
**Bucket C** (ask the PO, the default), **Leftover** (cite the Jira edit that explicitly excludes it), or **Agrees**.

AC text and save times come from each child's `brief.md` "Requested Behavior (Literal AC)" column; Jira was not re-read for this
file. Where a brief has already filed a row as settled, the note says so, because this inventory only records the difference.
v1.8 was linked on the epic at 2026-10-27 09:19 UTC.

| Story | Element | Jira text says (AC saved at) | Design v1.8 shows (linked at) | Disposition |
| :--- | :--- | :--- | :--- | :--- |
| `BS-3801` | Site navigation, search and chat on the form page | The line "site navigation, search and the chat button are hidden" was removed (2026-10-09 14:14 UK) | Note "Site navigation, search and chat are hidden on this page."; search bar, desktop nav links, tray and chat are not drawn; menu button and logo stay (2026-10-27 09:19) | Leftover (the 9 Oct 14:14 edit removed the hide line) |
| `BS-3801` | Page end | No footer rule; AC1 ends the stacked column on the submit button (2026-10-27 09:21 UTC). Asitha Navaratne, 21 Oct 10:21: "The page will end after the 'Send Request' button". The brief keeps the shared site footer | A small "© Brompton 2026" line in place of the full site footer (2026-10-27 09:19) | Bucket C |
| `BS-3801` | Top image | "show the hero image (standard Bloomreach Hero banner)" (2026-10-27 09:21 UTC) | Top image off by default (`noHero: true`), toggle "Remove the form page's top image" (2026-10-27 09:19) | Bucket C (AC saved two minutes after the link; the BS-3801 brief files this under Bucket A) |
| `BS-3801` | Intro sentence | Example "Submit this form and the store will contact you to schedule an appointment." (2026-10-27 09:21 UTC) | "Take a spin, see the fold, and get all your questions answered." (2026-10-27 09:19) | Bucket C (copy is editable config per BS-3812; the BS-3801 brief files this under Bucket A) |
| `BS-3801` | Section headings | Order "model(s), closest store/Map, contact details" (2026-10-27 09:21 UTC); BS-3812 spec defaults `Models`, `Closest store`, `Your contact details` | "Which model(s) do you want to try?" with help "Select all that interest you.", "Select your closest store", "Your contact details" (2026-10-27 09:19) | Bucket C (third heading agrees) |
| `BS-3801` | Page address | `/find-a-store/test-ride` (2026-10-27 09:21 UTC) | Address bar and page chip show `brompton.com/schedule-test-ride`; the tray's own `formPath` is `/find-a-store/test-ride` and it hides on both paths (2026-10-27 09:19) | Bucket C |
| `BS-3801` | Send Request look | AC1 names a "Submit button" (2026-10-27 09:21 UTC); BS-3804 AC2: Send Request highlights each problem, scrolls to the first, does not send (2026-10-09 16:53 UK) | Button drawn with a disabled look until first name, last name, email, phone and terms are filled; pressing it still highlights and scrolls (2026-10-27 09:19) | Bucket C |
| `BS-3801` | Stacked order | Model(s), closest store/Map, contact details, Submit (2026-10-27 09:21 UTC) | Same order on phones (2026-10-27 09:19) | Agrees |
| `BS-3801` / `BS-3901` | Already-requested and reschedule notices | Not in either story's AC; the feature's out-of-scope list drops remembered state and reschedule | "You've already requested a test ride at [store]." and "Rescheduling your ride on …" notices (2026-10-27 09:19) | Leftover (feature out-of-scope list, Feature Descriptions) |
| `BS-3901` | Desktop summary column | Not in AC: store and map beside each other, other sections stacked (2026-10-27 09:09) | "Your test ride request" summary aside beside the form (2026-10-27 09:19) | Bucket C (the BS-3901 brief files this under Bucket A) |
| `BS-3901` | Store and map row | "closest store and map beside each other … not stacked" (2026-10-27 09:09) | Cards left, map right from 1024px (2026-10-27 09:19) | Agrees |
| `BS-3804` | Phone country code | "Phone with a country code that defaults from the storefront" (2026-10-09 16:53 UK) | Plain phone input, no country code picker; v1.4 had one (2026-10-27 09:19) | Bucket C |
| `BS-3804` | Message field | Not in AC: First name, Last name, Email, Phone, T&Cs, opt-in (2026-10-09 16:53 UK) | Optional "Message" textarea, "Anything the store should know?" (2026-10-27 09:19) | Bucket C |
| `BS-3802` | Default model | "the model field shows 'Any model'" (AC1, 2026-10-09 11:42 UK) | Card "No preference", selected; the confirmation and email still say "Any model" (2026-10-27 09:19) | Bucket C |
| `BS-3802` | Selections shown in a field | "Selections show in the field" (AC3, 2026-10-27 09:25 UK) | No field: three cards with tick boxes; desktop summary lists the bikes (2026-10-27 09:19) | Bucket C |
| `BS-3802` | Stores filtered by model | "the stores returned are only stores that stock those exact models and are flagged as Test Ride" (AC4, 2026-10-22 16:24 UK) | "Bike choice is interest only. No bike or store is ever greyed out"; every store carries every model (2026-10-27 09:19) | Bucket C |
| `BS-3799` | No store within 300 miles | "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" (2026-10-22 16:22) | "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance.", plus a "No test ride stores nearby" card and greyed map (2026-10-27 09:19) | Bucket C |
| `BS-3799` | Market with no participating stores | Scenario struck (2026-11-03 09:44 UTC) | Toggle still draws "Test rides aren't available in this market yet…" and hides tray, card and bike-page block (2026-10-27 09:19) | Leftover (struck 3 Nov 09:44 UTC) |
| `BS-3800` | Junction label | Junction card shows a "Brompton Junction" label (AC3) | No label on the card; Junction shown by pin colour, and the store name contains "Brompton Junction" (2026-10-27 09:19) | Bucket C |
| `BS-3808` | Bar button label | "Test ride a Brompton" (2026-10-09 16:59 UK); BS-3812 default `ctaLabel` "Test ride a Brompton" | "Take a test ride" (2026-10-27 09:19) | Bucket C |
| `BS-3808` | Chat on the form page | "On a bike page or on `/find-a-store/test-ride`, the bar is absent and chat floats in its usual position" (2026-10-09 16:59 UK) | Chat hidden on the form page (`chatHidePaths`); on bike pages chat stays on its own (2026-10-27 09:19) | Bucket C |
| `BS-3809` | Minimised state | "collapses into a small 'Test ride' tab" (2026-10-09 16:34 UK) | Default chevron design: the tray disappears and a bike icon and chevron sit beside chat; three other designs offered (2026-10-27 09:19) | Bucket C |
| `BS-3810` | Article before 80% scroll | "before that point the chat button floats on its own" (AC3, 2026-10-09 16:59 UK) | Tray shows minimised (chat and restore button) before 80% (2026-10-27 09:19) | Bucket C |
| `BS-3810` | Inline card copy | Heading, body and "Test ride a Brompton" button from the VSF config (AC1, 2026-10-09 11:44 UK) | "Try one at a store near you", "Book a free test ride at a Brompton store…", button "Book a free test ride" (2026-10-27 09:19) | Bucket C (copy is editable config per BS-3812) |
| `BS-3811` | Link under Add to cart | "A 'Test ride a Brompton' link shows under Add to cart" (AC1, 2026-10-09 11:44 UK) | Link "Book a free test ride" under Add to cart, marked "Proposed addition" (2026-10-27 09:19) | Bucket C |
| `BS-3811` | Link in the sticky banner | "When the sticky banner appears, a 'Test ride a Brompton' link shows in the banner" (AC2, 2026-10-09 17:04 UK) | "No sticky tray on PDPs" (2026-10-27 09:19) | Bucket C |
| `BS-3811` | Test ride block above Reviews & Questions | Scenario struck (2026-10-21 10:15 UK) | Block still drawn above "Reviews & Questions" and the link jumps to it (2026-10-27 09:19) | Leftover (struck 21 Oct 10:15) |
| `BS-3807` | State after a request | "Close and carry on" scenario struck; no "Test ride requested" state (2026-10-22 16:28 UK) | Tray shows "Sent" for 14 days, minimised with a green tick on phones; inline card shows "Test ride requested" (2026-10-27 09:19) | Leftover (struck 22 Oct 16:28) |
| `BS-3807` | Confirmation content and actions | Return to the page they came from, up to 80%, close top right; Call store / Email store on desktop; Directions (2026-10-09 16:57 UK) | Same (2026-10-27 09:19) | Agrees |
| `BS-3806` | Customer email | From rides@brompton.com, "Request sent!", shop name, address, phone, models or "Any model", What to expect, Call store, Directions (2026-10-09 15:33 UK) | Same (2026-10-27 09:19) | Agrees |
| `BS-3803` | Location source | GeoIP, no prompt removed from AC1 (2026-11-04 09:43 UTC) | IP lookup, no prompt, simulated London WC2 (2026-10-27 09:19) | Decided by developer in grill, 2026-11-26 (D0): criteria win, browser prompt stays |
| `BS-3803` | Postcode box | "enter a postcode and tap Search … the current postcode lookup is used" (AC2, 2026-10-09 14:20 UK) | Plain postcode input, hint "Postcode", Search button (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D3, D3b): keep Places autocomplete and Search, hint `$t('Postcode')` |
| `BS-3803` | Postcode not found | "an error message from the VSF config is shown" (AC3, 2026-10-09 14:20 UK) | "We couldn't find that postcode. Try a central London one, such as SE1 or N1." (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D2a): sheet v1.9 row 25 wording as a `$t` key (deviation V1) |
| `BS-3803` | Card distance | "name, address and distance" (AC4, 2026-10-09 14:20 UK) | "[x.x] mi away" (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D2b-1): Randem `distanceText` unchanged |
| `BS-3803` | Selected card and pins | "highlighted in the list and on the map" (AC5, 2026-10-09 14:20 UK) | Selected card `#F5F5F5`, black border, blue tick; pins coloured by tier (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D6, D4): model selector selected look (2px), Find a Store pin images |
| `BS-3803` | Map label | No AC | aria-label "Map of nearby test ride locations" (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D2b-2): no aria-label, as Find a Store |
| `BS-3803` | No store within 300 miles (BS-3799 scenario 5, delivered here) | BS-3799 AC sentence, no link (2026-10-22 16:22 UK) | Section 1.7 sentence with dealer link and chat link, empty card, grey map, Send greyed, summary (2026-10-27 09:19) | Decided by developer in grill, 2026-12-02 (D5, D5a): build sentence, links, card and map treatment with prototype wording (deviation V2); Send and summary belong to BS-3804 and BS-3901 |
