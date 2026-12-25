import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');

await fs.rm(site, { recursive: true, force: true });
await fs.mkdir(site, { recursive: true });
for (const file of ['index.html', '404.html', 'sitemap.xml', 'robots.txt', 'CNAME', '.nojekyll', 'favicon.ico', '_redirects']) {
  await fs.copyFile(path.join(root, file), path.join(site, file));
}
await fs.cp(path.join(root, 'fonts'), path.join(site, 'fonts'), { recursive: true });
await fs.cp(path.join(root, 'assets'), path.join(site, 'assets'), { recursive: true });
await fs.cp(path.join(root, 'designbench'), path.join(site, 'designbench'), {
  recursive: true,
  filter: (source) => !['node_modules', 'package.json', 'netlify.toml', 'scripts'].includes(path.basename(source)),
});
await fs.cp(path.join(root, 'craft'), path.join(site, 'craft'), {
  recursive: true,
  filter: (source) => !['node_modules', 'package.json'].includes(path.basename(source)),
});
await fs.cp(path.join(root, 'commerce'), path.join(site, 'commerce'), { recursive: true });
// RYAR Clipping (clean URL /clipping/) and legacy redirect pages (/ryar-clipping/, /ryar-craft/, /ryar-designbench/).
for (const dir of ['clipping', 'ryar-clipping', 'ryar-craft', 'ryar-designbench']) {
  try { await fs.access(path.join(root, dir, 'index.html')); } catch { continue; }
  await fs.cp(path.join(root, dir), path.join(site, dir), { recursive: true });
}
console.log(`Assembled the unified static site at ${path.relative(root, site)}/`);
