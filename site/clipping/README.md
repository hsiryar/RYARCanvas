# RYAR Clipping

Long video to viral 9:16 shorts, 100% in the browser. No uploads, no server, no API keys.

Served at `https://ryarcanvas.online/clipping/`.

## Files
- `index.html`: the whole UI (4-step wizard and SEO sections)
- `manifest.webmanifest`, `sw.js`: PWA shell (the service worker caches the app shell only; ads and CDNs are never cached)
- `assets/css/style.css`
- `assets/js/`: `config.js` (libraries, Whisper model, ad inventory), `ads.js`, `i18n.js`, `broll.js`, `captions.js`, `analysis.js`, `reframe.js`, `export.js`, `dubbing.js`, `app.js`
- `assets/icons/`: PWA icons
- `assets/broll/manifest.json`: list your own free `.mp4` B-roll clips here

## Ads
Ads are always on in this tool. There is no toggle. All codes are in `assets/js/config.js` (`AD_CONFIG`).

## AI dubbing
Urdu and Roman Urdu have no on-device dubbing voice. Their dub option is marked "captions only" and the original audio is kept. Other supported languages use on-device voices downloaded from Hugging Face on first use.

## Honest limits
- YouTube links cannot be downloaded by a browser. Upload the file, or paste a direct `.mp4` URL that allows CORS.
- The first analysis downloads the free Whisper-tiny model (about 40 MB) and caches it in the browser.
- The site must be served over HTTPS for Whisper, WebGPU and MediaPipe.
