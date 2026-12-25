/* Shared ad inventory for RYAR Design Bench and RYAR Craft Creator view. Always on; see ad-policy.js. */
(function () {
  'use strict';
  const tool = document.body && document.body.dataset.ryarTool;
  const policy = window.RYARAdPolicy;
  // Eligibility is decided only by ad-policy.js (no toggle, no user override).
  const allowed = () => Boolean(policy && policy.shouldServeAds({
    tool,
    search: location.search,
    hasCreatorMode: Boolean(document.getElementById('creator-mode')),
  }));
  if (!allowed()) return;

  const inventory = Object.freeze({
    popunder: { id: '32158134', src: 'https://afders.org/1/fe15502fb6e9a65db86c96c3f7f93c67' },
    social: { id: '32158135', src: 'https://bicea.org/14/1d481e65ada539638a70bd66578b04dd' },
    native: { id: '32158136', src: 'https://bicea.org/21/ef077883c68704acce27f91ac780ef95', container: 'container-ef077883c68704acce27f91ac780ef95' },
    smartlink: { id: '32158143', url: 'https://arwf.org/4/9e0df12829448ca5a185956b27bb1d21' },
    '468x60': { id: '32158137', key: 'd0c3a6040bca13c25fab1bd9e977b3fc', width: 468, height: 60, src: 'https://bicea.org/22/d0c3a6040bca13c25fab1bd9e977b3fc' },
    '160x300': { id: '32158138', key: '3844781a942d5d37ba42cade23b523d5', width: 160, height: 300, src: 'https://bicea.org/22/3844781a942d5d37ba42cade23b523d5' },
    '320x50': { id: '32158139', key: '6b997e4bf996b1237973d98dee2d6d61', width: 320, height: 50, src: 'https://bicea.org/22/6b997e4bf996b1237973d98dee2d6d61' },
    '728x90': { id: '32158140', key: '25e7c078d0fc4282500d2a5110caae32', width: 728, height: 90, src: 'https://bicea.org/22/25e7c078d0fc4282500d2a5110caae32' },
    '160x600': { id: '32158141', key: 'd11254917ad2a51dbf2c932e661f9484', width: 160, height: 600, src: 'https://bicea.org/22/d11254917ad2a51dbf2c932e661f9484' },
    '300x250': { id: '32158142', key: '05e68d571b6cce5091be2fea04188cd8', width: 300, height: 250, src: 'https://bicea.org/22/05e68d571b6cce5091be2fea04188cd8' }
  });

  function makeScript(kind, src, parent, async, high) {
    if (document.querySelector('script[data-ryar-adsterra="' + kind + '"]')) return;
    const script = document.createElement('script');
    script.src = src;
    script.async = async;
    script.setAttribute('data-cfasync', 'false');
    script.dataset.ryarAdsterra = kind;
    if (high) { script.setAttribute('fetchpriority', 'high'); script.fetchPriority = 'high'; }
    parent.appendChild(script);
  }
  function isVisible(slot) {
    if (slot.hidden) return false;
    let node = slot;
    while (node && node !== document.body) {
      if (getComputedStyle(node).display === 'none') return false;
      node = node.parentElement;
    }
    return true;
  }
  function fixedFrame(config) {
    const frame = document.createElement('iframe');
    frame.width = String(config.width);
    frame.height = String(config.height);
    frame.title = 'Advertisement ' + config.width + ' by ' + config.height;
    frame.className = 'ryar-ad-frame';
    frame.dataset.ryarAdsterraFrame = config.id;
    frame.setAttribute('loading', 'lazy');
    frame.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}body{width:' + config.width + 'px;height:' + config.height + 'px}</style></head><body>' +
      '<script>atOptions = {\n  \'key\' : \'' + config.key + '\',\n  \'format\' : \'iframe\',\n  \'height\' : ' + config.height + ',\n  \'width\' : ' + config.width + ',\n  \'params\' : {}\n};</script>\n' +
      '<script data-cfasync="false" src="' + config.src + '"></script></body></html>';
    return frame;
  }
  function renderSlot(slot) {
    const kind = slot.dataset.ryarAdSlot;
    const config = inventory[kind];
    const target = slot.querySelector('[data-ryar-ad-target]') || slot;
    if (!config || !target) return;
    if (!allowed() || !isVisible(slot)) { target.replaceChildren(); return; }
    if (kind === 'smartlink') {
      if (target.querySelector('a')) return;
      const link = document.createElement('a');
      link.href = config.url;
      link.target = '_blank';
      link.rel = 'sponsored nofollow noopener noreferrer';
      link.className = 'ryar-ad-smartlink';
      link.textContent = 'View sponsored offer ↗';
      target.appendChild(link);
      return;
    }
    if (kind === 'native') {
      if (target.querySelector('[data-ryar-adsterra="native"]')) return;
      const container = document.createElement('div');
      container.id = config.container;
      container.className = 'ryar-ad-native';
      makeScript('native', config.src, target, true, true);
      target.appendChild(container);
      return;
    }
    if (config.width && !target.querySelector('iframe')) target.appendChild(fixedFrame(config));
  }
  function clear() {
    document.querySelectorAll('script[data-ryar-adsterra]').forEach((node) => node.remove());
    document.querySelectorAll('[data-ryar-adsterra-frame], [data-ryar-ad-target] iframe, [data-ryar-ad-target] [id^="container-"]').forEach((node) => node.remove());
    document.querySelectorAll('[data-ryar-ad-target]').forEach((node) => node.replaceChildren());
  }
  function mountAll() {
    document.querySelectorAll('[data-ryar-ad-slot]').forEach(renderSlot);
    makeScript('popunder', inventory.popunder.src, document.head, false, false);
    makeScript('social-bar', inventory.social.src, document.body, false, false);
    window.__ryarAdsterraLoaded = true;
  }

  window.addEventListener('resize', () => document.querySelectorAll('[data-ryar-ad-slot]').forEach(renderSlot), { passive: true });
  window.addEventListener('pageshow', () => { if (!allowed()) clear(); });
  window.__ryarAdsCleanup = clear;
  window.__ryarCraftAdsCleanup = clear;

  // Always-on: mount immediately when this tool view is eligible (no consent step).
  if (allowed()) mountAll();
})();
