// Static regression checks for RYAR Clipping (/clipping/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'clipping');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html');
const app = read('assets/js/app.js');
const sw = read('sw.js');
const checks = [];
const ok = (cond, msg) => checks.push([!!cond, msg]);

// Input step is present and reachable
ok(/<section class="step card" id="step-input">/.test(html), 'Step 1 (upload) section exists');
ok(/<label id="drop-zone" for="file-input">/.test(html) && /id="file-input"/.test(html), 'video file upload dropzone exists');
ok(/id="direct-url-input"/.test(html) && /id="direct-url-btn"/.test(html), 'direct MP4/WebM URL input exists');
ok(!/id="direct-url-row"[^>]*display:\s*none/.test(html), 'direct URL row is not hidden by default');
ok(/data-step="input" class="active"/.test(html), 'Step 1 nav button is the default active step');

// YouTube input removed everywhere
ok(!/yt-input|yt-btn|yt-note|<label>YouTube link\?<\/label>/.test(html + app), 'no YouTube input field or handler');
ok(!/parseYT|handleYT/.test(app), 'no YouTube parsing code in app.js');

// Dubbing removed
ok(!/dub-|dubbing\.js|generateDub|buildDubSelect/.test(html + app), 'no dubbing UI or code');
ok(!fs.existsSync(path.join(root, 'assets/js/dubbing.js')), 'dubbing.js deleted');

// Boot order and nav
ok(/DOMContentLoaded[\s\S]*?showStep\('input'\);\s*\n\s*try \{ initAds/.test(app), 'showStep(input) runs before other setup');
ok(/function wireStepNav\(\)/.test(app) && /wireStepNav\(\);/.test(app), 'step nav buttons are wired');
ok(/getElementById\('tool'\)/.test(app), 'nav clicks scroll to #tool');

// Service worker: network-first, no stale HTML/JS mix
ok(/ryar-clipping-v\d+/.test(sw), 'service worker has a versioned cache');
ok(/fetch\(e\.request\)\.then\(/.test(sw) && /catch\(\(\) => caches\.match/.test(sw), 'service worker is network-first with cache fallback');
ok(!/dubbing\.js/.test(sw), 'service worker shell has no dubbing.js');

let failed = 0;
for (const [pass, msg] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'}: ${msg}`);
  if (!pass) failed++;
}
if (failed) { console.error(`${failed} clipping check(s) failed`); process.exit(1); }
console.log(`PASS: ${checks.length} RYAR Clipping checks`);
