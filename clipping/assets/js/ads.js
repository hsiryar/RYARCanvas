// =============================================================
// RYAR Clipping — Ads system
// Always-on. No toggle, no opt-out. Every visitor is served ads.
//
// KEY TECH NOTE: all `atOptions` banners share ONE global object.
// If two blocks live in the same document scope the second
// `atOptions = {...}` overwrites the first before its <script src>
// runs. Solution: render each banner inside its OWN isolated
// <iframe srcdoc>. Each iframe has its own global scope, so the
// `atOptions` object can never collide.
// =============================================================
import { AD_CONFIG } from './config.js';

const SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-forms allow-modals';

// Build an isolated iframe that runs one atOptions banner.
function buildAtOptionsIframe(ad) {
  const url = `https://${ad.host}/${ad.key}`;
  const srcdoc = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style>
</head><body>
<script>window.atOptions={"key":"${ad.key}","format":"iframe","height":${ad.h},"width":${ad.w},"params":{}};<\/script>
<script data-cfasync="false" src="${url}"><\/script>
</body></html>`;
  const frame = document.createElement('iframe');
  frame.className = 'ad-iframe';
  frame.setAttribute('sandbox', SANDBOX);
  frame.setAttribute('scrolling', 'no');
  frame.setAttribute('frameborder', '0');
  frame.style.width = ad.w + 'px';
  frame.style.height = ad.h + 'px';
  frame.style.border = '0';
  frame.style.maxWidth = '100%';
  frame.title = 'Advertisement';
  frame.setAttribute('loading', 'eager');
  frame.srcdoc = srcdoc;
  return frame;
}

// Native banner has its own container div + async script.
function buildNativeIframe(ad) {
  const url = `https://${ad.host}/${ad.key}`;
  const containerId = `container-${ad.key}`;
  const srcdoc = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>
<script async data-cfasync="false" src="${url}"><\/script>
<div id="${containerId}"></div>
</body></html>`;
  const frame = document.createElement('iframe');
  frame.className = 'ad-iframe';
  frame.setAttribute('sandbox', SANDBOX);
  frame.setAttribute('scrolling', 'no');
  frame.setAttribute('frameborder', '0');
  frame.style.width = '100%';
  frame.style.height = '250px';
  frame.style.border = '0';
  frame.title = 'Advertisement';
  frame.srcdoc = srcdoc;
  return frame;
}

// Top-level scripts (Social Bar, Popunder) are NOT isolated — they
// need the top window to render floating bars / open new tabs.
function injectTopLevelScript(src, id) {
  if (document.getElementById('ad-' + id)) return;
  const s = document.createElement('script');
  s.id = 'ad-' + id;
  s.type = 'text/javascript';
  s.dataset.cfasync = 'false';
  s.src = src;
  document.body.appendChild(s);
}

// Mount a banner into a DOM node identified by [data-ad-slot].
function mountBanner(ad, slotName) {
  const host = document.querySelector(`[data-ad-slot="${slotName}"]`);
  if (!host) return;
  host.innerHTML = '';
  const frame = (slotName === 'incontent-native') ? buildNativeIframe(ad) : buildAtOptionsIframe(ad);
  host.appendChild(frame);
}

// Public: initialise all ads. Call once on page load.
export function initAds() {
  // atOptions banners -> isolated iframes in their slots
  for (const ad of AD_CONFIG.atOptionsBanners) {
    mountBanner(ad, ad.slot);
  }
  // native banner -> in-content slot
  if (AD_CONFIG.nativeBanner) mountBanner(AD_CONFIG.nativeBanner, 'incontent-native');

  // Social Bar + Popunder: top-level, loaded exactly once.
  if (AD_CONFIG.socialBar) injectTopLevelScript(AD_CONFIG.socialBar.src, AD_CONFIG.socialBar.id);
  if (AD_CONFIG.popunder)   injectTopLevelScript(AD_CONFIG.popunder.src,  AD_CONFIG.popunder.id);
}

// Public: wrap a download / CTA anchor with the Smartlink.
export function withSmartlink(anchorEl) {
  const { smartlink } = AD_CONFIG;
  if (!smartlink || !anchorEl) return anchorEl;
  if (anchorEl.dataset.smartlink) return anchorEl; // already wrapped
  anchorEl.dataset.smartlink = smartlink.url;
  anchorEl.addEventListener('click', () => {
    // open smartlink in a new tab WITHOUT blocking the real download
    try { window.open(smartlink.url, '_blank', 'noopener'); } catch (_) {}
  }, { once: false });
  return anchorEl;
}
