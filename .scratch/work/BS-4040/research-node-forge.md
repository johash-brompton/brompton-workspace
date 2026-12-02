# BS-4040 — node-forge 1.3.1 → 1.4.4: what changes for brompton-vsf

> Gathered 2026-12-02 by two read-only subagents for grill decision D1. `brompton-vsf` `origin/dev` @ `d685695f`; `node_modules` matches that lock (node-forge 1.3.1, selfsigned 2.4.1, listhen 0.2.15, ipx 0.9.11). Sources: [CHANGELOG.md](https://github.com/digitalbazaar/forge/blob/main/CHANGELOG.md), [compare v1.3.1...v1.4.4](https://github.com/digitalbazaar/forge/compare/v1.3.1...v1.4.4) (119 commits, 64 files), npm metadata. No code was run.

## Who loads node-forge in our tree

- Only `selfsigned` (`node_modules/selfsigned/index.js:1`, range `node-forge ^1` at `selfsigned/package.json:34-36`). No other package in `node_modules` requires it; `@types/node-forge` is types only.
- `selfsigned` is loaded lazily by `listhen` (`listhen/dist/index.cjs:419`, inside `getSelfSignedCert`), and only when `listen()` is called with `https: true` and no certificate (`index.cjs:354`).
- `listhen` is loaded only by the ipx command-line tool (`ipx/dist/cli.cjs:4,25`), which has no HTTPS option. The ipx library entry (`dist/index.cjs`, `index.mjs`) never imports listhen.
- App source, package.json scripts (`build`, `dev`, `start`), `nuxt.config.js` (`server` has no https), Alokai Dockerfiles and GitHub workflows: no reference to node-forge, selfsigned, listhen or the ipx CLI.
- Result: production runtime, `yarn build`, local `yarn dev` and CI never execute node-forge code. It sits on disk only.

## What selfsigned would call (if anything ever ran it)

`pki.rsa.generateKeyPair`, `pki.createCertificate`, `setSubject`/`setIssuer`/`setExtensions`, `cert.sign` with `md.sha256`/`sha1`, `random.getBytesSync`, `privateKeyToPem`/`publicKeyToPem`/`certificateToPem`, `asn1.toDer`, and on optional branches `pkcs7.createSignedData` and `verifyCertificateChain` (`selfsigned/index.js:20-204`).

## What changed 1.3.1 → 1.4.4

- **Package shape unchanged**: same `main` (`lib/index.js`), no `exports`, same `engines` (`>= 6.13.0`), no dependencies. `lib/pki.js`, `lib/md*.js`, `lib/pkcs7.js`, `lib/random.js` are not in the changed-file list.
- **Nearly every fix tightens parsing or verification of untrusted input**: ASN.1 depth and OID limits (1.3.2, 1.4.1), PKCS#12 MAC bypass (1.3.2), RSA and Ed25519 signature verification (1.4.0, 1.4.1, 1.4.3), certificate-chain checks incl. basicConstraints, pathLen, nameConstraints (1.4.0-1.4.3), PEM decode ReDoS (1.4.1-1.4.2), GCM tag length and CBC padding (1.4.1), TLS and HTTP fixes, RSA private key version check on parse (1.4.4). None is on the generate path.
- **Touch points near generation, all low risk**: `asn1.oidToDer` rejects malformed OIDs (1.4.1; standard OIDs unaffected); `util.encode64` output identical for DER bytes (1.4.4); PRNG seeding now uses raw bytes, raising entropy (1.4.4); `jsbn` refreshed and Node detection changed (1.4.0, 1.4.4; documented as same results).
- **Changelog-flagged breaking notes** (asn1 maxDepth 256; one-level BIT STRING decoding; GCM tagLength validation) affect parsing and ciphers, not certificate generation.

## Verdict

No behaviour change reaches the website, the build, dev or CI, because nothing there runs node-forge. Even if something did, the generate path selfsigned uses is unchanged apart from better PRNG seeding. The upgrade is a lockfile-only change whose purpose is a clean scan.
