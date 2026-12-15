# RYARCanvas-main

Unified static repository for **RYAR Canvas** at `ryarcanvas.online`.

## Properties

- `/` — RYAR Canvas homepage, Services, Portfolio, About and Contact. The portfolio contains only Rozeni, RYAR Design Bench and RYAR Craft.
- `/designbench/` — seven browser-first image and design tools, plus About, Contact, Privacy and Terms.
- `/craft/` — invitation and wishing cards, four templates, SVG illustrations, animated 3D envelopes, multilingual messages and shareable URL payloads. Receiver cards are ad-free.
- `/gaming/` — the existing RYAR Gaming Next.js archive, exported as static files.

## Shared branding and assets

`assets/brand.css` is linked once per property and contains the shared Inter font declarations and brand tokens. The font files are self-hosted in `fonts/`; no external font or stylesheet is required. Project previews are in `assets/`.

## Advertising

`assets/ads.js` is the single ad registry for Design Bench and Craft Creator Mode. It contains the exact RYAR Gaming codes supplied for Popunder, Social Bar, Native Banner, Smartlink, and 320×50, 728×90, 468×60, 160×300, 160×600 and 300×250 banners. The old Design Bench provider codes were removed.

Advertising is opt-in, matching Gaming’s existing `ryar-advertising-consent` behavior. The fixed-size snippets run in separate iframe documents so their `atOptions` values cannot collide. The native script is loaded once per page with `fetchpriority="high"`. Popunder and Social Bar are page-level integrations and also load only after opt-in.

Craft never loads `assets/ads.js` when `?c=` is present. Receiver Mode hides and removes all creator ad slots and scripts; the main Canvas pages contain no ad scripts or slots.

## Build and preview

Requirements: Node.js 20+ and npm. From the repository root:

```bash
npm --prefix ryargaming ci
npm run build
npm run dev
```

`npm run build` regenerates Gaming’s feed, exports the archive to `ryargaming/out/`, and assembles the complete static site in `site/`. `npm run dev` serves `site/` when it exists (otherwise it serves the source tree) at `http://localhost:4173/`. The downloadable repository includes all source files and local images; dependencies and generated build folders are excluded and recreated by the commands above.

Run the repository checks with:

```bash
npm test
```

## GitHub Pages

`.github/workflows/pages.yml` installs Gaming dependencies, builds the archive, assembles all four properties and deploys `site/`. Set **Settings → Pages → Source** to **GitHub Actions**. The `CNAME` is `ryarcanvas.online`; configure DNS for that domain separately. No GitHub push or live deployment is performed by this repository package.

## Gaming data

Gaming includes 1,917 articles and 1,854 unique local hero images. `ryargaming/data/content.json` retains original provenance fields; the public archive uses RYAR Gaming branding. Search and infinite feeds use generated static JSON, with no backend.
