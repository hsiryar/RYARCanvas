// Unit tests for ad eligibility (always-on tools, Craft Receiver ad-free).
// Runs assets/ad-policy.js and assets/ads.js inside a Node VM with a small DOM stub.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const assert = (ok, message) => { if (!ok) throw new Error(message); };

// ---- 1. Policy table -------------------------------------------------------
const policyCtx = { window: {}, URLSearchParams };
vm.createContext(policyCtx);
vm.runInContext(read('assets/ad-policy.js'), policyCtx);
const policy = policyCtx.window.RYARAdPolicy;
const cases = [
  { name: 'Design Bench page', ctx: { tool: 'designbench', search: '', hasCreatorMode: false }, expect: true },
  { name: 'Design Bench tool page', ctx: { tool: 'designbench', search: '?tool=x', hasCreatorMode: false }, expect: true },
  { name: 'Craft Creator view (ads ON)', ctx: { tool: 'craft', search: '', hasCreatorMode: true }, expect: true },
  { name: 'Craft Receiver view (ads OFF)', ctx: { tool: 'craft', search: '?c=abc123', hasCreatorMode: true }, expect: false },
  { name: 'Craft Receiver view without creator panel (ads OFF)', ctx: { tool: 'craft', search: '?c=abc123', hasCreatorMode: false }, expect: false },
  { name: 'Craft page without creator panel (ads OFF)', ctx: { tool: 'craft', search: '', hasCreatorMode: false }, expect: false },
  { name: 'RYAR Clipping (ads ON)', ctx: { tool: 'clipping', search: '', hasCreatorMode: false }, expect: true },
  { name: 'Main site / Commerce (ads OFF)', ctx: { tool: undefined, search: '', hasCreatorMode: false }, expect: false },
];
for (const c of cases) {
  assert(policy.shouldServeAds(c.ctx) === c.expect, `Policy failed: ${c.name}`);
}
assert(policy.ALWAYS_ON_TOOLS.includes('designbench') && policy.ALWAYS_ON_TOOLS.includes('craft') && policy.ALWAYS_ON_TOOLS.includes('clipping'), 'Always-on tool list incomplete');

// ---- 2. ads.js behaviour with a DOM stub -----------------------------------
function makeEl(tag = 'div') {
  const el = {
    tagName: tag, children: [], dataset: {}, attrs: {}, style: {}, hidden: false, parentElement: null,
    src: '', async: false, defer: false, className: '', textContent: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
    replaceChildren() { this.children.forEach((c) => { c.parentElement = null; }); this.children.length = 0; },
    remove() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
  };
  return el;
}

function runAds({ tool, search, creatorMode }) {
  const body = makeEl('body');
  body.dataset.ryarTool = tool;
  const head = makeEl('head');
  const target = makeEl('div');
  target.dataset.ryarAdTarget = '';
  const slot = makeEl('aside');
  slot.dataset.ryarAdSlot = '728x90';
  slot.querySelector = (sel) => (sel === '[data-ryar-ad-target]' ? target : null);
  const creator = creatorMode ? makeEl('section') : null;
  const doc = {
    body, head,
    getElementById: (id) => (id === 'creator-mode' ? creator : null),
    createElement: (tag) => makeEl(tag),
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === '[data-ryar-ad-slot]' ? [slot] : []),
  };
  const win = { addEventListener() {}, location: { search } };
  const ctx = {
    window: win, document: doc, URLSearchParams,
    location: { search }, getComputedStyle: () => ({ display: 'block' }),
    console,
  };
  win.RYARAdPolicy = policyCtx.window.RYARAdPolicy;
  vm.createContext(ctx);
  vm.runInContext(read('assets/ads.js'), ctx);
  const mounted = target.children.filter((c) => c.tagName === 'iframe');
  const scripts = [...head.children, ...body.children].filter((c) => c.tagName === 'script');
  return { mounted, scripts };
}

const normal = runAds({ tool: 'craft', search: '', creatorMode: true });
assert(normal.mounted.length === 1 && normal.mounted[0].attrs && normal.mounted[0].width === '728', 'Craft Creator view must render the 728x90 ad');
assert(normal.scripts.length >= 2, 'Craft Creator view must load the top-level ad scripts');

const receiver = runAds({ tool: 'craft', search: '?c=abc123', creatorMode: true });
assert(receiver.mounted.length === 0, 'Craft Receiver view must render NO ads');
assert(receiver.scripts.length === 0, 'Craft Receiver view must load NO ad scripts');

const receiverNoPanel = runAds({ tool: 'craft', search: '?c=abc123', creatorMode: false });
assert(receiverNoPanel.mounted.length === 0 && receiverNoPanel.scripts.length === 0, 'Craft Receiver (no panel) must render NO ads');

const designBench = runAds({ tool: 'designbench', search: '', creatorMode: false });
assert(designBench.mounted.length === 1, 'Design Bench must always render ads without any toggle');

const mainSite = runAds({ tool: undefined, search: '', creatorMode: false });
assert(mainSite.mounted.length === 0 && mainSite.scripts.length === 0, 'Main site must not render ads');

// ---- 3. No consent toggle may exist in the tool pages ----------------------
const toolFiles = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel); else if (rel.endsWith('.html') || rel.endsWith('.js')) toolFiles.push(rel);
  }
};
walk('designbench');
walk('craft');
if (fs.existsSync(path.join(root, 'clipping'))) walk('clipping');
toolFiles.push('assets/ads.js', 'assets/ad-policy.js');
for (const file of toolFiles) {
  const text = read(file);
  assert(!/Enable ads|Disable ads|data-ryar-ad-consent|ryar-advertising-consent|ryar-ad-preferences|Advertising preferences/.test(text), `Ad toggle remains in ${file}`);
}

console.log(`PASS: ${cases.length} policy cases, Craft Creator ads ON, Craft Receiver ads OFF (no slots, no scripts), Design Bench always on, no ad toggles.`);
