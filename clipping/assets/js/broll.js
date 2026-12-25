// =============================================================
// RYAR Clipping — Dynamic B-roll
// Option (b): bundled FREE / public-domain assets. No API key.
//
// Two sources:
//   1. Animated SVG "scenes" generated in-code (always available,
//      zero download, great as blurred background behind captions).
//   2. Real video clips dropped into /assets/broll/ and listed in
//      /assets/broll/manifest.json (fetched at runtime — works in
//      every browser and on any sub-path deployment).
// =============================================================

let _manifest = { clips: [] };
let _loaded = false;

// Fetch assets/broll/manifest.json once (relative to this module,
// so it works at domain root AND under sub-paths like /clipping/).
export async function loadBrollManifest() {
  if (_loaded) return _manifest;
  try {
    const res = await fetch(new URL('../broll/manifest.json', import.meta.url));
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.clips)) _manifest = data;
    }
  } catch (_) { /* offline / missing file -> scenes-only mode */ }
  _loaded = true;
  return _manifest;
}

const SVG_SCENES = [
  { id: 'gradient-aurora', label: 'Aurora Gradient',
    svg: (c) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1080 1920'>
      <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0' stop-color='${c[0]}'/><stop offset='1' stop-color='${c[1]}'/></linearGradient></defs>
      <rect width='1080' height='1920' fill='url(#g)'/></svg>` },
  { id: 'bubbles', label: 'Floating Bubbles',
    svg: () => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1080 1920'>
      <rect width='1080' height='1920' fill='#0b1020'/>
      <g fill='rgba(255,255,255,0.12)'>
      <circle cx='200' cy='400' r='80'/><circle cx='800' cy='700' r='120'/>
      <circle cx='500' cy='1200' r='90'/><circle cx='900' cy='1500' r='60'/></g></svg>` },
  { id: 'confetti', label: 'Confetti Pop',
    svg: () => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1080 1920'>
      <rect width='1080' height='1920' fill='#101820'/>
      <g fill='#ffd166'><rect x='150' y='300' width='30' height='30' transform='rotate(20 165 315)'/>
      <rect x='600' y='500' width='30' height='30' transform='rotate(-15 615 515)'/></g>
      <g fill='#06d6a0'><rect x='400' y='900' width='30' height='30' transform='rotate(35 415 915)'/>
      <rect x='850' y='1100' width='30' height='30'/></g>
      <g fill='#ef476f'><rect x='250' y='1400' width='30' height='30' transform='rotate(10 265 1415)'/></g></svg>` },
];

export function listScenes() {
  return SVG_SCENES.map(s => ({ id: s.id, label: s.label, kind: 'svg' }));
}

export function sceneToDataUri(id, colors = ['#6a11cb', '#2575fc']) {
  const scene = SVG_SCENES.find(s => s.id === id) || SVG_SCENES[0];
  const svg = scene.svg(colors);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function listBundledClips() {
  return ((_manifest && _manifest.clips) || []).map(c => ({
    id: c.file, label: c.label || c.file, kind: 'video',
    src: `assets/broll/${c.file}`,
  }));
}

export function allBrollOptions() {
  return [...listScenes(), ...listBundledClips()];
}
