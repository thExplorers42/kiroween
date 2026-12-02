// Local server: static files plus the same api/room.js handler used on Vercel.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import handler from './api/room.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

export const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const BLOCKED = new Set(['.kiro', 'api', 'tests', 'kiro-log', 'node_modules']);

// Pure: raw URL pathname -> { file, type } or null (answer 404).
export function resolveStaticPath(rawPath, root = ROOT) {
  if (typeof rawPath !== 'string' || !rawPath.startsWith('/')) return null;
  if (/%2f|%5c|%00/i.test(rawPath) || rawPath.includes('\\') || rawPath.includes('//')) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\') || decoded.includes('//')) return null;
  if (decoded === '/') decoded = '/index.html';
  const segments = decoded.split('/').slice(1);
  for (const seg of segments) {
    if (seg === '' || seg === '.' || seg === '..' || seg.startsWith('.')) return null;
  }
  if (BLOCKED.has(segments[0].toLowerCase())) return null;
  const type = CONTENT_TYPES[path.extname(segments[segments.length - 1]).toLowerCase()];
  if (!type) return null;
  const file = path.join(root, ...segments);
  if (!file.startsWith(root + path.sep)) return null;
  return { file, type };
}

function notFound(res) {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end('Not found');
}

async function serveStatic(req, res, pathname) {
  const target = resolveStaticPath(pathname);
  if (!target) return notFound(res);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Method not allowed');
    return;
  }
  try {
    const real = await fs.promises.realpath(target.file);
    if (!real.startsWith(ROOT + path.sep)) return notFound(res);
    const data = await fs.promises.readFile(real);
    res.statusCode = 200;
    res.setHeader('Content-Type', target.type);
    res.setHeader('Content-Length', data.length);
    res.setHeader('Cache-Control', 'no-cache');
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    notFound(res);
  }
}

export function startServer({ port = 8781 } = {}) {
  const server = http.createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0].split('#')[0];
    if (pathname === '/api/room') {
      handler(req, res).catch(() => {
        if (!res.headersSent) res.statusCode = 500;
        res.end();
      });
      return;
    }
    serveStatic(req, res, pathname);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => resolve(server));
  });
}

function parsePort(argv) {
  const i = argv.indexOf('--port');
  if (i === -1) return 8781;
  const raw = argv[i + 1];
  const n = Number(raw);
  if (!/^\d+$/.test(raw ?? '') || n < 0 || n > 65535) {
    console.error('Invalid --port value');
    process.exit(1);
  }
  return n;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await startServer({ port: parsePort(process.argv.slice(2)) });
  console.log(`Listening on http://localhost:${server.address().port}`);
}
