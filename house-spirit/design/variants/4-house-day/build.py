"""Builds the static mockups for direction 4 from one data description, so the ribbon and the window light are drawn from
the day's events exactly as the app would draw them. Run: python3 build.py"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ICON = {
 'pill': '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-30 12 12)"/><path d="M9.5 7.7l5 8.6" /></svg>',
 'voice': '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>',
 'note': '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.5L20.5 7"/></svg>',
 'knock': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="13" r="3"/><path d="M12 8v2"/></svg>',
 'mic': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
 'phone': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>',
}
SP = '<img class="sp" src="../assets/spirit.png" alt="">'

def ribbon(d):
    W, H, x0, x1 = 820, 150, 20, 800
    h0, h1 = 7, 22
    X = lambda h: x0 + (h - h0) / (h1 - h0) * (x1 - x0)
    out = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{d["aria"]}">']
    # the strip of card
    out.append(f'<rect x="{x0-10}" y="70" width="{x1-x0+20}" height="40" rx="4" fill="#f6ecd6" stroke="rgb(74 48 30 / .45)"/>')
    # waking-hours shading and future
    out.append(f'<rect x="{X(d["now"]):.1f}" y="70" width="{x1+10-X(d["now"]):.1f}" height="40" fill="url(#future)"/>')
    out.append('<defs><pattern id="future" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#efe4cb"/><path d="M0 0v6" stroke="#e2d4b4" stroke-width="2"/></pattern>'
               '<pattern id="quiet" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#f6dccf"/><path d="M0 0v7" stroke="#e9b7a5" stroke-width="2.5"/></pattern></defs>')
    if d.get('quiet'):
        a, b = d['quiet']
        out.append(f'<rect x="{X(a):.1f}" y="70" width="{X(b)-X(a):.1f}" height="40" fill="url(#quiet)"/>')
        out.append(f'<text x="{(X(a)+X(b))/2:.1f}" y="95" text-anchor="middle" font-size="13" font-weight="800" fill="#8c2f1c">No voice heard</text>')
    # voice: small cut-card bars standing on the strip
    for h, s in d['voice']:
        bh = 6 + s / 60 * 34
        out.append(f'<rect x="{X(h)+4:.1f}" y="{110-bh:.1f}" width="{(x1-x0)/(h1-h0)-8:.1f}" height="{bh:.1f}" rx="2" fill="#7fa98a" stroke="rgb(40 70 45 / .5)"/>')
    # hour ticks
    for h in range(h0, h1 + 1):
        if h % 3 == 1 or h in (h0, h1):
            out.append(f'<text x="{X(h):.1f}" y="134" text-anchor="middle" font-size="13" font-weight="700" fill="#5b4a3a">{h:02d}:00</text>')
        out.append(f'<path d="M{X(h):.1f} 110v5" stroke="rgb(74 48 30 / .45)"/>')
    # doses: a capsule ticket standing on a pin above the strip; lying flat if missed; dashed if later
    for t, state, name in d['doses']:
        x = X(t)
        if state == 'taken':
            out.append(f'<path d="M{x:.1f} 70v-12" stroke="#5b4a3a" stroke-width="1.5"/><rect x="{x-9:.1f}" y="26" width="18" height="32" rx="9" fill="#3f7a4f" stroke="#24502f" stroke-width="1.2"/><path d="M{x-9:.1f} 42h18" stroke="#cfe3c8" stroke-width="2"/>')
        elif state == 'missed':
            out.append(f'<rect x="{x-16:.1f}" y="52" width="32" height="16" rx="8" fill="#c24f37" stroke="#7a2c1c" stroke-width="1.2"/><path d="M{x:.1f} 52v16" stroke="#f6c8b8" stroke-width="2"/>')
        else:
            out.append(f'<path d="M{x:.1f} 70v-12" stroke="#a8977e" stroke-width="1.5" stroke-dasharray="2 2"/><rect x="{x-9:.1f}" y="26" width="18" height="32" rx="9" fill="none" stroke="#a8977e" stroke-width="1.5" stroke-dasharray="3 3"/>')
        out.append(f'<text x="{x:.1f}" y="18" text-anchor="middle" font-size="12.5" font-weight="800" fill="#2a2118">{name}</text>')
    for t in d.get('notes', []):
        x = X(t)
        out.append(f'<g transform="translate({x-11:.1f} 40)"><rect width="22" height="16" rx="2" fill="#fbf4e4" stroke="#7a5a3a" stroke-width="1.3"/><path d="M1 1.5l10 7 10-7" fill="none" stroke="#7a5a3a" stroke-width="1.3"/></g>')
    # now
    xn = X(d['now'])
    out.append(f'<path d="M{xn:.1f} 62v56" stroke="#2a2118" stroke-width="2"/><circle cx="{xn:.1f}" cy="62" r="4" fill="#2a2118"/><text x="{xn+6:.1f}" y="146" font-size="12.5" font-weight="900" fill="#2a2118">now</text>')
    out.append('</svg>')
    return ''.join(out)

def vday(d):
    rows = []
    ev = []
    voice_hours = [h for h, sec in d['voice'] if sec > 0]
    if voice_hours: ev.append((voice_hours[0] + 0.66, 'voice', 'Up and about', 'Heard in the kitchen'))
    for t, st, name in d['doses']:
        ev.append((t, 'dose-' + st, name, {'taken': 'Taken', 'later': 'Later today', 'missed': 'Not taken'}[st]))
    for t in d.get('notes', []): ev.append((t, 'note', 'Your note', 'Played on the tablet'))
    if d.get('quiet'): ev.append((d['quiet'][0], 'quiet', 'Last voice heard', 'Quiet since then'))
    for t, k, a, b in sorted(ev):
        hh, mm = int(t), int(round((t - int(t)) * 60))
        rows.append(f'<li class="{k}"><time>{hh:02d}:{mm:02d}</time><i></i><span><b>{a}</b>{b}</span></li>')
    return '<ol class="vday">' + ''.join(rows) + '</ol>'

def windows(states):
    # positions measured on the photograph (percent of the image), left to right: door, kitchen, upstairs
    pos = [(17.6, 53.0, 5.6, 7.6), (31.8, 47.6, 6.8, 11.4), (36.8, 19.2, 6.4, 13.4)]
    out = []
    for (l, t, w, h), s in zip(pos, states):
        if s in ('on', 'off'):
            out.append(f'<i class="win {s}" style="left:{l}%;top:{t}%;width:{w}%;height:{h}%"></i>')
    return ''.join(out)

def page(title, body):
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><link rel="stylesheet" href="style.css"></head><body>{body}</body></html>'

def app(quiet):
    img = '../assets/dusk.jpg' if quiet else '../assets/toyhouse.jpg'
    if quiet:
        d = dict(now=18.5, quiet=(14.17, 18.5), voice=[(7, 34), (8, 52), (9, 20), (10, 60), (11, 28), (12, 40), (13, 18)],
                 doses=[(8.07, 'taken', 'Blood pressure'), (12.5, 'taken', 'Vitamin D'), (18, 'missed', 'Metformin')], notes=[10.7],
                 aria='Her day: voice in the morning, nothing heard since 14:10, Metformin at 18:00 not taken')
        status = '<div class="status ticket"><b><i class="dot quiet"></i>The house has gone quiet</b><span>No voice since 14:10. Metformin at 18:00 is not marked taken.</span></div>'
        right = f'''<div class="acts"><a class="btn btn-coral" href="#">{ICON["phone"]}Call Mum</a><a class="btn btn-ink" href="#">{ICON["knock"]}Knock</a></div>
<a class="btn btn-card" href="#">I've checked in</a>
<div class="ticket card"><span class="k">{ICON["pill"]}Medicines</span><span class="v">2 of 3 taken</span><span class="n">Metformin 18:00 not marked taken</span><div class="pips"><i class="ok"></i><i class="ok"></i><i class="miss"></i></div></div>
<div class="pair"><div class="ticket card"><span class="k">{ICON["voice"]}Last heard</span><span class="v">4 h 20 m</span><span class="n">At 14:10</span></div><div class="ticket card"><span class="k">{ICON["note"]}Your note</span><span class="v">Played</span><span class="n">At 10:42</span></div></div>
<div class="ticket today"><h3>Latest</h3><ol><li class="miss"><time>18:00</time><span>Metformin not taken</span></li><li><time>14:10</time><span>Last voice in the kitchen</span></li><li><time>12:31</time><span>Vitamin D taken</span></li></ol></div>'''
        wins = windows(['on', 'off', 'off'])
        ttl = 'Mum\'s house'
    else:
        d = dict(now=12.7, voice=[(7, 34), (8, 52), (9, 20), (10, 60), (11, 28), (12, 40)],
                 doses=[(8.07, 'taken', 'Blood pressure'), (12.5, 'taken', 'Vitamin D'), (18, 'later', 'Metformin')], notes=[10.7],
                 aria='Her day so far: voice every hour since 07:00, two medicines taken, Metformin at 18:00 later')
        status = '<div class="status ticket"><b><i class="dot"></i>A good day at Mum&rsquo;s</b><span>Heard in the kitchen 12 minutes ago.</span></div>'
        right = f'''<div class="ticket card"><span class="k">{ICON["pill"]}Next medicine</span><span class="v">Metformin at 18:00</span><span class="n">2 of 3 taken today</span><div class="pips"><i class="ok"></i><i class="ok"></i><i></i></div></div>
<div class="pair"><div class="ticket card"><span class="k">{ICON["voice"]}Last heard</span><span class="v">12 min</span><span class="n">In the kitchen</span></div><div class="ticket card"><span class="k">{ICON["note"]}Your note</span><span class="v">Played</span><span class="n">At 10:42</span></div></div>
<div class="ticket today"><h3>Latest</h3><ol><li><time>12:31</time><span>Vitamin D taken</span></li><li><time>10:42</time><span>Your note played</span></li><li><time>10:15</time><span>A long chat with the spirit</span></li></ol></div>
<div class="acts sticky"><a class="btn btn-ink" href="#">{ICON["knock"]}Knock</a><a class="btn btn-card" href="#">{ICON["mic"]}Leave a note</a></div>'''
        wins = windows(['on', 'on', 'future'])
        ttl = 'Mum\'s house'
    body = f'''<header class="top"><div class="ticket brand">{SP} Mum's house</div><div class="ticket who">S</div></header>
<main class="grid">
<section class="left">
  <figure class="ticket plate" style="margin:0"><div class="photo"><div class="imgwrap"><img src="{img}" alt="The paper model of Mum's house">{wins}</div></div>
  <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>{status}</figure>
  <section class="ticket ribbon"><h2>Her day <small>{'Since 07:00' if not quiet else 'Since 07:00 · now 18:30'}</small></h2>{ribbon(d)}{vday(d)}
  <div class="legend"><span><i style="background:#7fa98a"></i>Voice heard</span><span><i style="background:#3f7a4f;border-radius:6px"></i>Medicine taken</span><span><i style="border:1.5px dashed #a8977e"></i>Later</span>{'<span><i style="background:#c24f37;border-radius:6px"></i>Not taken</span>' if quiet else ''}</div></section>
</section>
<aside class="right">{right}</aside>
</main>'''
    return page(f"{ttl} · House Spirit", body)

def landing():
    d = dict(now=12.7, voice=[(7, 34), (8, 52), (9, 20), (10, 60), (11, 28), (12, 40)],
             doses=[(8.07, 'taken', 'Blood pressure'), (12.5, 'taken', 'Vitamin D'), (18, 'later', 'Metformin')], notes=[10.7], aria='An example day')
    body = f'''<header class="top"><div class="ticket brand">{SP} House Spirit</div><a class="btn btn-card" href="app.html" style="height:46px;font-size:16px">Sign in</a></header>
<main class="grid hero">
<section class="pitch"><h1>Know Mum's day is going well.</h1><p>A little spirit on her kitchen tablet reminds her about medicines and tells you if the house goes quiet.</p><a class="btn btn-ink" href="app.html">Set up Mum's house</a></section>
<section class="left">
  <figure class="ticket plate" style="margin:0"><div class="photo"><div class="imgwrap"><img src="../assets/toyhouse.jpg" alt="The paper model of a house with a little ghost waving from the window">{windows(['on','on','future'])}</div></div>
  <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i></figure>
  <section class="ticket ribbon"><h2>Her day <small>Since 07:00</small></h2>{ribbon(d)}</section>
</section>
</main>'''
    return page('House Spirit', body)

open(os.path.join(HERE, 'app.html'), 'w').write(app(False))
open(os.path.join(HERE, 'app-quiet.html'), 'w').write(app(True))
open(os.path.join(HERE, 'landing.html'), 'w').write(landing())
print('built')
