# BS-4038 gate 6 results (2026-12-10)

Run from the worktree brompton-vsf-bs4038 with `yarn dev` (Nuxt on 3000, upgraded middleware on 8181), the dev .env copied in temporarily and deleted afterwards. express 4.18.2, body-parser 1.20.9, path-to-regexp 0.1.13, proxy-addr 2.0.8.

| Key | Loads | Home | Store finder | Product + cart | Checkout start |
| --- | --- | --- | --- | --- | --- |
| GB | en-GB | loads | page loads, London search returned no stores | brake pads added, 25.00 | /checkout-login guest form, order summary |
| DE | de-DE | loads (CMS content English, dollar prices) | page loads in German | lighting set added, subtotal 40.04 | German guest checkout, 2 items |

Notes:
- The first DE attempt ran on GB because the .env value overrode the shell variable. It was discarded; the temporary .env copy was edited to DE and the server restarted, and the page was confirmed as lang=de before any check.
- Not run: real login, wrong-password login (credentials would reach the dev identity service), payment step, any form submit.
- Middleware log: no errors on either run. Nuxt log: sharp native binary missing (my --ignore-scripts install) and one S3 hreflang 403, neither related to express.
- Left behind: a guest cart on the dev BigCommerce store (brake pads, lighting set).
- Baseline storefront was not run, so "no new errors" is judged from the logs and the known causes above, not from a side by side comparison.
