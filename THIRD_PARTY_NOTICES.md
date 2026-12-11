# Third-Party Notices

67Croissants is proprietary software. It depends on third-party open-source packages that remain subject to their own licenses. This file summarizes the production dependency licenses present in the lockfile on 2026-12-11. It does not replace the license files shipped inside each package.

## Production dependency license summary

| License | Package count |
|---------|---------------|
| MIT | 200 |
| Apache-2.0 | 16 |
| ISC | 8 |
| LGPL-3.0-or-later | 2 |
| Apache-2.0 AND LGPL-3.0-or-later AND MIT | 1 |
| 0BSD | 1 |
| CC-BY-4.0 | 1 |
| BSD-3-Clause | 1 |

Total production packages inspected: 230.

## Notable notices

- **sharp / libvips** — `@img/sharp-libvips-*` packages are licensed `LGPL-3.0-or-later`; `@img/sharp-wasm32` is `Apache-2.0 AND LGPL-3.0-or-later AND MIT`. These are used by Next.js image optimization. Keep their license files when redistributing the dependency tree, and comply with the LGPL requirements for the libvips components.
- **caniuse-lite** — `CC-BY-4.0`; retain attribution when redistributing its data.
- **tslib** — `0BSD`.
- **source-map-js** — `BSD-3-Clause`.
- **Next.js, React, Prisma, Zod, Zustand, Tailwind CSS, Radix UI, and other packages** — predominantly MIT or Apache-2.0. See each package's `LICENSE`/`NOTICE` files.

## Image assets

Product photography sources, licenses, and attribution are documented separately in [`IMAGERY.md`](./IMAGERY.md). Category and offer artwork under `public/images/` is original project artwork unless otherwise noted.

## Full license texts

The complete license text for each package is available in its installed package directory under `node_modules/<package>/`. When distributing source or a built artifact, include the applicable third-party license files and this notice.
