<!--
Design inventory: one file per epic per prototype version, shared by every child story.
Path: .scratch/work/<EPIC-ID>/design-inventory-v<version>.md (a standalone story with its own prototype uses its own folder).
Written by /refine-story Step 1b the first time any child of the epic is refined against this version; later children reuse it
and only append rows to section 3 for their own stories. A new version gets a new file; the old one stays as history.
The header line with `Content hash` is read by `node scripts/check-prototype.mjs ack <TICKET-ID>`: keep the hash exactly as
`node scripts/check-prototype.mjs hash <url>` printed it.
-->
# `<EPIC-ID>` Design Inventory: prototype v`<version>`

> **Prototype**: v`<version>` | **URL**: `<url without #fragment>` | **Content hash**: `<16 hex chars from check-prototype hash>`
> **Linked on epic**: `<YYYY-MM-DD HH:MM UTC from the Feature Descriptions changelog>` | **Replaces**: v`<older version>` (`<how Jira marks it, e.g. "DO NOT USE">`)
> **Read on**: `YYYY-MM-DD` | **How read**: opened in a browser and clicked through every screen; the HTML was also fetched for ids and copy

The prototype is indicative: the PO's rough guide to layout, order and flow, not a finished design. The acceptance criteria are the
requirement and what QA tests (`.cursor/rules/02-ba-triage-discipline.mdc`). This file records what the design shows and decides nothing:
section 3 lists each difference from the AC, and the developer settles each one in the grill (`/grill-ticket` section 3a).

---

## 1. Screens

One subsection per screen or state, in the order a customer meets them. Write the route or fragment that opens it.

### 1.1 `<Screen name>` (`#<fragment>`)

| Element | Kind | Label as shown | Required or optional | Visible copy (placeholder, help, error) | HTML id / name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `<Message>` | textarea | `Message (optional)` | optional | Placeholder "Anything the store should know?" | `bkmsg` / `message` |

*Behaviour on this screen that is not a field (what a button does, what appears after a choice, notes the prototype itself carries).*

---

## 2. Changes from the previous version

| Screen | Element | v`<old>` | v`<new>` |
| :--- | :--- | :--- | :--- |
| `<Contact form>` | Phone country code | Button `pickcc` beside the phone input | Plain phone input, no picker |

---

## 3. Differences to discuss with the developer

One row per element where a child story's AC and this prototype differ, or where the design shows something no story owns.
Each row is one grill decision; Bloomreach-driven copy (headings, intros, button labels, help lines) is one grouped row per story,
because editors set that copy per market and the code only needs a UK English fallback. `Recommended` is "AC wins" unless the AC is
silent. `Disposition` starts as **Discuss** and the grill sets it to **AC wins**, **Build as indicative**, **Leave out**,
**Routed to Product** (only when the developer says so), or **Agrees**.

| Story | Element | Jira text says (AC saved at) | Design v`<version>` shows (linked at) | Recommended | Disposition |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `<BS-XXXX>` | `<Phone>` | `<"starts with the storefront code" (2026-10-09 16:53)>` | `<plain input, no code picker (2026-10-27 09:19)>` | AC wins | `<Discuss, or AC wins (developer, YYYY-MM-DD)>` |
