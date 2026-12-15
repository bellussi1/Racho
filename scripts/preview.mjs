// Pré-visualização local do build de produção (dist/racho/browser) com proxy /api para a API local.
// Uso: npm run build && npm run api (em outro terminal) && npm run preview
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve('dist/racho/browser');
const port = Number(process.env['RACHO_PREVIEW_PORT'] ?? 4300);
const apiTarget = new URL(process.env['RACHO_API_URL'] ?? 'http://127.0.0.1:8787');

if (!existsSync(join(root, 'index.html'))) {
  console.error('Build não encontrado em dist/racho/browser. Rode "npm run build" primeiro.');
  process.exit(1);
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

function safePath(pathname) {
  const decoded = decodeURIComponent(pathname.split('?')[0]);
  const candidate = normalize(join(root, decoded));
  return candidate === root || candidate.startsWith(root + sep) ? candidate : null;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const headers = { ...req.headers, host: apiTarget.host };
    const proxy = request(
      {
        hostname: apiTarget.hostname,
        port: apiTarget.port,
        path: url.pathname + url.search,
        method: req.method,
        headers,
      },
      (upstream) => {
        res.writeHead(upstream.statusCode ?? 502, upstream.headers);
        upstream.pipe(res);
      },
    );
    proxy.on('error', () => {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'API local indisponível.' }));
    });
    req.pipe(proxy);
    return;
  }

  let file = safePath(url.pathname);
  if (!file) {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    // Fallback para rotas do app (CSR). Em produção estática, configure 404 → index.csr.html.
    file = join(root, 'index.csr.html');
    if (!existsSync(file)) file = join(root, 'index.html');
  }
  const ext = extname(file);
  const headers = {
    'Content-Type': types[ext] ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
  // Arquivos com hash no nome podem ter cache longo; HTML e service worker, nunca.
  if (/\/[^/]+-[A-Z0-9]{8}\.(js|css)$/.test(file) || /\/media\//.test(file)) {
    headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  } else {
    headers['Cache-Control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  createReadStream(file).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Pré-visualização do Rachô em http://127.0.0.1:${port} (API: ${apiTarget.origin})`);
});
