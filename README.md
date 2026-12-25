# RYARCanvas-main

Unified static repository for **RYAR Canvas** at `ryarcanvas.online`.

## Properties

- `/` — RYAR Canvas homepage, Services, Portfolio, About and Contact. The header presents the three platforms in order: RYAR Commerce, RYAR Design Bench and RYAR Craft. The portfolio contains only those same three projects.
- `/commerce/` — RYAR Commerce: a responsive e-commerce storefront with a built-in custom admin panel (products, orders, shipping, banners, footer, WhatsApp and custom pages).
- `/designbench/` — seven browser-first image and design tools, plus About, Contact, Privacy and Terms.
- `/craft/` — invitation and wishing cards, four templates, SVG illustrations, animated 3D envelopes, multilingual messages and shareable URL payloads. Receiver cards are ad-free.

## Shared branding and assets

`assets/brand.css` is linked once per property and contains the shared Inter font declarations and brand tokens. The font files are self-hosted in `fonts/`; no external font or stylesheet is required. Project previews are in `assets/`.

The favicon and Apple touch icon were generated from the supplied RYAR Canvas logo. The original is retained as `assets/favicon-source.png`; PNG, ICO and Apple sizes are provided in `assets/` and at `/favicon.ico`.

## Advertising

`assets/ads.js` is the single ad registry for Design Bench and Craft Creator Mode. It retains the exact supplied codes for Popunder, Social Bar, Native Banner, Smartlink, and 320×50, 728×90, 468×60, 160×300, 160×600 and 300×250 banners. The old Design Bench provider codes were removed.

Advertising is opt-in. The fixed-size snippets run in separate iframe documents so their `atOptions` values cannot collide. The native script is loaded once per page with `fetchpriority="high"`. Popunder and Social Bar also load only after opt-in.

Craft never loads `assets/ads.js` when `?c=` is present. Receiver Mode hides and removes all creator ad slots and scripts; the main Canvas pages contain no ad scripts or slots.

## Build and preview

Requirements: Node.js 20+ and npm. There are **no package dependencies to install**. From the repository root:

```bash
npm run build
npm run dev
```

`npm run build` assembles the complete static site in `site/`. `npm run dev` serves `site/` when it exists (otherwise it serves the source tree) at `http://localhost:4173/`. The download includes the prebuilt `site/` as well as the source files, so the `site/` directory can also be uploaded directly to a static host.

Run the repository checks with:

```bash
npm test
```

## GitHub Pages

Use your existing repository if it already hosts `ryarcanvas.online`. Otherwise, create a new repository named `RYARCanvas-main`. Extract the ZIP and upload the **contents of `RYARCanvas-main/`** to the repository root, including hidden files such as `.github/`, `.nojekyll` and `CNAME`. Do not upload the ZIP itself or put the files inside an extra `RYARCanvas-main/` folder in GitHub.

Set **Settings → Pages → Source** to **GitHub Actions**. The workflow checks and assembles the site, then deploys `site/` from `main`. Keep the existing `ryarcanvas.online` custom domain and DNS configuration; `CNAME` is already set to that domain. No GitHub push or live deployment is performed by this package.

## RYAR tools, ads policy and URLs

- **Tools list:** `window.RYAR_CONFIG.tools` in `index.html` drives the header "RYAR Tools" dropdown and the footer "RYAR Tools" column. Add future tools there only. "RYAR Plugin" is shown with a `Coming Soon` badge (`plugin` in the same config).
- **Ads:** `assets/ad-policy.js` decides eligibility. RYAR Design Bench, RYAR Craft (Creator view) and RYAR Clipping always show ads, with no toggle. RYAR Craft Receiver view (`?c=...`) never shows ads. `npm test` runs `scripts/test-ads.mjs` to cover both.
- **Clean URLs:** `/designbench/`, `/craft/`, `/clipping/`. Legacy `/ryar-clipping/`, `/ryar-craft/`, `/ryar-designbench/` use static redirect pages (GitHub Pages). `_redirects` holds real 301 rules for Netlify or Cloudflare Pages.
- **RYAR Clipping:** the tool lives in `clipping/` (copy the whole `ryar-clipping` Drive folder there, including `assets/models/`). `npm run build` copies it into `site/`.
