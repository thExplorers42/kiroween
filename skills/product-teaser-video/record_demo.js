// Playwright screen recorder for product demos: visible cursor dot, smooth moves, PII blur, segment marks.
// Usage: BASE_URL=https://app.example.com node record_demo.js   (edit STEPS below)
// Out: raw/raw.webm, marks.json ([name, seconds]), stills_<name>.png. Cut with cut_from_marks.py.
const { chromium } = require('playwright');
const fs = require('fs');
const B = process.env.BASE_URL || 'http://localhost:3000';
const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
(async () => {
  fs.mkdirSync('raw', { recursive: true });
  const b = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light',
    recordVideo: { dir: 'raw', size: { width: W, height: H } } });
  await ctx.addInitScript(() => {
    const PII = /[\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d\s().-]{8,}\d/;   // emails + phone numbers
    const setup = () => {
      if (!document.body || document.getElementById('__cur')) return;
      const s = document.createElement('style');
      s.textContent = `#__cur{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
        background:rgba(255,80,40,.55);border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 2px 8px rgba(0,0,0,.3);
        pointer-events:none;transition:transform .12s;left:-50px;top:-50px}
        #__cur.down{transform:scale(.6);background:rgba(255,80,40,.9)} .__blur{filter:blur(6px)!important}`;
      document.head.appendChild(s);
      const c = document.createElement('div'); c.id = '__cur'; document.body.appendChild(c);
      addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
      addEventListener('mousedown', () => c.classList.add('down'), true);
      addEventListener('mouseup', () => c.classList.remove('down'), true);
      const blur = () => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) if (PII.test(n.textContent) && n.parentElement) n.parentElement.classList.add('__blur');
        document.querySelectorAll('input,textarea').forEach(i => { if (PII.test(i.value || '')) i.classList.add('__blur'); });
      };
      blur(); new MutationObserver(blur).observe(document.body, { subtree: true, childList: true, characterData: true });
    };
    document.addEventListener('DOMContentLoaded', setup); setInterval(setup, 300);
  });
  const page = await ctx.newPage();
  const T0 = Date.now(); const marks = [];
  const mark = n => { const t = (Date.now() - T0) / 1000; marks.push([n, t]); console.log(n, t.toFixed(2)); };
  const sleep = ms => page.waitForTimeout(ms);
  const moveTo = (x, y) => page.mouse.move(x, y, { steps: 30 });
  const click = async loc => {
    loc = loc.filter({ visible: true }).first(); await loc.scrollIntoViewIfNeeded({ timeout: 8000 });
    const bx = await loc.boundingBox({ timeout: 8000 });
    await moveTo(bx.x + bx.width / 2, bx.y + bx.height / 2); await sleep(350);
    await page.mouse.down(); await sleep(90); await page.mouse.up();
  };
  const hover = async loc => { const bx = await loc.filter({ visible: true }).first().boundingBox({ timeout: 5000 }).catch(() => null);
    if (bx) await moveTo(bx.x + bx.width / 2, bx.y + bx.height / 2); };
  const scroll = async (dy, steps = 25) => { for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await sleep(28); } };
  const waitText = async (re, sec = 40) => { for (let i = 0; i < sec * 2; i++) {
    if (re.test(await page.innerText('body').catch(() => ''))) return true; await sleep(500); } return false; };
  const go = async path => { await page.goto(B + path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); };
  const shot = n => page.screenshot({ path: `stills_${n}.png` });

  // ---- STEPS: one block per screen. Wait for REAL content before mark('x_start'); hold 1.5-2 s on the finished state.
  const STEPS = [
    async () => { await go('/'); await waitText(/./); mark('home_start'); await sleep(1800);
      await hover(page.getByRole('button').first()); await sleep(1500); await shot('home'); mark('home_end'); },
    // async () => { await click(page.getByText('Open deal', { exact: true })); await waitText(/Live/); mark('deal_start'); ... mark('deal_end'); },
  ];
  for (const s of STEPS) { try { await s(); } catch (e) { console.error('STEP ERR', e.message.slice(0, 200)); mark('error'); } }
  fs.writeFileSync('marks.json', JSON.stringify(marks));
  const v = page.video(); await ctx.close(); fs.renameSync(await v.path(), 'raw/raw.webm'); await b.close();
})();
