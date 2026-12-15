import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
let base = root;
try { await fs.access(path.join(root, 'site', 'index.html')); base = path.join(root, 'site'); } catch {}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.includes('\0')) { res.writeHead(400); res.end('Bad request'); return; }
    if (pathname === '/gaming' || pathname === '/designbench' || pathname === '/craft') { res.writeHead(301, { Location: pathname + '/' + url.search }); res.end(); return; }
    let file = path.resolve(base, '.' + pathname);
    if (!file.startsWith(base + path.sep) && file !== base) { res.writeHead(403); res.end('Forbidden'); return; }
    let stat;
    try { stat = await fs.stat(file); } catch {}
    if (stat?.isDirectory()) file = path.join(file, 'index.html');
    if (!stat && pathname.startsWith('/gaming/') && base === root) file = path.join(root, 'ryargaming', 'out', pathname.slice('/gaming/'.length) || 'index.html');
    try { stat = await fs.stat(file); } catch {}
    if (stat?.isDirectory()) file = path.join(file, 'index.html');
    let content;
    try { content = await fs.readFile(file); } catch {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      try { res.end(await fs.readFile(path.join(base, '404.html'))); } catch { res.end('Not found'); }
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(content);
  } catch {
    res.writeHead(500); res.end('Server error');
  }
});
server.listen(port, '0.0.0.0', () => console.log(`RYAR Canvas ready at http://0.0.0.0:${port} (${path.relative(root, base) || '.'})`));
