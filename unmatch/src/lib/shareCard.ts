/** Draws the shareable Clone Report card on a canvas. No photo is included. */
export async function drawShareCard(opts: { before: number; after: number; used: string[]; url: string }): Promise<Blob | null> {
  const W = 1080, H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return null
  try {
    await document.fonts.load('400 120px "Instrument Serif"')
    await document.fonts.load('700 40px Figtree')
  } catch {
    /* fonts are optional */
  }
  g.fillStyle = '#101211'
  g.fillRect(0, 0, W, H)
  // scanlines
  g.fillStyle = 'rgba(255,255,255,0.025)'
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1)

  const pad = 88
  g.fillStyle = '#9fb0a8'
  g.font = '700 30px Figtree, sans-serif'
  g.fillText('MY CLONE REPORT', pad, 150)

  g.fillStyle = '#eef2f0'
  g.font = '400 110px "Instrument Serif", serif'
  g.fillText('A scammer could', pad, 290)
  g.fillText('build me from', pad, 400)
  g.fillText('my profile.', pad, 510)

  // score
  g.font = '700 34px Figtree, sans-serif'
  g.fillStyle = '#9fb0a8'
  g.fillText('Exposure score', pad, 640)
  g.font = '700 150px Figtree, sans-serif'
  g.fillStyle = '#ff6b5e'
  g.fillText(String(opts.before), pad, 800)
  const bw = g.measureText(String(opts.before)).width
  g.fillStyle = '#6b7a73'
  g.font = '400 90px Figtree, sans-serif'
  g.fillText('→', pad + bw + 30, 785)
  g.font = '700 150px Figtree, sans-serif'
  g.fillStyle = '#7fd1a5'
  g.fillText(String(opts.after), pad + bw + 150, 800)

  g.font = '600 36px Figtree, sans-serif'
  g.fillStyle = '#c9d1cd'
  g.fillText('The clone used:', pad, 900)
  g.font = '500 36px Figtree, sans-serif'
  let y = 960
  for (const u of opts.used.slice(0, 5)) {
    g.fillStyle = '#ff6b5e'
    g.beginPath()
    g.arc(pad + 10, y - 12, 7, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#eef2f0'
    g.fillText(u, pad + 36, y)
    y += 56
  }

  g.fillStyle = '#9fb0a8'
  g.font = '600 32px Figtree, sans-serif'
  g.fillText('See what a scammer could copy from yours:', pad, H - 130)
  g.fillStyle = '#eef2f0'
  g.font = '700 38px Figtree, sans-serif'
  g.fillText(opts.url.replace(/^https?:\/\//, ''), pad, H - 76)

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'))
}
