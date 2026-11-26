# Questions on the Alokai agreement

*For the ARB on 20 Nov 2026. The team has seen only clause 2.2 (a)–(d) of the agreement; its text is in `../context/alokai-agreement-clause-2.2.md`.*

**Who should answer:**
- **[L]** internal legal (from the full contract);
- **[P]** procurement / contract owner;
- **[A]** ask Alokai in writing.

Questions marked ⏰ are time-critical.

---

## A. Documents we need first

1. **[P]** The **complete signed agreement**: order form(s), General Terms, any SOW or DPA, and all amendments. In particular:
   - the definitions section;
   - the licence grant (§2.1 or equivalent);
   - all of §2.2, which continues after (d) with "or …";
   - term / renewal / termination;
   - the effects of termination;
   - IP ownership;
   - confidentiality.
2. **[P]** **The agency contract(s)** for the storefront build and maintenance (the initial commit is by "e2x"; `brompton-integrations` mentions Apply Digital). We need the IP assignment of work done for Brompton.
3. **[P]** Who is the **"Contractor"** referred to in §2.2, and are they a party to the agreement?

## B. Term, renewal and exit ⏰

4. **[P] ⏰** Current term end date: assumed 31 Mar 2027 (Apr 2026–Mar 2027 at £32k). Is that correct?
5. **[P] ⏰** **Notice period and auto-renewal.** What is the latest date notice can be given to avoid renewal for 2027/28? Has that date already passed?
6. **[L]** Can the agreement be terminated early, or moved to monthly / shorter terms? At what cost?
7. **[A]** Would Alokai offer a **short extension** (e.g. 3–6 months) or a **hosting-free licence** (theme and integration licence only, no Cloud) at a reduced price, to bridge a migration?

## C. Definitions and scope: what is "Proprietary"?

8. **[L]** How are "Proprietary VSF Platform", "Proprietary Software", "Object Code" and "Open Source Software" defined?
9. **[L]** Is the **enterprise BigCommerce theme** (`@vsf-enterprise/bigcommerce-theme`, delivered as **source code** in Oct 2022 and since modified by Brompton/agency) part of the "Proprietary VSF Platform"?
10. **[L]** Is the compiled JavaScript in `@vsf-enterprise/bigcommerce-api` (shipped as bundled `.js` plus `.d.ts`, no original source) treated as "Object Code" for the purposes of 2.2(d)?
11. **[L]** Are `@vue-storefront/middleware` 4.x, `@vue-storefront/nuxt` 2.8, `cache` and `http-cache` (all MIT on public npm) treated as **Open Source Software outside the agreement**? The VSFEL extract in the repo (§2.2 "SDKs and other Software") suggests open-source terms take precedence.
12. **[L]** `@vue-storefront/core` 2.8.0 has **no licence field** on npm (the repo was MIT at the time). Does the agreement cover it?

## D. Rights during the term

13. **[L]** Does the grant allow running enterprise packages **outside Alokai Cloud** during the term? This matters for a parallel run, or staging on Azure, before cut-over.
14. **[L]** Does the grant allow modification of the theme code? It has been heavily modified since 2022. About 54% of the theme's original 27k code lines remain, roughly half of them in tests.

## E. Rights after termination (the ARB's deciding question) ⏰

15. **[L] ⏰** After termination, may Brompton **continue to use, modify and host** code that originated from the enterprise theme? The relevant code is ~6.9k production lines in ~123 files (see the addendum).
16. **[L]** Is there an obligation to **return or destroy** enterprise code or packages at termination? What is the deadline, and what is the scope (repos, history, backups, CI caches, images)?
17. **[L]** Who owns **Brompton's customisations** built on top of the theme: Brompton, the agency or Alokai? Is any part a "derivative work" under the agreement?
18. **[L]** Does 2.2(b) (don't remove Alokai notices) require keeping `LICENSE` (VSFEL), the `package.json` licence field, or the `generator: Vue Storefront 2` meta tag while theme-derived code remains in use?

## F. Clean-room rewrite and §2.2(d)

19. **[L]** Is an **independent reimplementation** of the BigCommerce integration from BigCommerce's public API documentation permitted? We understand nothing in 2.2(a)–(d) forbids building against BigCommerce directly.
20. **[L]** **Exposure from past reading.** In Jan 2026 the `@vsf-enterprise/bigcommerce-api` package code was read and analysed (including via an AI assistant) to estimate the work. What is the exposure under "reverse engineer … decode … or otherwise attempt to derive", and what clean-room measures does legal require?
    - For example: separate implementers who haven't seen the code;
    - a written provenance log;
    - a review step.
21. **[L]** **Black-box comparison.** Is it permissible to call the enterprise package with test requests and compare its responses with the in-house implementation (behavioural testing, no code inspection)? This was done once on 28 Oct 2026 against the BigCommerce sandbox. It is paused pending this answer.
22. **[L]** Do these restrictions bind our **agency/contractor** too ("Customer and Contractor shall not …")? If so, does their involvement in a rewrite need extra controls?
23. **[L]** Does 2.2(a) ("… service bureau or outsourcing offering") restrict a third party (agency or MSP) from **hosting or operating** the self-hosted storefront for Brompton?

## G. Exit: data, infrastructure and security

24. **[A]** Confirm **deletion** of Brompton's container images in `registry.vuestorefront.cloud`. They contain production secrets as image environment variables. Also confirm deletion of any logs, backups or monitoring data, and provide written confirmation.
25. **[A]** **Revocation** of Brompton's access to `registrynpm.storefrontcloud.io` and the farmer deploy API, and the timing of it. The registry credentials will be rotated or removed at our end.
26. **[A]** What Alokai-managed infrastructure needs **hand-over**:
    - custom domains and TLS certificates;
    - CDN / WAF configuration and cache rules;
    - DNS records pointing at `*.storefrontcloud.io`;
    - New Relic or other monitoring;
    - any IP allow-lists registered with third parties (BigCommerce, Adyen, Salesforce, etc.).
27. **[A]** Will Alokai support a cut-over window (e.g. both platforms live for 2–4 weeks) at no extra cost?

## H. Open-source licence points (public information to confirm)

28. **[L]** Alokai's Sep 2024 licensing FAQ says projects in production under the old licence "can continue to operate under the original terms", **and** that there "could be fees for certain commercial uses" under the new licence. Confirm that pinning `@vue-storefront/middleware` to **4.x (MIT)** carries no fees or obligations for Brompton, and that we won't adopt 5.4+ (BSD-3).
29. **[L]** Any attribution or notice obligations for MIT/BSD components we keep.

---

### Suggested wording for the request to Alokai

> We are reviewing our options at the end of the current term. Please confirm in writing:
> (1) the term end date and notice deadline;
> (2) whether a licence-only / reduced-scope arrangement without Cloud hosting is available;
> (3) Brompton's rights to continue using the storefront code delivered to us (the BigCommerce theme as modified since 2022) after termination;
> (4) the exit process for our container images, registry access and Alokai-managed domains/CDN configuration.

*Have legal review the wording before it is sent.*
