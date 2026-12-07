# BS-3813 — dataLayer capture on deployed dev (2026-12-07)

Requested by Udana Rathnayaka ("can we see the events from the datachecker").

- **Page:** `https://uk-dev.brompton.com/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31` (UK, Covent Garden)
- **Action:** one click on **Book a Test Ride** in the shop panel. The form opened; nothing was submitted.
- **GTM:** container loaded (`window.google_tag_manager` present). `dataLayer` held 11 entries before the click and 13 after.

## Entries pushed by the click

```json
[
  {
    "event": "cta_click",
    "click_name": "book test ride"
  },
  {
    "event": "test_ride_cta_click",
    "source": "store_finder",
    "page_type": "store_finder",
    "storefront": "United Kingdom"
  }
]
```

The existing `cta_click` push still fires unchanged, and the new `test_ride_cta_click` from BS-3813 phase 1 fires right after it. The new event carries only `source`, `page_type` and `storefront`, with no personal data.

Screenshot after the click: `dev-click-capture.jpg` (the form is open beside the map).

`dev-datalayer-click.jpg` is the one to share. It was taken after a fresh reload, with a small viewer added to the page in the agent's browser only. The viewer wraps `dataLayer.push` and lists each non-`gtm.*` push as it happens, so the panel shows the real live entries, not a mock-up.

## Not covered

- `test_ride_bar_impression`, `test_ride_bar_action` and `test_ride_request_submitted` are built but not yet wired; they wait on BS-3805, 3807, 3808, 3809, 3810 and 3811 (phase 2).
- The GTM container has no tags or triggers for the new event names yet, so nothing reaches reports until the analytics owner maps them.
- Only the UK storefront was checked.
