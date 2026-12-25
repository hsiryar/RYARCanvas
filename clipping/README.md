# RYAR Clipping — Long Video → Viral Shorts (100% In-Browser)

A **fully client-side** static web app: upload a long video → AI finds the best moments →
bold auto-captions → face-centred 9:16 reframe → HD MP4 export with ready-to-post
title/description/hashtags. No backend, no API keys, no signup, **zero running cost**.

Deployed anywhere static files work (GitHub Pages + your custom domain, Netlify, Cloudflare Pages…).

## Features

- **Smart analysis** — Whisper speech-to-text (Transformers.js, runs in-browser, 63 languages incl. English, Urdu, Hindi, Roman Urdu, Roman Hindi) + speech-segment clip detection + suggested clip count by video length.
- **Viral Score (rule-based)** — weighted heuristic: hook strength, speaking pace, emotion keywords, ideal-length fit, position, novelty. No API.
- **Caption templates** — Bayaan/Samsam style (Bold Highlight, Word Pop, Typewriter, Neon Glow) with karaoke ASS burn-in and auto-emojis.
- **Auto-reframe** — MediaPipe face detection keeps the speaker centred in 9:16 (falls back to centre-crop).
- **Editor** — trim, fix caption spelling, logo/watermark, @handle, background music, dynamic B-roll background (bundled free SVG scenes + your own free .mp4 clips from `assets/broll/`).
- **HD export** — ffmpeg.wasm renders 1080×1920 MP4 with burned captions. Single-thread core ⇒ **no COOP/COEP headers needed**, so your ad scripts keep working on GitHub Pages.
- **PWA** — installable, responsive on mobile / tablet / laptop / desktop.
- **No auto-posting** (by design): you download the clip + copy-ready metadata and post it yourself anywhere.

## File structure

```
index.html                  ← the whole UI (4-step wizard + SEO sections)
manifest.webmanifest        ← PWA
sw.js                       ← service worker (app-shell cache only; ads/CDNs never cached)
.nojekyll                   ← GitHub Pages passthrough
assets/
  css/style.css
  icons/                    ← PWA icons (svg + png)
  broll/manifest.json       ← list your free .mp4 b-roll clips here
  js/
    config.js               ← LIBS/CDNs, model, output size, AD_CONFIG (all ad codes)
    ads.js                  ← always-on ads (isolated iframes, smartlink)
    i18n.js                 ← languages, auto-emoji map, Roman-Urdu romaniser
    broll.js                ← SVG scenes + bundled clip loader
    captions.js             ← templates + ASS subtitle builder
    analysis.js             ← audio extract, Whisper transcribe, clip detect, viral score, metadata
    reframe.js              ← MediaPipe face detection + ffmpeg crop expression
    export.js               ← ffmpeg.wasm pipeline (trim→reframe→captions→b-roll→logo→music→mp4)
    app.js                  ← UI wiring / state machine
```

## Ads — always-on, no toggle (important)

All your codes are embedded in `config.js → AD_CONFIG` and mounted by `ads.js` on every visit.
There is intentionally **no enable/disable option anywhere**.

| Placement | Size | Behaviour |
|---|---|---|
| `top-mobile` | 320×50 (32158139) | mobile only |
| `top-tablet` | 468×60 (32158137) | tablet only (768–1023px) |
| `top-desktop` | 728×90 (32158140) | desktop only (≥1024px) |
| `sidebar-tall` | 160×600 (32158141) | desktop sidebar |
| `sidebar-box` | 160×300 (32158138) | desktop sidebar |
| `incontent` | 300×250 (32158142) | all screens, after editor |
| `incontent-native` | Native (32158136) | all screens, between steps |
| Social Bar (32158135) + Popunder (32158134) | — | loaded once, top-level |
| Smartlink (32158143) | — | opens on the **Download** click (download itself is never blocked) |

**Why isolated iframes?** Every `atOptions` banner overwrites the same global `atOptions`
object, so two banners in one page scope cancel each other out. `ads.js` renders each banner
inside its own `<iframe srcdoc>` (separate global scope) — every banner loads independently.
Wide/tall units are hidden on small screens via the responsive rules in `style.css`.
To change sizes/codes later, edit only `config.js`.

## Deploy (GitHub Pages)

1. Create the repo and push this whole folder (keep `.nojekyll`, `sw.js`, `manifest.webmanifest` at the root).
2. **Settings → Pages → Deploy from branch** (main / root).
3. (Custom domain) Add your domain under **Settings → Pages** and update the DNS records at your registrar; Pages issues HTTPS automatically.
4. Visit the site on mobile + desktop once to confirm the correct ad size shows on each.

> Note: the site must be served over **HTTPS** for Whisper/WebGPU/MediaPipe. GitHub Pages provides this automatically.

## Adding your own free B-roll clips (optional, no API)

Drop free/public-domain `.mp4` files into `assets/broll/` and list them in `assets/broll/manifest.json`:

```json
{ "clips": [ { "file": "city-timelapse.mp4", "label": "City Timelapse" } ] }
```

They appear automatically in the editor’s B-roll dropdown. Three animated SVG scenes work out of the box with zero downloads.

## Honest limitations

- **Input:** upload a video file, or paste a direct `.mp4` / `.webm` URL whose host allows browser access (CORS). YouTube links are not supported: browsers cannot download YouTube media (platform/CORS rules).
- **First analysis** downloads the free Whisper-tiny model (~40 MB) from Hugging Face CDN and caches it in the browser; afterwards it is instant/offline-capable. AI model files and ad scripts are never cached by `sw.js`.
- **Export speed** depends on the visitor’s device (all rendering is local). GPU face detection falls back to CPU/centre-crop automatically.
- Source videos without an audio track can't be transcribed (the manual-transcript fallback covers captions).

## Privacy promise (shown in the UI)

> No file uploads · 100% Private & In-Browser · No Signup Required

Your videos never leave the device. Analytics/ads beacons from the ad network itself are controlled by the ad provider's own scripts.

---
Built as a free RYAR Canvas tool — matches the Design Bench / Craft page design language.
