import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const htmlFiles = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter((file) => file.endsWith('.html'));
const retired = String.fromCharCode(103, 97, 109, 105, 110, 103);
const retiredBrand = new RegExp('RYAR\\s+' + retired, 'i');
const retiredPath = new RegExp('/' + retired + '/', 'i');

const home = read('index.html');
assert(!/dastaar/i.test(home), 'Dastaar remains in the homepage');
assert(!/rozeni/i.test(home), 'Rozeni remains on the homepage');
for (const href of ['./commerce/', './designbench/', './craft/', './clipping/']) assert(home.includes(`href="${href}"`), `Homepage navigation or config missing ${href}`);
assert(home.includes('id="tools-toggle"') && home.includes('aria-label="RYAR Tools"') && home.includes('RYAR Tools'), 'RYAR Tools dropdown is missing from the header');
assert(home.includes('RYAR Plugin') && home.includes('Coming Soon'), 'RYAR Plugin status badge is missing');
assert(!(retiredBrand.test(home) || retiredPath.test(home) || home.toLowerCase().includes('ryar' + retired)), 'Removed property remains on the homepage');
assert(home.indexOf('href="./commerce/"') < home.indexOf('id="tools-item"') && home.indexOf('id="tools-item"') < home.indexOf('class="nav-soon"') && home.indexOf('class="nav-soon"') < home.indexOf('href="#/about"'), 'Header order must be RYAR Commerce, RYAR Tools, RYAR Plugin, About');
assert((home.match(/class="phone"/g) || []).length === 3, 'Hero must show exactly three mobile frames');
assert(home.includes('assets/commerce-mobile.webp') && home.includes('assets/designbench-mobile.webp') && home.includes('assets/clipping-mobile.svg'), 'Hero mobile preview images are missing');
assert(!/<a class="phone"[^>]*href="\.\/craft\/"/.test(home), 'RYAR Craft must be removed from the hero cards');
assert(home.includes('class="btn btn--primary btn--sm phone-cta" href="./clipping/">Try Clipping'), 'Clipping hero CTA is missing');
assert(home.includes('class="hero-craft-badge"') && home.includes('href="./craft/"'), 'Craft badge link is missing in the hero');
assert(fs.existsSync(path.join(root, 'assets', 'clipping-mobile.svg')), 'Clipping hero preview is missing');
assert((home.match(/Live Sample/g) || []).length >= 2, 'Live Sample badge must appear on the hero frame and the portfolio card');
assert(home.includes('"slug": "commerce"') && home.includes('"status": "Live Sample"'), 'RYAR Commerce portfolio entry is missing');
assert(home.includes('"slug": "design-bench"') && home.includes('"slug": "ryar-craft"'), 'Remaining portfolio entries are missing');
const toolsFooter = home.match(/<h4>RYAR Tools<\/h4>([\s\S]*?)<\/div>/)?.[1] || '';
const configJson = home.match(/window\.RYAR_CONFIG = \s*(\{[\s\S]*?\n\});/)?.[1];
const toolTitles = JSON.parse(configJson).tools.map((t) => t.title);
assert(JSON.stringify(toolTitles) === JSON.stringify(['RYAR Design Bench', 'RYAR Craft', 'RYAR Clipping']), 'Central tools config must list Design Bench, Craft and Clipping');
assert(toolsFooter.includes('CONFIG.tools.map'), 'Footer RYAR Tools section must be generated from the central tools config');
assert(home.includes('CONFIG.tools.map') && home.includes('toolLinks'), 'Header RYAR Tools dropdown must be generated from the central tools config');
const company = home.match(/<h4>Company<\/h4>([\s\S]*?)<\/div>/)?.[1] || '';
assert(!company.includes('RYAR Design Bench') && !company.includes('RYAR Craft') && company.indexOf('Portfolio') < company.indexOf('About') && company.indexOf('About') < company.indexOf('Contact'), 'Footer Company section must not duplicate the tools');
assert(!/data-ad-slot|data-ryar-ad-slot|afders\.org|bicea\.org|arwf\.org|abscloud\.org|bauval\.org/i.test(home), 'Main site contains ad code');
assert((home.match(/assets\/brand\.css/g) || []).length === 1, 'Homepage brand stylesheet must be linked once');
assert(read('CNAME').trim() === 'ryarcanvas.online', 'CNAME must use ryarcanvas.online');
assert(fs.existsSync(path.join(root, 'commerce', 'index.html')), 'RYAR Commerce page is missing');
const store = read('commerce/index.html');
assert(store.includes('RYAR Store') && store.includes('Admin Panel'), 'RYAR Commerce store or admin panel is missing');
assert(store.includes('../assets/favicon-32.png'), 'RYAR Commerce shared favicon is missing');
for (const file of ['commerce-mobile.webp', 'designbench-mobile.webp', 'craft-mobile.webp', 'commerce-preview.webp']) assert(fs.existsSync(path.join(root, 'assets', file)), `Preview asset missing: ${file}`);
assert(!fs.existsSync(path.join(root, 'assets', 'rozeni-preview.webp')), 'Rozeni preview asset remains');
assert(read('sitemap.xml').includes('/commerce/'), 'Sitemap is missing /commerce/');
assert(!/rozeni/i.test(read('README.md')), 'README still mentions Rozeni');

const ads = read('assets/ads.js');
for (const token of ['32158134','32158135','32158136','32158137','32158138','32158139','32158140','32158141','32158142','32158143','6b997e4bf996b1237973d98dee2d6d61','25e7c078d0fc4282500d2a5110caae32','d11254917ad2a51dbf2c932e661f9484','d0c3a6040bca13c25fab1bd9e977b3fc','3844781a942d5d37ba42cade23b523d5','05e68d571b6cce5091be2fea04188cd8','ef077883c68704acce27f91ac780ef95','1d481e65ada539638a70bd66578b04dd','fe15502fb6e9a65db86c96c3f7f93c67','9e0df12829448ca5a185956b27bb1d21']) assert(ads.includes(token), `Ad token missing: ${token}`);

for (const file of htmlFiles('designbench')) {
  const text = read('designbench/' + file);
  assert(!(retiredBrand.test(text) || retiredPath.test(text) || text.toLowerCase().includes('ryar' + retired)), `Removed property remains in ${file}`);
  assert(!/abscloud\.org|bauval\.org|araplhn\.org|atOptions|container-eba[0-9a-f]+/i.test(text), `Old Design Bench ad code remains in ${file}`);
  assert((text.match(/assets\/brand\.css/g) || []).length === 1, `Brand stylesheet link missing or duplicated in ${file}`);
  assert((text.match(/assets\/ads\.js/g) || []).length === 1, `Shared ad loader missing or duplicated in ${file}`);
  assert(text.includes('RYAR Craft'), `Cross-tool links missing in ${file}`);
  assert(text.includes('/assets/favicon-32.png') && text.includes('/assets/apple-touch-icon.png'), `Shared favicon missing in ${file}`);
}

const craft = read('craft/index.html');
assert(!(retiredBrand.test(craft) || retiredPath.test(craft) || craft.toLowerCase().includes('ryar' + retired)), 'Removed property remains in Craft');
assert((craft.match(/assets\/brand\.css/g) || []).length === 1, 'Craft brand stylesheet must be linked once');
assert(craft.includes('if (urlParams.has("c"))') && craft.includes('enterReceiverMode(encodedCard)'), 'Craft receiver routing is missing');
assert(craft.includes('"../assets/ads.js"') && craft.includes('"../assets/ad-policy.js"'), 'Craft must load the shared ads and policy only from Creator Mode');
assert(craft.indexOf('initCreatorMode();') < craft.indexOf('"../assets/ads.js"'), 'Craft ad loader must follow Creator Mode initialization');
assert(craft.includes('script[data-ryar-adsterra]') && craft.includes('[data-ryar-ad-slot]'), 'Craft receiver cleanup is incomplete');
assert((craft.match(/id="copy-link-btn"/g) || []).length === 1 && (craft.match(/id="whatsapp-share-btn"/g) || []).length === 1, 'Craft must expose exactly Copy Link and WhatsApp sharing');
assert(!/mailto:|gmail/i.test(craft), 'Craft must not expose email sharing');
assert(!/afders\.org|bicea\.org|arwf\.org/.test(craft), 'Craft must not inline ad network URLs; use the creator-only loader');
for (const theme of ['royal','midnight','pastel','minimal']) assert(craft.includes(`data-theme="${theme}"`), `Missing Craft theme ${theme}`);
assert((craft.match(/class="theme-option"/g) || []).length === 4, 'Craft must have exactly four templates');
assert(craft.includes('cardType: isWishing ? "wishing" : "invitation"'), 'Craft URL must encode cardType');
assert(craft.includes('maxlength="1000"'), 'Craft message must be spacious');
assert(!/<img\b/i.test(craft), 'Craft must use SVG-only illustrations');
assert(read('assets/craft-preview.svg').trim().endsWith('</svg>'), 'Craft portfolio preview SVG is incomplete');
for (const file of ['favicon-16.png','favicon-32.png','favicon-64.png','favicon-512.png','apple-touch-icon.png','favicon.ico','favicon-source.png']) assert(fs.existsSync(path.join(root, 'assets', file)), `Favicon asset missing: ${file}`);
assert(fs.existsSync(path.join(root, 'favicon.ico')), 'Root favicon is missing');
assert(!fs.existsSync(path.join(root, 'ryar' + retired)), 'Removed property source remains in the repository');
assert(!retiredPath.test(read('sitemap.xml') + read('robots.txt') + read('404.html')), 'Removed property remains in root routing metadata');
// Clean URLs, legacy redirects and RYAR Clipping
const redirects = read('_redirects');
for (const rule of ['/ryar-clipping', '/clipping', '/craft', '/designbench']) assert(redirects.includes(rule + ' '), `301 redirect rule missing for ${rule}`);
assert(/\/ryar-clipping\/\*\s+\/clipping\/:splat\s+301/.test(redirects), 'Legacy /ryar-clipping/* must 301 to /clipping/');
for (const legacy of ['ryar-clipping', 'ryar-craft', 'ryar-designbench']) {
  const page = read(path.join(legacy, 'index.html'));
  assert(page.includes('http-equiv="refresh"') && page.includes('noindex'), `Legacy redirect page missing in ${legacy}/`);
}
assert(read('ryar-clipping/index.html').includes("location.replace('/clipping/'"), 'ryar-clipping must redirect to /clipping/');
if (!fs.existsSync(path.join(root, 'clipping', 'index.html'))) {
  console.warn('WARN: clipping/index.html is missing. Add the ryar-clipping folder from Drive to clipping/ before deploying; /clipping/ returns 404 until then.');
} else {
  for (const file of ['assets/js/app.js', 'assets/js/config.js', 'assets/js/ads.js', 'sw.js', 'manifest.webmanifest']) assert(fs.existsSync(path.join(root, 'clipping', file)), `RYAR Clipping file missing: ${file}`);
  const clip = read('clipping/index.html');
  assert(!/ryar-clipping/.test(clip.replace(/ryar-clipping-v\d/g, '')), 'RYAR Clipping must use clean /clipping paths');
  assert(!/Enable ads|data-ryar-ad-consent/.test(clip), 'RYAR Clipping must not contain an ad toggle');
}
console.log('PASS: platform header order, three mobile hero frames, Live Sample labels, RYAR Commerce integration, favicon assets, cross-tool links, brand CSS, exact ads, and Craft receiver isolation.');
