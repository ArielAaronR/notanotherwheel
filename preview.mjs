// Local preview with the same security headers Netlify will send: npm run preview
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('dist', import.meta.url)), port = +(process.env.PORT || 8080);
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };
const rules = (await readFile(join(root, '_headers'), 'utf8')).split(/\n(?=\/)/).map(b => { const [p, ...h] = b.trim().split('\n'); return [p, h.map(l => l.trim().split(/: (.*)/s))]; });
createServer(async (q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  for (const [m, h] of rules) if (m.endsWith('*') ? p.startsWith(m.slice(0, -1)) : m === p) for (const [k, v] of h) if (k !== 'Strict-Transport-Security') r.setHeader(k, v);
  const f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  try { if (!f.startsWith(root + sep)) throw 0; const b = await readFile(f); r.writeHead(200, { 'Content-Type': type[extname(f)] || 'application/octet-stream' }).end(b); }
  catch { r.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(join(root, '404.html'))); }
}).listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
