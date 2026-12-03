// Serve a production build locally with the real /api functions, for Playwright checks.
// Usage: npm run build && node scripts/serve-local.mjs [port]
// The model key is read from the environment (AZURE_FOUNDRY_OPENAI_V1, AZURE_FOUNDRY_KEY). Without it, /api answers
// { messages: null } and the app uses its offline replies, exactly as in production with no key.
import { createServer } from 'node:http'
import { readFile, mkdtemp } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'esbuild'

const root = resolve(new URL('..', import.meta.url).pathname)
const port = Number(process.argv[2] || 4173)
const out = await mkdtemp(join(tmpdir(), 'unmatch-api-'))
const fns = {}
for (const name of ['chat', 'check']) {
  await build({ entryPoints: [join(root, 'api', `${name}.ts`)], bundle: true, platform: 'node', format: 'esm', outfile: join(out, `${name}.mjs`), logLevel: 'silent' })
  fns[name] = (await import(join(out, `${name}.mjs`))).default
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' }

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const fn = url.pathname.startsWith('/api/') && fns[url.pathname.slice(5)]
  if (fn) {
    let body = ''
    for await (const c of req) body += c
    let parsed = body
    try { parsed = JSON.parse(body || '{}') } catch { /* leave as string */ }
    const shim = {
      statusCode: 200,
      setHeader: (k, v) => res.setHeader(k, v),
      status(c) { this.statusCode = c; return this },
      json(o) { res.writeHead(this.statusCode, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)) },
    }
    return fn({ method: req.method, headers: req.headers, body: parsed }, shim)
  }
  const file = join(root, 'dist', url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname))
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(await readFile(join(root, 'dist', 'index.html')))
  }
}).listen(port, () => console.log(`http://localhost:${port}`))
