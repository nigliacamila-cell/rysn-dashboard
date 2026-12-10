// Local preview: `node dev-server.js` then open http://localhost:3000. Vercel does not use this file.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.status = (c) => { res.statusCode = c; return res; };
  if (url.pathname.startsWith('/api/')) {
    req.query = Object.fromEntries(url.searchParams);
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    // Without Supabase settings, saved rows come back empty so the page can still be tried.
    if (url.pathname === '/api/store' && req.method === 'GET' && !process.env.SUPABASE_URL) { res.setHeader('Content-Type', 'application/json'); return res.end('{"rows":[]}'); }
    const mod = await import('./api/' + path.basename(url.pathname) + '.js');
    return mod.default(req, res);
  }
  const file = path.join('public', url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
  try { const buf = await fs.readFile(file); res.setHeader('Content-Type', TYPES[path.extname(file)] || (file.includes('assets') ? 'image/png' : 'application/octet-stream')); res.end(buf); }
  catch (e) { res.statusCode = 404; res.end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
