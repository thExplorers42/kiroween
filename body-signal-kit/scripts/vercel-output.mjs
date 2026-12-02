// Writes .vercel/output/config.json for a Vite app built into .vercel/output/static,
// so it deploys with `vercel deploy --prebuilt`. The headers enforce the privacy
// promise in the browser: connect-src 'none' means the page cannot send data anywhere.
import { writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const app = process.cwd();
const csp = [
  "default-src 'self'",
  "script-src 'self' blob:", // AudioWorklet module is loaded from a blob URL
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:", // Vite inlines small font subsets as data URIs
  "connect-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const config = {
  version: 3,
  routes: [
    {
      src: '/(.*)',
      headers: {
        'Content-Security-Policy': csp,
        'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      },
      continue: true,
    },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: '/index.html' },
  ],
};
mkdirSync(join(app, '.vercel/output'), { recursive: true });
writeFileSync(join(app, '.vercel/output/config.json'), JSON.stringify(config, null, 2));
console.log('wrote .vercel/output/config.json');

// Ship the engine's instrument manual with every app at /manual/.
const manual = join(app, '../../engine/manual/index.html');
if (existsSync(manual)) {
  mkdirSync(join(app, '.vercel/output/static/manual'), { recursive: true });
  copyFileSync(manual, join(app, '.vercel/output/static/manual/index.html'));
  console.log('copied engine manual to /manual/');
}
