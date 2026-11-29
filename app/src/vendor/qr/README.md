# qr — the QR code reader the field interface's scanner uses

The ONE piece of third-party code in LeanBoard beyond Microsoft's SDK
(field-interface-plan-2026-11-29.md, decision B and stage 7, item 3 —
Ben, 2026-11-29: a copy in the repo, not a dependency in package.json).

| | |
|---|---|
| Package | `qr` by Paul Miller — https://github.com/paulmillr/qr |
| Version | 0.7.2 |
| Licence | MIT OR Apache-2.0 (dual); **MIT taken** — `LICENSE-MIT` here, and `app/public/third-party-licenses.txt` ships it in the app package |
| Taken from | https://registry.npmjs.org/qr/-/qr-0.7.2.tgz on 2026-11-29 |
| Tarball checksum, as npm publishes it | `sha512-yovYRuacJBJkG9fWSwcB2bKZhr58c04DpOXguDU+rAAoJZdi6/J3DtlomkKqdd1MutIptIK+kigWmT7LKz8y7A==` (sha1 `47b4b6b018fdd27331bea034c111fb8db01bbc16`) — verified against the download |
| `decode.js` sha256 | `9d7c0bb9a53cf58db5499b437a92512847d560d2ac20eebfb17b1e3820552f29` |
| `index.js` sha256 | `3e3d38c37ecc5691b1edcc5b0dd6882b78280dc7f2130168bd7df074d1b21e47` |

## What is here

- `decode.js` — the decoder, **as published, not edited**.
- `index.js` — the file `decode.js` imports its tables from (the
  package's encoder), **as published, not edited**. LeanBoard does not
  use its encoder: QR codes are WRITTEN by `shared/ui/qr.ts`.
- `LICENSE-MIT` — the package's own licence file.
- `decode.d.ts` — OURS: the few lines of types the scanner needs. The
  package's own declarations point at source files that are not copied.

Nothing else of the package is copied (its `dom.js` camera helpers are
not used: the scanner is `app/src/docs/fieldUi/scan.ts`).

## How it is used

Loaded by a dynamic import, only when "Scan" is pressed on a device
whose browser has no QR reader of its own. It reads pixels it is
handed and returns text; it makes no network request and stores
nothing (read before it was committed: its only reach outside its own
arithmetic is `globalThis.scheduler` / `setTimeout` for the batch
decoder, and `document.createElement("canvas")` in a ponyfill class
the scanner does not call).

## Updating it

A deliberate act, never a routine one: download the new version's
tarball, check it against the checksum npm publishes for that version,
read the diff of the two files, replace them, update this table, run
`npx vitest run src/__tests__/scan.test.ts` (it decodes a code our own
encoder draws), and re-run UAT-DOC-130 on a phone.
