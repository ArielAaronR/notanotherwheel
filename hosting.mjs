// After each build: adds the security policy to every page and writes Netlify's _headers, robots.txt and ads.txt.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const lock = "default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; ";
// The games: only files from this site, no network calls, and no code built from text
const GAME = lock + "script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; connect-src 'none'; trusted-types local-files; require-trusted-types-for 'script'; frame-ancestors 'self'";
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const sha = s => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);

function policy(html, client) {
  const code = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/application\/ld\+json/.test(m[1])).map(m => sha(m[2]));
  // Pages with ads use the strict policy Google documents for AdSense, with hashes because the pages are static
  if (client && html.includes('class="adsbygoogle"')) return `object-src 'none'; base-uri 'none'; script-src ${code.join(' ')} 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https:; frame-ancestors 'none'`;
  return lock + (code.length ? `script-src ${code.join(' ')}; ` : '') + "style-src 'self'; font-src 'self'; img-src 'self'; frame-src 'self'; frame-ancestors 'none'";
}

export default ({ client, ads, site }) => ({
  name: 'hosting-files',
  hooks: {
    // the games are ready-made files: serve them as they are while developing
    'astro:config:setup': ({ command }) => { if (command === 'dev') cpSync(new URL('./games/', import.meta.url), new URL('./public/games/', import.meta.url), { recursive: true }); },
    'astro:build:done': ({ dir }) => {
      const root = fileURLToPath(dir), put = (f, s) => writeFileSync(join(root, f), s);
      cpSync(new URL('./games/', import.meta.url), new URL('./games/', dir), { recursive: true });
      let out = `/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups

/games/*
  Content-Security-Policy: ${GAME}
  X-Frame-Options: SAMEORIGIN
  X-Robots-Tag: noindex

/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`;
      for (const f of walk(root).filter(f => f.endsWith('.html'))) {
        const path = '/' + relative(root, f).split(sep).join('/'), html = readFileSync(f, 'utf8'), game = path.startsWith('/games/'), csp = game ? GAME : policy(html, client);
        // also inside the page itself, so it holds even on a host that ignores _headers
        const tagged = html.replace(/<meta charset="utf-8"\s*\/?>/i, m => `${m}<meta http-equiv="Content-Security-Policy" content="${esc(csp.replace(/; frame-ancestors [^;]+/, ''))}">`);
        if (tagged === html) throw new Error(`${path} has no charset tag to attach the security policy to`);
        writeFileSync(f, tagged);
        if (!game) for (const p of new Set([path, path.replace(/index\.html$/, ''), ...(path === '/index.html' ? [] : [path.replace(/(\/index)?\.html$/, '')])])) out += `\n${p}\n  Content-Security-Policy: ${csp}\n  X-Frame-Options: DENY\n`;
      }
      put('_headers', out);
      const live = !process.env.CONTEXT || process.env.CONTEXT === 'production';
      put('robots.txt', live ? `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap-index.xml\n` : 'User-agent: *\nDisallow: /\n');
      if (client) put('ads.txt', `google.com, ${client.slice(3)}, DIRECT, f08c47fec0942fa0\n`);
      console.log(`Ready for ${site}. Ads: ${ads ? 'on' : client ? 'off, ads.txt published' : 'off'}.`);
    },
  },
});
