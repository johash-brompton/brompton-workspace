# Alokai agreement: clause 2.2 (partial)

Transcribed from a screenshot that Yasas shared on 28 Oct 2026. It is the **only** part of the agreement the delivery team has seen.

- The screenshot ends after (d) with "or", so at least one more restriction follows.
- The definitions, licence grant, term/termination and IP sections are **not** available. See `../01-arb/alokai-contract-questions.md`, section A.

> **2.2** Customer and Contractor shall not, nor permit, authorize, or allow any third party, to carry out any one or more of the following:
>
> **(a)** rent, lease, lend, sell, license, sublicense, assign, distribute, publish, transfer, or otherwise make available the Proprietary VSF Platform; or include any of the Proprietary VSF Platform in a service bureau or outsourcing offering;
>
> **(b)** alter, remove, disable, or suppress the display of any copyright, trademark, trade name, logo, or trade dress included as part of the Proprietary VSF Platform;
>
> **(c)** use the Proprietary VSF Platform in any manner or for any purpose that infringes, misappropriates, or otherwise violates any intellectual property right or other right of any person, or that violates any applicable law;
>
> **(d)** reverse engineer, disassemble, decompile, decode, adapt, or otherwise attempt to derive or gain access to any software component of the Proprietary Software that is in Object Code form, in whole or in part; or
>
> *[… continues, not visible]*

## Initial reading (not legal advice)

| Clause | Relevance |
|---|---|
| (a) | Self-hosting for Brompton's own use isn't distribution. Confirm with legal that an agency or MSP operating it for Brompton isn't an "outsourcing offering" (Q23). |
| (b) | Don't strip Alokai notices from theme-derived code that is kept (`LICENSE`, `package.json` licence, `generator` meta tag) (Q18). |
| (d) | `@vsf-enterprise/bigcommerce-api` ships only compiled JS bundles, so it is likely "Object Code". **Copying or adapting it is out; a clean-room rewrite from BigCommerce docs is the safe route.** The Jan 2026 reading of the package, and the Oct 2026 black-box comparison, need a legal view (Q20, Q21). |
| "Contractor" | The restrictions also bind the agency. |

The VSFEL extract in `brompton-vsf/LICENSE` is a different document: an extract from the Cloud General Terms. It says:
- 2.1.2: use "during the term of the Agreement"; "The Customer shall not receive any right to the object code or source code of the Software";
- 2.2: the open-source SDKs are governed by their own OSS licences, which take precedence.
