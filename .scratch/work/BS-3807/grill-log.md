# BS-3807 — Grill Log

> **Ticket**: [BS-3807](https://brompton.atlassian.net/browse/BS-3807) | **Started**: 2026-12-07, by unattended /sync-ticket

## Open decisions

None.

## Pending (no developer present)

- **P1 (superseded, 9 Dec 2026)**: The `confirmationBody` helper question no longer applies. The 9 Dec acceptance criteria drop the store name from the modal, so there is no `{store_name}` to fill. The spec has no helper. P2 covers where the copy lives.
- **P2 (config field for the copy, 9 Dec 2026)**: The new criterion says the copy is edited "via the VSF config file". BS-3812 C6 lists `confirmBodyHeading` and `whatToExpectItems` for this story and says the heading and body are `$t` keys here (manifest `acDeviations` V1). Asitha Navaratne's Jira Technical Analysis proposes one new RTE field, `confirmationModalContent`. Choice: add that field to BS-3812's catalogue and BS-3801's loader, or keep the `$t` keys of V1. Recommended: add `confirmationModalContent` as one sanitized HTML field with an English code fallback, because the criteria name the VSF config, and then edit BS-3812's C6 row so it stops naming `confirmBodyHeading` and `whatToExpectItems` for this story. Nothing is settled here. The spec builds against the working name with an inline fallback, and BS-3812's row is not edited.
- **P3 (modal component, 9 Dec 2026)**: Asitha's Technical Analysis proposes a new reusable `BottomModal` atom on `SfModal`. The spec uses `SfBottomModal`, which the country picker already uses. Choice: reuse `SfBottomModal` with the cross at every width, or add the atom. Recommended: reuse `SfBottomModal`, because it exists, and add an atom only when a second story needs one. Nothing is settled here.
- **P4 (design image against the criteria, 9 Dec 2026)**: David Tidy attached `Test Ride confirmation modal.jpg` (attachment 1020514) on 8 Dec 2026. The sync run could not open the image, and prototype v1.8 shows a richer sheet (shop name, address, models, Call, Email, and Directions). The criteria ask for a modal that says the store will be in touch soon, an X, and config copy, and David's comment says the modal has no link to the store name. Choice: build what the criteria say, or add anything the image shows beyond them. Recommended: the criteria win, so the modal has the config copy and the X only. The developer should open the image and note any element it adds. Nothing is settled here.
