# BS-3813 — copy-ready Jira comment: dependencies for full testing (2026-12-07)

Checked against `brompton-vsf` `origin/dev` @ `b2e37646`. Paste by hand; agents do not write to Jira.

---

**Testing dependencies**

Phase 1 is on dev: clicking Book a Test Ride on a shop page pushes `test_ride_cta_click` (confirmed on uk-dev). The other events need these stories merged first:

- **BS-3808** (sticky bar): bar clicks and `test_ride_bar_impression`
- **BS-3809** (minimise bar): `test_ride_bar_action`
- **BS-3810** (article card): `article_card` clicks
- **BS-3811** (PDP link): `pdp_link` clicks
- **BS-3805 + BS-3807** (store email, Request sent panel): `test_ride_request_submitted`

GTM tags and triggers for the new events also need setting up before they show in reports.
