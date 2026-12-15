import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const htmlFiles = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter((file) => file.endsWith('.html'));

const home = read('index.html');
assert(!/dastaar/i.test(home), 'Dastaar remains in the homepage');
assert(home.includes('https://rozeni.store'), 'Rozeni live URL is missing');
for (const href of ['./designbench/', './craft/', './gaming/']) assert(home.includes(`href="${href}"`), `Homepage navigation missing ${href}`);
assert(!/data-ad-slot|data-ryar-ad-slot|afders\.org|bicea\.org|arwf\.org|abscloud\.org|bauval\.org/i.test(home), 'Main site contains ad code');
assert((home.match(/assets\/brand\.css/g) || []).length === 1, 'Homepage brand stylesheet must be linked once');
assert(read('CNAME').trim() === 'ryarcanvas.online', 'CNAME must use ryarcanvas.online');

const ads = read('assets/ads.js');
for (const token of ['32158134','32158135','32158136','32158137','32158138','32158139','32158140','32158141','32158142','32158143','6b997e4bf996b1237973d98dee2d6d61','25e7c078d0fc4282500d2a5110caae32','d11254917ad2a51dbf2c932e661f9484','d0c3a6040bca13c25fab1bd9e977b3fc','3844781a942d5d37ba42cade23b523d5','05e68d571b6cce5091be2fea04188cd8','ef077883c68704acce27f91ac780ef95','1d481e65ada539638a70bd66578b04dd','fe15502fb6e9a65db86c96c3f7f93c67','9e0df12829448ca5a185956b27bb1d21']) assert(ads.includes(token), `Gaming ad token missing: ${token}`);

for (const file of htmlFiles('designbench')) {
  const text = read('designbench/' + file);
  assert(!/abscloud\.org|bauval\.org|araplhn\.org|atOptions|container-eba[0-9a-f]+/i.test(text), `Old Design Bench ad code remains in ${file}`);
  assert((text.match(/assets\/brand\.css/g) || []).length === 1, `Brand stylesheet link missing or duplicated in ${file}`);
  assert((text.match(/assets\/ads\.js/g) || []).length === 1, `Shared ad loader missing or duplicated in ${file}`);
  assert(text.includes('RYAR Craft') && text.includes('RYAR Gaming'), `Cross-tool links missing in ${file}`);
}

const craft = read('craft/index.html');
assert((craft.match(/assets\/brand\.css/g) || []).length === 1, 'Craft brand stylesheet must be linked once');
assert(craft.includes('if (urlParams.has("c"))') && craft.includes('enterReceiverMode(encodedCard)'), 'Craft receiver routing is missing');
assert(craft.includes('adLoader.src = "../assets/ads.js"'), 'Craft must load the shared ads only from Creator Mode');
assert(craft.indexOf('initCreatorMode();') < craft.indexOf('adLoader.src'), 'Craft ad loader must follow Creator Mode initialization');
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

const data = JSON.parse(read('ryargaming/data/content.json'));
for (const article of data.articles) {
  if (article.image) assert(fs.existsSync(path.join(root, 'ryargaming/public', article.image.slice(1))), `Gaming image missing: ${article.image}`);
}
for (const route of ['app/a/[slug]/page.tsx','app/g/[slug]/page.tsx','app/c/[kind]/page.tsx','app/t/[tag]/page.tsx','app/games/page.tsx','app/gta6/page.tsx','app/topics/page.tsx','app/search/page.tsx']) assert(fs.existsSync(path.join(root, 'ryargaming', route)), `Gaming route missing: ${route}`);
console.log('PASS: homepage, cross-tool links, brand CSS, exact ads, Craft receiver isolation, and Gaming assets.');
