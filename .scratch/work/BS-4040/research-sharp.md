# BS-4040 — sharp 0.30.7 → 0.35.x: blast radius and risk

> Gathered 2026-12-02 for grill decision D2 by two read-only Sonnet subagents plus direct checks. `brompton-vsf` `origin/dev` @ `d685695f`; local `node_modules`: @nuxt/image 0.7.2, ipx 0.9.11, sharp 0.30.7. Sources: sharp changelogs v0.31.0–v0.35.6 (`lovell/sharp`), npm metadata for sharp 0.35.5, the sharp 0.35.5 tarball source, Yarn 1.22.22 `lib/cli.js`. Nothing was installed or run against the storefront.

## How sharp is reached

- `@nuxt/image` is in `modules` (`nuxt.config.js:116`) with no `image:` block, so the provider is ipx and `/_ipx` is mounted as public server middleware in production (`@nuxt/image/dist/module.cjs:99-140`). The Alokai image keeps devDependencies: `.vuestorefrontcloud/docker/Dockerfile:1` `FROM node:22`, `:168` `yarn install --update-checksums --network-concurrency 1 && yarn build` (no `--ignore-optional`, `--omit=optional` or `--production`).
- ipx loads sharp lazily per request: `await import('sharp').then((r) => r.default || r)` (`ipx/dist/shared/ipx.72b0591f.mjs:453`). A broken sharp never fails boot or server rendering; only image requests fail.
- Absolute URLs bypass `/_ipx` because `domains` is empty (`@nuxt/image/dist/runtime/image.js:84-99`). SVGs without a `format` are returned raw and never touch sharp (ipx `:456`). Every raster file goes through sharp, even with no modifiers (decode, `toFormat`, re-encode; JPEG progressive).
- @nuxt/image 0.7.2 only ever emits `f`, `fit`, `w`, `h`, `s`, `q`, `b`. The app passes only `width`/`height`, on the two CountrySelector images.

## What goes through sharp (blast radius)

| Image | Where | File | Pixels / size |
| :--- | :--- | :--- | :--- |
| Market flag, 24×24 | `CountrySelector.vue:11` in `Header.vue:38`, so every page, all 11 storefronts | `static/icons/flags/<market>.webp` (11 files) | ~7 KB each |
| 404 hero | `layouts/error.vue:3,10`, on 404 only | `static/404.jpg`, `static/404-mobile.jpg` | 1921×847 (1.0 MB), 750×750 (468 KB) |
| Registered bike photo | `BikeCard.vue:3`, `UnregisterConfirmationPopup.vue:13`, `MyRegisteredBikes.vue:12` (My Account) | `static/registered-bike.jpg` | 8256×6192, 40 MB (under the 268 MP `limitInputPixels` default) |

- **Not affected**: every product image (BigCommerce URLs, `composables/useProduct/helpers/index.ts:334-345`) and every Bloomreach CMS image (`helpers/getImageUrlFromBR.ts:9-31`); the storefront SVGs in the country dropdown and `error/error.svg`.
- **Unknown**: menu thumbnails (`HeaderMenu.vue:72,105,129`, from a free-text Bloomreach parameter), `BikeRegistration.vue:5` and the product size guide (`Product.vue:438,443`) would go through sharp only if an editor typed a relative path instead of a full URL. Live CMS data was not checked.
- **Failure mode**: ipx answers `500 IPX Error` with no fallback (ipx `:548-561`). Customers would see a missing flag in the header on every page, a missing 404 image and a missing bike photo in My Account. Page HTML, checkout, product and CMS images keep working.
- **Caching**: successful `/_ipx` responses carry `Cache-Control: max-age=300, public, s-maxage=300` plus ETag (ipx `:409,531-532`); errors carry none. Whether Alokai's edge honours `s-maxage` is not visible from the repo.
- **Tests**: Jest stubs `NuxtImg` globally (`jest.setup.js:19`), and the Playwright specs only check visibility, with no `/_ipx` status assertion. No automated test would catch a broken sharp; only a runtime smoke does.

## Library changes 0.30.7 → 0.35.5 against ipx's calls

| Change | ipx call | Effect for us |
| :--- | :--- | :--- |
| 0.33.0: `trim` needs an options object | `trim(number)` | `/_ipx/trim_5/...` now returns 500. We never generate it. |
| 0.35.0: old `sharpen(sigma, flat, jagged)` form removed | `sharpen(numbers)` | Numbers ignored, default sharpen runs. Never generated. |
| 0.31.0: flip/flop before rotate | ipx already orders them that way | None. |
| 0.35.0: AVIF tuning changed | `toFormat('avif')` | Never generated. |
| 0.34.0: GIF output defaults to no-loop | GIF | No GIFs in group A. |
| 0.35.0: `limitInputChannels` 5 | constructor | Only >5-channel images. |
| libvips 8.13 → 8.18 | every encode | JPEG and WebP bytes differ slightly. No visible change expected. |
| 0.35.0: install script removed; prebuilt `@img/sharp-*` optional packages | install | No download at install time. prebuild-install and tar-fs 2.1.1 leave the lock. |

Unchanged: `resize` signature and fits, default lanczos3 kernel, JPEG quality and progressive, metadata stripped by default, `failOn: 'warning'`, `limitInputPixels` 268402689, cache 50 MB, concurrency 1 on glibc without `MALLOC_ARENA_MAX`. `Sharp(buffer, { animated })` and the mutable `.options` ipx writes to still work (`dist/constructor.cjs:224-236`). The ESM default export matches ipx's `r.default || r`. Node floor `>=20.9.0` (we run 22).

## Install and binary

- Yarn 1 checks only `os` and `cpu`, not `libc`. On Debian x64 it installs both the glibc and musl Linux packages (≈20 MB extra disk); sharp picks the right one at runtime through `detect-libc`.
- Yarn 1 writes every optional dependency into `yarn.lock` regardless of host. So a lock written on Windows should still list `@img/sharp-linux-x64`; this was reasoned from Yarn 1 behaviour, not tested.
- The Linux prebuilt needs glibc ≥ 2.28 (bookworm has 2.36) and an x86-64-v2 CPU (SSE4.2). The Alokai build host CPU is not visible.
- sharp 0.33.0–0.33.4 broke under Yarn 1 through strict `engines`; 0.33.5 fixed it, and 0.35.5's `engines` `>=20.9.0` passes on Node 22.

## 0.35.5 vs 0.35.6

- [sharp issue 4644](https://github.com/lovell/sharp/issues/4644): the zlib-ng in 0.35.x prebuilds rejects some valid PNGs ("vipspng: libpng read error"). This is on ipx's decode path. Fixed in 0.35.6 (closed 2026-11-28). Our known `/_ipx` images are WebP and JPEG; `static/` holds three PNGs (`icon.png`, `logo.png`, `icons/google-play-badge.png`) that no `<nuxt-img>` uses, and the unknown CMS images could be PNG.
- 0.35.6's memory-leak fixes are on paths ipx does not use (`toUint8Array`, extending animated images, file re-open, ICC retention errors).
- osv.dev lists no advisory against 0.35.5 or 0.35.6.

## Line-by-line audit: ipx 0.9.11 with sharp 0.35.6 (grill D3)

Source-level only (ipx `dist/shared/ipx.72b0591f.mjs`, sharp 0.30.7 `lib/*.js`, sharp 0.35.6 `dist/*.mjs` from jsDelivr, changelogs 0.31.0–0.35.6). Native libvips behaviour was not run.

- **Argument types are not a hidden break.** ipx turns URL values into numbers or booleans with `destr` (`ipx.72b0591f.mjs:159`) before calling sharp, and sharp's validators treat types the same in 0.30.7 and 0.35.6.
- **What the app generates is unchanged in API**: `<nuxt-img>` here only produces `w_`, `h_` and `s_WxH` (no `modifiers`, `format`, `quality`, `fit` or `background` props anywhere). Those reach the loader (`:453`), the constructor with `{ animated }` (`:454`), the no-op `Object.assign(sharp.options, {})` (`:455`), `resize` (`:227,233,239`) and `toBuffer` (`:471`), all identical in API. Pixels and bytes differ slightly (libvips 8.12 → 8.18).
- **Modifiers that change, none generated by the app**:

| Modifier | 0.35.6 behaviour | Customer effect |
| :--- | :--- | :--- |
| `trim_N` (`:261`) | throws "Expected object for trim", so 500 | only a hand-typed URL |
| `sharpen_N` (`:311`) | numbers ignored, mild default sharpen runs | only a hand-typed URL |
| `tint_<digits>` (`:371`) | throws; valid colours render differently | only a hand-typed URL |
| `flip`/`flop` with `rotate` (`:291-305`) | flip now applied before rotate | only a hand-typed URL |
| `normalize` (`:349`), `f_avif`, GIF, SVG rasterising | output differs, no error | not generated |
| `modulate` (`:361`) | throws in both versions (an ipx bug) | unchanged |

- **Load-time requirements** (unverified until a real build): sharp's ESM entry imports its `package.json` with import attributes (fine on Node 22), the Linux prebuilt needs glibc ≥ 2.28 and an x86-64-v2 CPU, and the `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` packages must be installed.

## Mitigation options evaluated (grill D3)

| Option | Verdict |
| :--- | :--- |
| Pin a newer ipx | Rejected. ipx 1.x (sharp ^0.32) keeps the same `trim(number)` call; ipx 2.x+ drops `createIPXMiddleware`, which `@nuxt/image` 0.7.2 calls (`module.cjs:99-140`). No ipx release has both the old API and sharp ≥ 0.33. |
| Newer `@nuxt/image` 0.x | Does not exist: 0.7.2 is the last Nuxt 2 release; 1.x and `@nuxt/image-edge` are Nuxt 3. |
| Patch ipx with `patch-package` | Possible (fix `trim` and `sharpen` call shapes), but adds a new dependency, a `postinstall` script and a patch file that must survive the Alokai build. Only worth it if someone needs those modifiers. |
| Modifier allow-list in front of `/_ipx` | A ~25-line path-less `serverMiddleware` that returns 400 unless every modifier is one of `f, fit, w, h, s, q, b`, and caps `w`/`h`. Config `serverMiddleware` runs before the ipx middleware the module pushes. Trap: registering it with `path: '/_ipx'` makes `@nuxt/image` think the user mounted ipx (`module.cjs:107`) and skip mounting it, breaking every image. Touches `nuxt.config.js` (DevOps-shared) and a new file plus a spec. Also limits resource abuse (oversized resizes). |
| `image.ipx.sharp` options | Can set constructor options such as `limitInputPixels`; does nothing for the changed modifiers. |
| Pin only | Fixes the advisories; changed modifiers return 500 or differ only for hand-typed URLs. |

## The 40 MB registered-bike photo (pre-existing, not caused by this ticket)

- Added once in `6b355f27` (2023-07-28, Bernes Hodzic, "MAR-675 Show registered bikes in My Account for customers (#662)") and never changed. It is a camera original exported from Capture One and Photoshop (EXIF and Adobe markers in the file header), 8256×6192 pixels, 40,095,721 bytes.
- Shown only to signed-in customers in My Account: once per registered bike in `BikeCard.vue:3-8` (listed by `MyRegisteredBikes.vue:5-9`), once on the "register a bike" card (`MyRegisteredBikes.vue:12-17`), and in the unregister popup (`UnregisterConfirmationPopup.vue:13-18`, mounted by `pages/MyAccount.vue:52`). All three use `loading="lazy"` and pass no `width` or `height`.
- CSS displays it 200 px wide (`BikeCard.scss:11-13` and `MyRegisteredBikes.scss:11-13`, `--brom-spacer-5xl: 12.5rem` at `assets/styles/variables/_layout.scss:13`; the popup uses `width: auto`).
- With no size passed, `<nuxt-img>` requests `/_ipx/_/registered-bike.jpg`: ipx decodes all 51 megapixels (roughly 150 MB of raw pixels in server memory) and re-encodes a full-size progressive JPEG, which the browser downloads to draw at 200 px. The re-encoded size was not measured. ipx keeps no server cache; responses carry `max-age=300` and an ETag, so a browser re-requests after five minutes.
- Effect: slow My Account bike pages and heavy mobile downloads for those customers, and a CPU and memory spike on the storefront server per request. `/_ipx` is public, so anyone can request the URL repeatedly. sharp 0.30.7 does the same today; the bump neither causes nor fixes it.
- Fix outside BS-4040: replace the file with a resized export (about 400 px wide for 2× screens), or pass `width="200"` to the three `<nuxt-img>` tags so ipx resizes it.

## Verdict

Low risk for the images we generate, provided the native binary loads in the Alokai image. The realistic failure is a binary that does not load, which breaks the header flag on every page of every market but nothing else. The checks that prove it: lock diff lists the `@img/sharp-linux-x64` entries; `yarn build` and `yarn start` on Node 22; `curl` of `/_ipx/s_24x24/icons/flags/germany.webp`, `/_ipx/_/404.jpg` and `/_ipx/_/registered-bike.jpg` returns 200 with the right type and no sharp error in the log; and a UAT deploy check of the header flag on Linux before production.
