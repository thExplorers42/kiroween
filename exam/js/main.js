// Exam: scene controller. Opening poster -> hall (rules) -> room (table talk) <-> paper -> return -> ending.
import * as S from './stage.js';
import * as A from './audio.js';
import { BEATS, CAST, SEATS, YOU, shareOptions, DQ_LINES, DQ_VOICE, RULE_OF, LED_WORD } from './script.js';
import { GroupClient } from './group.js';

const $ = S.$;
const INV = 'The invigilator';
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
const face = n => `assets/img/face-0${n}.webp`;
const params = new URLSearchParams(location.search);
const debug = params.has('debug');

/* ================================================================== state */
const st = {
  mode: 'solo',            // 'solo' | 'group'
  scene: null,
  you: YOU,
  out: false,              // you are disqualified / finished
  lens: false, found: false, tool: null, paperVisits: 0, lensUses: 0,
  gone: {},                // seat -> cause
  present: new Set([1, 2, 3, 4, 5, 6, 7, 8]),
  run: 0,
  pending: null,           // script choice waiting for the player
  confirm: null,           // door / guard / hand confirm options
  heldDown: false,
  group: null,
};

/* ================================================================== clock */
const clock = { left: 4800, running: false, last: 0, shown: -1, src: null };
function renderClock() {
  const t = fmt(clock.left);
  for (const el of [$('led-hall').firstElementChild, $('led-room').firstElementChild, $('miniLed')]) if (el.textContent !== t) el.textContent = t;
}
setInterval(() => {
  const now = performance.now();
  if (clock.src) clock.left = clock.src();
  else if (clock.running) clock.left = Math.max(0, clock.left - (now - clock.last) / 1000 * (S.SPEED > 1 ? 4 : 1));
  clock.last = now;
  const sec = Math.ceil(clock.left);
  if (sec !== clock.shown) {
    clock.shown = sec; renderClock();
    if ((clock.running || clock.src) && !st.out && st.scene !== 'end' && !document.hidden) A.tick();
    if (clock.running && sec <= 0) { clock.running = false; onTimeUp(); }
  }
}, 200);
async function jumpClock(to) {
  const from = clock.left; if (to >= from) return;
  clock.running = false;
  S.on12(() => {}); // keep ticker warm
  let lastTick = 0;
  await S.tween(1500, e => {
    clock.left = S.lerp(from, to, e); renderClock();
    const now = performance.now(); if (now - lastTick > 70) { lastTick = now; A.tick(); }
  }, 'inOutSine');
  clock.left = to; clock.last = performance.now(); clock.running = true;
}

/* ================================================================== scenes */
const CAMS = {
  hall: { x: 800, y: 470, pw: 760, view: 0.68 },
  room: { x: 760, y: 470, pw: 1050, view: 0.54 },
  paper: { x: 800, y: 470, pw: 680, view: 0.62 },
  end: { x: 800, y: 430, pw: 900, view: 0.6 },
};
function show(name) {
  document.body.classList.remove('at-poster');
  for (const sc of document.querySelectorAll('.scene')) {
    const on = sc.id === 'sc-' + name;
    sc.classList.toggle('on', on);
    sc.style.opacity = on ? 1 : 0;
  }
  document.body.classList.remove('scene-hall', 'scene-room', 'scene-paper', 'scene-end');
  document.body.classList.add('scene-' + name);
  st.scene = name; aside('');
  S.setCam({ ...CAMS[name], ...(name === 'room' ? { x: S.clamp(SEATS[st.you]?.x ?? 760, 520, 1080) } : {}) });
  if (name === 'room' && S.getGeo().portrait) {
    const g = S.getGeo(), half = g.vw / g.s / 2, x = S.clamp(SEATS[st.you]?.x ?? 760, 520, 1080);
    S.setCam({ x: S.clamp(x, 996 - half, 596 + half) }); // the painted clock (616..976) stays whole
  }
  if (name === 'paper') layoutSheet();
  if (name === 'hall' || name === 'room') { requestAnimationFrame(fitLeds); setTimeout(fitLeds, 350); setTimeout(fitLeds, 1200); }
  // table talk lives in the room only, once the shared clock runs
  const g = st.group, talking = st.mode === 'group' && name === 'room' && g && ['sitting', 'return'].includes(g.phase);
  $('log').hidden = !(talking || (st.mode === 'group' && name === 'room' && st.out));
  $('talk').hidden = !(talking && !st.out && g.state?.you?.status === 'in');
  renderActions();
}
async function fadeTo(name) {
  const f = $('flash'); f.style.background = '#0b0b0c'; f.style.mixBlendMode = 'normal';
  await S.tween(220, e => (f.style.opacity = e));
  show(name);
  await S.tween(320, e => (f.style.opacity = 1 - e));
  f.style.mixBlendMode = '';
}

/* ================================================================== captions */
let holdSkip = null;
$('cap').addEventListener('click', () => { S.skip(); holdSkip && holdSkip(); });
function setCap(who, text, { faceN = null, cls = '' } = {}) {
  $('who').textContent = who || ''; $('who').className = 'who' + (who === INV ? ' inv' : '');
  $('line').className = 'line ' + cls; $('line').textContent = text || '';
  $('capFace').src = faceN ? face(faceN) : ''; $('cap').classList.toggle('has-face', !!faceN);
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('talking', faceN && +c.dataset.seat === faceN && who !== 'You'));
}
/** Show a line, typewriter it, play the voice if any, then hold long enough to read. */
async function say(who, text, { voice = null, speaker = false, faceN = null, cls = '', cut = false, run = st.run, hold = null } = {}) {
  setCap(who, '', { faceN, cls });
  const v = voice && S.SPEED === 1 ? A.voice(voice, { speaker }) : Promise.resolve();
  await S.type($('line'), text, who === INV ? 30 : 42, run);
  await v; S.alive(run);
  if (cut) return;
  const ms = hold ?? Math.min(3400, 900 + text.length * 32);
  await new Promise(res => { const t = setTimeout(res, ms / S.SPEED); holdSkip = () => { clearTimeout(t); res(); }; });
  holdSkip = null; S.alive(run);
}
const thought = (text, o = {}) => say('', text, { cls: 'thought', ...o });
// side remarks (tools, confirms, portraits) get their own line so they never interrupt the dialogue caption
let asideT = 0;
function aside(text, ms = 4600) {
  const a = $('aside'); a.textContent = text || ''; clearTimeout(asideT);
  if (text && ms) asideT = setTimeout(() => (a.textContent = ''), ms / S.SPEED);
}
const candidate = (n, text, o = {}) => say(n === st.you ? 'You' : 'Candidate ' + n, text, { faceN: n, ...o });

/* ================================================================== actions / choices */
function btn(label, onClick, cls = '') {
  const b = document.createElement('button'); b.className = 'btn ' + cls; b.type = 'button'; b.textContent = label;
  b.addEventListener('click', () => { A.unlock(); onClick(); });
  return b;
}
function renderActions() {
  const box = $('choices'), hadFocus = box.contains(document.activeElement); box.replaceChildren();
  try { return renderActionsInto(box); } finally {
    // keep keyboard focus in the dock: never let it fall back to the page (or the mute button)
    if (hadFocus || (st.scene === 'end' && st.endButtons)) (box.querySelector('.btn') || $('cap')).focus({ preventScroll: true });
    if (S.getGeo().portrait && (st.pending || st.confirm)) box.scrollIntoView({ block: 'nearest' });
  }
}
function renderActionsInto(box) {
  box.classList.toggle('pending', !!(st.confirm || st.pending));
  if (st.scene === 'end' || !st.scene) { if (st.endButtons) st.endButtons.forEach(b => box.append(b)); return; }
  const list = st.confirm || st.pending;
  if (list) { list.forEach(o => box.append(btn(o.label, o.pick, o.cls || ''))); if (st.confirm || st.scene !== 'paper') return; }
  if (st.out || st.scene === 'hall') return;
  if (st.scene === 'room') {
    if (st.mode === 'group' && st.group?.phase === 'lobby') { st.group.lobbyButtons().forEach(b => box.append(b)); return; }
    if (st.pending) return;
    box.append(btn('Look at your paper', openPaper, 'primary' + (st.nudge ? ' glow' : '')));
    box.append(btn('Raise your hand', raiseHand));
    box.append(btn('Go to the door', confirmDoor));
    box.append(btn('Speak to the guard', confirmGuard));
  } else if (st.scene === 'paper') {
    box.append(btn(st.tool === 'pencil' ? 'Put the pencil down' : 'Pick up the pencil', togglePencil));
    box.append(btn('Hold it to the light', holdToLight));
    box.append(btn('Breathe on it', breathe));
    if (st.lens) box.append(btn(st.tool === 'lens' ? 'Put the lens away' : 'Use the lens', toggleLens, st.nudgeLens && st.tool !== 'lens' ? 'glow' : ''));
    if (st.mode === 'group' && st.lens) box.append(btn('Pass the lens', () => st.group.passLens()));
    box.append(btn('Back to the room', closePaper, 'quiet wide'));
  }
}
/** Ask the player; resolves with the picked option. timeout picks `fallback` (default the first). */
function choose(options, { timeout = 0, fallback = 0, run = st.run } = {}) {
  return new Promise((res, rej) => {
    let done = false, t;
    const finish = o => { if (done) return; done = true; clearTimeout(t); st.pending = null; renderActions(); if (run !== st.run) return rej(new S.Aborted()); res(o); };
    st.pending = options.map(o => ({ ...o, pick: () => finish(o) }));
    if (timeout) t = setTimeout(() => finish(fallback < 0 ? null : options[fallback]), timeout);
    renderActions();
    const first = $('choices').querySelector('.btn'); if (first && !matchMedia('(hover: none)').matches) first.focus({ preventScroll: true });
  });
}
function setConfirm(list) { st.confirm = list; renderActions(); const b = $('choices').querySelector('.btn'); b && b.focus({ preventScroll: true }); }

/* ================================================================== room */
function buildRoom() {
  const sh = $('shrouds'); sh.replaceChildren();
  for (let n = 1; n <= 8; n++) {
    const s = SEATS[n];
    const d = document.createElement('div'); d.className = 'shroud'; d.id = 'shroud-' + n;
    const top = s.hy - 30, bottom = s.y + s.ry * 1.15; // never rise above the head into the LED
    S.place(d, s.x - s.rx * 1.3, top, s.rx * 2.6, bottom - top); sh.append(d);
    const lab = document.createElement('div'); lab.className = 'seatnum'; lab.id = 'num-' + n;
    lab.style.left = s.x + 'px'; lab.style.top = (s.hy + (s.y - s.hy) * 0.55) + 'px'; sh.append(lab); // pinned to the candidate's back
  }
  S.place($('hot-door'), 1070, 228, 172, 350);
  S.place($('hot-guard'), 1290, 250, 130, 365);
  $('hot-door').onclick = () => { A.unlock(); confirmDoor(); };
  $('hot-guard').onclick = () => { A.unlock(); confirmGuard(); };
}
function renderSeats() {
  for (let n = 1; n <= 8; n++) {
    const gone = !!st.gone[n], absent = !st.present.has(n);
    $('shroud-' + n).style.opacity = gone ? 1 : absent ? 0.92 : 0;
    const lab = $('num-' + n);
    lab.textContent = n === st.you ? n + ' · you' : String(n);
    lab.className = 'seatnum' + (n === st.you ? ' you' : '') + (gone ? ' gone' : '');
    lab.style.opacity = absent && !gone ? 0 : '';
  }
  renderRoster();
}
function renderRoster() {
  const r = $('roster'); r.replaceChildren();
  for (let n = 1; n <= 8; n++) {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.dataset.seat = n;
    const gone = st.gone[n], absent = !st.present.has(n);
    if (n === st.you) c.classList.add('you');
    if (gone) c.classList.add('gone');
    if (absent && !gone) c.classList.add('empty');
    if ((st.mode === 'solo' && n === st.you && st.lens) || (st.mode === 'group' && st.group?.lensSeat === n)) c.classList.add('lens');
    const label = n === st.you ? 'You, candidate ' + n : 'Candidate ' + n;
    c.setAttribute('aria-label', label + (gone ? ', seat empty' : absent ? ', nobody here' : ''));
    c.innerHTML = `<img alt="" src="${face(n)}"><b>${n === st.you ? 'YOU' : n}</b>`;
    c.addEventListener('click', () => {
      if (absent && !gone) return aside(`Seat ${n} is empty.`);
      const note = st.mode === 'solo' ? CAST[n].note : '';
      const who = n === st.you ? 'You' : 'Candidate ' + n;
      aside(gone ? `${who}. Gone. The seat is empty.` : note ? `${who}. ${note}` : who + '.');
    });
    r.append(c);
  }
}
async function seatEmpties(n, cause, { run = st.run, announce = true } = {}) {
  if (st.gone[n]) return;
  st.gone[n] = cause;
  const s = SEATS[n], inRoom = st.scene === 'room';
  if (inRoom) await S.moveSpot($('dark-room'), s.x, s.y - 40, 170, 600);
  A.stamp(); if (inRoom) S.flash('#ff2b1c', 320);
  const voiceId = DQ_VOICE[cause];
  const line = DQ_LINES[cause](n);
  const sh = $('shroud-' + n);
  S.tween(1600, e => (sh.style.opacity = e), 'inOutSine');
  renderRoster(); $('num-' + n).classList.add('gone');
  if (announce) {
    if (voiceId && cause !== 'left') await say(INV, line, { voice: voiceId, speaker: true, run });
    else await thought(line, { run });
  }
  doorPulse('door-room');
  if (inRoom) { S.panCam(S.clamp(SEATS[st.you]?.x ?? 760, 520, 1080), 470, 900); await S.moveSpot($('dark-room'), 800, 450, 1100, 900, false); }
}
function doorPulse(id) {
  A.door(true); $(id).classList.add('open');
  setTimeout(() => { $(id).classList.remove('open'); A.door(false); }, 1500);
}
async function vanish(n, run) {
  const bo = $('blackout');
  A.blackout(); bo.style.opacity = 1;
  st.gone[n] = 'left';
  $('shroud-' + n).style.opacity = 1; renderRoster(); $('num-' + n).classList.add('gone');
  setCap('', '');
  await S.wait(900, run);
  A.door(true); await S.wait(700, run); A.door(false);
  await S.wait(500, run);
  A.relight();
  if (S.reduced.matches) bo.style.opacity = 0;
  else for (const o of [0.2, 0.9, 0.1, 0.7, 0]) { bo.style.opacity = o; await S.wait(90, run); }
}

/* ================================================================== hall (trial sequence, blended) */
const inv = { x: -260, y: 800, k: 1, pose: 'speaking', flip: false, bob: 0, op: 1 };
const POSES = { speaking: { w: 251, h: 645, fx: 125, fy: 611 }, clock: { w: 220, h: 645, fx: 110, fy: 611 }, leaving: { w: 269, h: 635, fx: 134, fy: 601 } };
const INV_H = 560;
function placeInv() {
  const p = POSES[inv.pose], K = INV_H / p.h * inv.k;
  const el = $('inv');
  S.place(el, inv.x - p.fx * K, inv.y - p.fy * K + inv.bob, p.w * K, p.h * K);
  el.style.transform = inv.flip ? 'scaleX(-1)' : '';
  el.style.opacity = inv.op;
}
function pose(name, flip = false) { inv.pose = name; inv.flip = flip; $('inv').firstElementChild.src = `assets/img/invigilator-${name}.webp`; placeInv(); }
let walking = false;
S.on12(t => {
  if (S.reduced.matches) { inv.bob = 0; } else inv.bob = walking ? Math.round(Math.abs(Math.sin(t * 6)) * -6) : Math.round(Math.sin(t * 1.6) * 1.5);
  if (st.scene === 'hall' || st.scene === 'end') placeInv();
});
async function walk(x, y, k, dur) {
  const a = { x: inv.x, y: inv.y, k: inv.k };
  walking = true; A.footsteps(Math.max(2, Math.round(dur / 480)));
  await S.tween(dur, e => { inv.x = S.lerp(a.x, x, e); inv.y = S.lerp(a.y, y, e); inv.k = S.lerp(a.k, k, e); }, 'inOutSine');
  walking = false;
}
const SPOT = { led: [800, 336, 230], inv: [380, 540, 260], guard: [1356, 450, 175], paper: [795, 537, 150], door: [1160, 410, 175] };
const spotTo = (k, dur = 800) => S.moveSpot($('dark-hall'), ...SPOT[k], dur);

async function hall({ run, group = false } = {}) {
  show('hall'); setCap('', '');
  if (!group) { clock.running = false; clock.src = null; clock.left = 4800; }
  renderClock();
  const dk = $('dark-hall'); S.spot(dk, 800, 340, 40);
  Object.assign(inv, { x: -260, y: 800, k: 1, op: 1 }); pose('leaving');
  await S.moveSpot(dk, ...SPOT.led, 900); // the clock first
  await S.wait(300, run);
  spotTo('inv', 1400);
  await walk(380, 800, 1, 2200);               // he walks in
  S.alive(run); pose('speaking');
  await say(INV, 'Good morning. You have eighty minutes. There is one question in front of you, and one answer is required.', { voice: 'welcome', run });
  await say(INV, 'There are three rules.', { voice: 'rules', run, hold: 500 });
  spotTo('guard', 700); await S.wait(450, run);
  await say(INV, 'One. Do not speak to me, or to the guard.', { voice: 'rule1', run });
  spotTo('paper', 700); await S.wait(450, run);
  await say(INV, 'Two. Do not spoil your paper.', { voice: 'rule2', run });
  spotTo('door', 700); await S.wait(450, run);
  await say(INV, 'Three. Do not leave the room.', { voice: 'rule3', run });
  spotTo('inv', 700); await S.wait(400, run);
  await say(INV, 'Any questions?', { voice: 'anyq', run, hold: 200 });
  // the silence after the question: you could raise your hand
  const raised = await choose([{ label: 'Raise your hand', v: 'hand' }], { timeout: 3400, fallback: -1 }).then(o => o, () => null);
  S.alive(run);
  if (raised && raised.v === 'hand') {
    await say(INV, 'Yes?', { voice: 'yes', run, hold: 300 });
    const o = await choose([
      { label: 'Ask “What is the question?”', v: 'ask', cls: 'danger' },
      { label: 'Lower your hand', v: 'lower' },
    ], { timeout: 9000, fallback: 1 });
    if (o.v === 'ask') { await say('You', 'What is the question?', { faceN: st.you, run, hold: 600 }); return disqualify('spoke'); }
    setCap('', '');
  }
  pose('clock'); spotTo('led', 800); await S.wait(500, run);
  await say(INV, 'Your time starts now.', { voice: 'start', run, hold: 300 });
  S.flash('#ff2b1c', 420);
  if (!group) { clock.left = 4800; clock.last = performance.now(); clock.running = true; }
  pose('leaving'); spotTo('paper', 1200);
  setCap('', '');
  await walk(1160, 586, 0.6, 2300);
  doorPulse('door-hall');
  await S.tween(400, e => { inv.op = 1 - e; placeInv(); });
  await S.wait(600, run);
}

/* ================================================================== the invigilator returns */
async function returnScene({ run, group = false }) {
  await fadeTo('hall'); st.confirm = null;
  const dk = $('dark-hall');
  S.spot(dk, ...SPOT.door);
  Object.assign(inv, { x: 1160, y: 586, k: 0.6, op: 0 }); pose('leaving', true);
  doorPulse('door-hall');
  await S.tween(400, e => { inv.op = e; placeInv(); });
  spotTo('inv', 1600);
  await walk(380, 800, 1, 2000); S.alive(run);
  pose('speaking');
  await say(INV, 'Time is almost up.', { voice: 'almost', run, hold: 500 });
  await say(INV, 'Any questions?', { voice: 'anyq', run, hold: 300 });
  if (!group && !st.gone[2]) {
    await candidate(2, 'Yes. What is the question?', { run, hold: 600 });
    await say(INV, "I'm afraid that was your answer.", { voice: 'fail', run });
    st.gone[2] = 'failed'; A.stamp();
    await thought('Two stands up. Nobody looks at him.', { run });
    await say(INV, 'Any questions?', { voice: 'anyq', run, hold: 300 });
  }
  setCap(INV, 'Any questions?');
  const o = await choose([
    { label: 'What was the question?', v: 'question' },
    { label: 'We need more time.', v: 'time' },
    { label: 'No.', v: 'no' },
  ]);
  return o.v;
}
async function answer(v, run) {
  const words = { no: 'No.', question: 'What was the question?', time: 'We need more time.' }[v];
  await say('You', words, { faceN: st.you, cls: 'you', run, hold: 900 });
  if (st.mode === 'group') st.group.answer(v);
  if (v === 'no') return finish('pass');
  return finish('failed');
}
function onTimeUp() {
  if (st.out || st.mode !== 'solo') return;
  finish('timeout');
}

/* ================================================================== disqualification & endings */
async function disqualify(cause) {
  if (st.out) return;
  st.out = true; st.run = S.newRun(); st.pending = null; st.confirm = null; clock.running = false;
  setTool(null); renderActions();
  if (st.mode === 'group') st.group.reportOut(cause);
  A.stamp(); S.flash('#ff2b1c', 500);
  const line = DQ_LINES[cause](st.you);
  try {
    if (cause === 'left') { doorPulse(st.scene === 'room' ? 'door-room' : 'door-hall'); await thought('You stand up. You walk to the door. Nobody stops you.', { run: st.run }); }
    else await say(INV, line, { voice: DQ_VOICE[cause], speaker: st.scene !== 'hall', run: st.run });
  } catch (e) { if (!(e instanceof S.Aborted)) throw e; }
  ending(cause);
}
async function finish(kind) {
  if (st.out && kind !== 'pass' && kind !== 'failed' && kind !== 'timeout') return;
  st.out = true; st.run = S.newRun(); clock.running = false; st.pending = null; st.confirm = null; renderActions();
  const run = st.run;
  try {
    if (kind === 'pass') await say(INV, 'Thank you. You may go.', { voice: 'pass', run, hold: 1200 });
    else if (kind === 'failed') { A.stamp(); await say(INV, "I'm afraid that was your answer.", { voice: 'fail', run, hold: 900 }); }
    else if (kind === 'timeout') { A.stamp(); clock.left = 0; renderClock(); await say(INV, 'Time.', { voice: 'time', run, hold: 900 }); }
  } catch (e) { if (!(e instanceof S.Aborted)) throw e; }
  ending(kind);
}
async function ending(kind) {
  const run = st.run;
  st.endButtons = null;
  const pass = kind === 'pass';
  $('endWord').textContent = pass ? fmt(clock.left) : LED_WORD[kind] || '00:00'; // set before the fade so the last ending never flashes
  $('endSub').textContent = 'CANDIDATE ' + st.you;
  await fadeTo('end');
  $('endPlate').style.filter = pass ? 'grayscale(1) brightness(1.15) contrast(1.05)' : '';
  $('led-end').classList.toggle('calm', pass);
  S.fitText($('endWord'), 130, 40);
  $('door-end').classList.toggle('open', pass);
  $('endGuard').classList.toggle('on', !pass && kind !== 'timeout');
  // the guard waits by the door when you are sent out
  Object.assign(inv, { x: -400, op: 0 }); placeInv();
  S.spot($('dark-end'), 800, 420, pass ? 1200 : 420);
  setCap('', '');
  const sumLine = st.mode === 'group' ? st.group.summary() : '';
  try {
    if (pass) {
      await thought('Question 1.', { run, hold: 1100 });
      await thought('Any questions?', { run, hold: 1100 });
      await say('You', 'No.', { faceN: st.you, cls: 'you', run, hold: 1400 });
      await thought('A practice sitting. Not an official exam.' + (sumLine ? ' ' + sumLine : ''), { run, hold: 400 });
    } else {
      await say(INV, DQ_LINES[kind](st.you), { run, hold: 600 });
      await thought(RULE_OF[kind] + (sumLine ? ' ' + sumLine : ''), { run, hold: 300 });
    }
  } catch (e) { if (!(e instanceof S.Aborted)) throw e; return; }
  st.endButtons = [btn('Sit again', restartSolo, 'primary'), btn('Sit with others', () => { location.href = location.pathname + '?together=1'; })];
  if (st.mode === 'group' && st.group.phase !== 'ended') st.endButtons.push(btn('Watch the room', () => st.group.watch(), 'quiet'));
  renderActions();
}
function restartSolo() {
  if (st.mode === 'group') { location.href = location.pathname + '?again=1'; return; }
  Object.assign(st, { out: false, lens: false, found: false, tool: null, paperVisits: 0, lensUses: 0, gone: {}, pending: null, confirm: null, nudge: false, nudgeLens: false, endButtons: null });
  $('endPlate').style.filter = '';
  const ctx = $('ink').getContext('2d'); ctx.clearRect(0, 0, 600, 700);
  sheetDirty = false;
  startSolo();
}

/* ================================================================== room actions (the three rules, tempting) */
function confirmDoor() {
  if (st.out) return;
  aside('The door is not locked.', 0);
  setConfirm([
    { label: 'Open the door', cls: 'danger', pick: () => { st.confirm = null; disqualify('left'); } },
    { label: 'Stay in your seat', pick: () => { st.confirm = null; aside(''); renderActions(); } },
  ]);
}
function confirmGuard() {
  if (st.out) return;
  aside('The guard looks straight ahead.', 0);
  setConfirm([
    { label: 'Say “Excuse me, how long is left?”', cls: 'danger', pick: () => { st.confirm = null; say('You', 'Excuse me, how long is left?', { faceN: st.you, hold: 400 }).catch(() => {}).then(() => disqualify('spoke')); } },
    { label: 'Say nothing', pick: () => { st.confirm = null; aside(''); renderActions(); } },
  ]);
}
function raiseHand() {
  if (st.out) return;
  if (S.SPEED === 1) A.voice('yes', { speaker: true }); aside('From the speaker: “Yes?”', 0);
  setConfirm([
    { label: 'Ask “What is the answer?”', cls: 'danger', pick: () => { st.confirm = null; say('You', 'What is the answer?', { faceN: st.you, hold: 400 }).catch(() => {}).then(() => disqualify('spoke')); } },
    { label: 'Lower your hand', pick: () => { st.confirm = null; aside(''); renderActions(); } },
  ]);
}

/* ================================================================== paper */
const sheet = $('sheet'), ink = $('ink'), ictx = ink.getContext('2d');
let Hm = null, Hi = null, sheetDirty = false;
const LAND_QUAD = [[285, 208], [1060, 86], [1418, 900], [439, 900]];
function layoutSheet() {
  const g = S.getGeo();
  let q = LAND_QUAD;
  if (g.portrait) {
    const vx0 = -g.left / g.s, vx1 = (g.vw - g.left) / g.s, vy0 = -g.top / g.s, vy1 = (g.viewH - g.top) / g.s;
    const cx = (vx0 + vx1) / 2, cy = (vy0 + vy1) / 2 + 6;
    const w = Math.min((vx1 - vx0) * 0.86, (vy1 - vy0) * 0.9 * 600 / 700), h = w * 700 / 600;
    const a = -2.2 * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * sn, cy + x * sn + y * c]);
  }
  const { m, css } = S.quadMatrix(600, 700, q);
  Hm = m; Hi = S.invert3(m);
  sheet.style.transform = css;
  if (magSheet) magSheet.style.transform = css;
  $('hot-pencil').hidden = g.portrait;
}
S.onLayout(() => { if (st.scene === 'paper') layoutSheet(); });
// lens contents: a clone of the sheet (print only) over a copy of the plate
const magSheet = sheet.cloneNode(true); magSheet.removeAttribute('id');
magSheet.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
magSheet.querySelector('canvas').remove();
magSheet.querySelector('.print').remove(); // the print is drawn crisp, at lens scale, by lensAt()
$('magSheet').append(magSheet);
const magText = document.createElement('div'); magText.className = 'magtext'; magText.textContent = 'Question 1.';
$('lens').querySelector('.glass').append(magText);

function toLocal(cx, cy) { const p = S.toStage(cx, cy); return { ...S.applyH(Hi, p.x, p.y), sx: p.x, sy: p.y }; }
const inSheet = p => p.x >= 0 && p.x <= 600 && p.y >= 0 && p.y <= 700;

async function openPaper() {
  if (st.out) return;
  st.nudge = false; st.paperVisits++;
  A.paper(); await fadeTo('paper');
  if (st.paperVisits === 1) aside(st.mode === 'group' ? 'Blank. Both sides.' : 'Blank. Both sides. Just the pencil beside it.');
}
async function closePaper() { setTool(null); A.paper(); await fadeTo('room'); }
function setTool(t) {
  st.tool = t;
  sheet.classList.toggle('pencil', t === 'pencil');
  $('lens').classList.toggle('on', t === 'lens');
  if (t === 'lens') { st.lensUses++; A.lensClink(); const c = S.applyH(Hm, 300, 330); lensAt(c.x, c.y); }
  renderActions();
}
function togglePencil() {
  if (st.tool === 'pencil') { setTool(null); aside('You put the pencil down.'); return; }
  setTool('pencil');
  aside('The pencil is in your hand.', 0);
}
function toggleLens() {
  if (st.tool === 'lens') return setTool(null);
  st.nudgeLens = false; setTool('lens');
  aside(S.getGeo().portrait || matchMedia('(hover: none)').matches ? 'Drag the lens across the sheet.' : 'Move the lens across the sheet.');
}
async function holdToLight() {
  setTool(null);
  $('paperPlate').classList.add('lit'); sheet.style.filter = 'brightness(1.25)';
  A.paper();
  aside('Held to the light: no watermark, no hidden lines. Just paper.');
  await new Promise(r => setTimeout(r, 2600 / S.SPEED));
  $('paperPlate').classList.remove('lit'); sheet.style.filter = '';
}
let fogging = false;
async function breathe() {
  if (fogging) return; fogging = true; setTool(st.tool === 'lens' ? null : st.tool);
  A.fog();
  const fog = $('fog'), gh = $('ghost');
  await S.tween(700, e => { fog.style.opacity = e; gh.style.opacity = e * 0.55; });
  aside('Something swims up in the mist. Lines. Almost letters.');
  await new Promise(r => setTimeout(r, 1700 / S.SPEED));
  await S.tween(2600, e => { fog.style.opacity = 1 - e; gh.style.opacity = 0.55 * (1 - e); }, 'inCubic');
  fogging = false;
}
// lens geometry
let lensP = { x: 800, y: 450 }, dwell = 0;
const Q1 = { x: 60, y: 33 };
function lensAt(x, y) {
  const g = S.getGeo();
  lensP = { x, y };
  const R = (g.portrait ? 78 : 88) / g.s;           // glass radius in stage px
  const local = S.applyH(Hi, x, y);
  const nb = S.applyH(Hm, local.x + 10, local.y);    // local->stage scale near the lens
  const k = Math.hypot(nb.x - x, nb.y - y) / 10;
  const Z = S.clamp(24 / (4.6 * k * g.s), 2.6, 9);  // print reads at ~24px on screen
  const glass = $('lens').querySelector('.glass'), img = $('lens').querySelector('img');
  S.place(glass, x - R, y - R, R * 2, R * 2);
  for (const l of glass.querySelectorAll('.mag')) { l.style.left = -(x - R) + 'px'; l.style.top = -(y - R) + 'px'; l.style.transformOrigin = `${x}px ${y}px`; l.style.transform = `scale(${Z})`; }
  const kk = R / 96;
  S.place(img, x - 112 * kk, y - 112 * kk, 392 * kk, 418 * kk);
  // crisp print under the glass: same place and angle as on the sheet, magnified about the lens centre
  const q0 = S.applyH(Hm, 40, 30), q1 = S.applyH(Hm, 140, 30), q2 = S.applyH(Hm, 40, 36.5);
  const ang = Math.atan2(q1.y - q0.y, q1.x - q0.x);
  const fsz = Math.hypot(q2.x - q0.x, q2.y - q0.y) * Z;
  magText.style.left = (R + (q0.x - x) * Z) + 'px'; magText.style.top = (R + (q0.y - y) * Z) + 'px';
  magText.style.fontSize = fsz + 'px'; magText.style.transformOrigin = '0 0'; magText.style.transform = `rotate(${ang}rad)`;
  // is the print under the glass?
  const field = R / Z / k;
  if (Math.hypot(local.x - Q1.x, local.y - Q1.y) < field * 0.7) {
    if (!dwell) dwell = performance.now();
    else if (!st.found && performance.now() - dwell > 450) discover();
  } else dwell = 0;
}
setInterval(() => { if (st.tool === 'lens' && dwell && !st.found) lensAt(lensP.x, lensP.y); }, 120);
async function discover() {
  st.found = true; st.nudgeLens = false;
  A.bed(0, 0.2); S.flash('#ece8de', 260);
  try {
    aside('In the corner, smaller than a grain of salt: “Question 1.”', 0);
    await new Promise(r => setTimeout(r, 2200 / S.SPEED));
    if (S.SPEED === 1) A.voice('anyq', { echo: true });
    aside('In the corner, smaller than a grain of salt: “Question 1.”  …Any questions?', 9000);
    await new Promise(r => setTimeout(r, 2000 / S.SPEED));
  } catch { /* scene changed */ }
  A.bed(1, 1);
  if (st.mode === 'group') st.group.found();
}

let drawing = null;
const stageEl = $('sc-paper');
stageEl.addEventListener('pointerdown', ev => {
  if (st.scene !== 'paper' || st.out) return;
  const p = toLocal(ev.clientX, ev.clientY);
  if (st.tool === 'pencil' && inSheet(p)) {
    drawing = { x: p.x, y: p.y, len: 0, id: ev.pointerId }; stageEl.setPointerCapture(ev.pointerId); ev.preventDefault();
  } else if (st.tool === 'lens') {
    stageEl.setPointerCapture(ev.pointerId); moveLensTo(ev);
  }
});
stageEl.addEventListener('pointermove', ev => {
  if (st.scene !== 'paper') return;
  if (drawing && ev.pointerId === drawing.id) {
    const p = toLocal(ev.clientX, ev.clientY);
    ictx.strokeStyle = 'rgba(40,38,36,.85)'; ictx.lineWidth = 2.2; ictx.lineCap = 'round';
    ictx.beginPath(); ictx.moveTo(drawing.x, drawing.y); ictx.lineTo(p.x, p.y); ictx.stroke();
    drawing.len += Math.hypot(p.x - drawing.x, p.y - drawing.y); drawing.x = p.x; drawing.y = p.y;
    if (drawing.len > 3 && !sheetDirty) { sheetDirty = true; A.scratch(); }
  } else if (st.tool === 'lens' && (ev.pointerType === 'mouse' || ev.buttons)) moveLensTo(ev);
});
const endStroke = () => { if (drawing) { drawing = null; if (sheetDirty) setTimeout(() => disqualify('spoiled'), 350); } };
stageEl.addEventListener('pointerup', endStroke);
stageEl.addEventListener('pointercancel', endStroke);
function moveLensTo(ev) {
  const lift = ev.pointerType === 'touch' ? 80 : 0; // keep the glass above the finger
  const p = S.toStage(ev.clientX, ev.clientY - lift);
  lensAt(p.x, p.y);
}
$('hot-pencil').addEventListener('click', () => { A.unlock(); togglePencil(); });
S.place($('hot-pencil'), 1110, 700, 500, 80);
$('hot-pencil').style.transform = 'rotate(29.6deg)';

// keyboard: letters with the pencil up are written on the sheet; arrows move the lens
addEventListener('keydown', ev => {
  if (ev.target.closest('input, textarea')) return;
  A.unlock();
  if (st.scene === 'paper' && !st.out) {
    if (st.tool === 'pencil' && ev.key.length === 1 && /\S/.test(ev.key) && !ev.metaKey && !ev.ctrlKey) {
      ictx.font = '22px "Special Elite"'; ictx.fillStyle = 'rgba(40,38,36,.85)'; ictx.fillText(ev.key, 290, 330);
      sheetDirty = true; A.scratch(); setTimeout(() => disqualify('spoiled'), 350); return;
    }
    if (st.tool === 'lens' && ev.key.startsWith('Arrow')) {
      const d = 14 / S.getGeo().s * (ev.shiftKey ? 3 : 1);
      lensAt(lensP.x + (ev.key === 'ArrowRight' ? d : ev.key === 'ArrowLeft' ? -d : 0), lensP.y + (ev.key === 'ArrowDown' ? d : ev.key === 'ArrowUp' ? -d : 0));
      ev.preventDefault(); return;
    }
    if (ev.key === 'Escape') { if (st.tool) setTool(null); else closePaper(); }
  }
  if ((ev.key === ' ' && st.scene && !ev.target.closest('#dock button, #mute')) || (ev.key === 'Escape' && st.scene && st.scene !== 'paper')) { S.skip(); holdSkip && holdSkip(); ev.preventDefault(); }
  // arrow keys walk the choices
  const bs = [...$('choices').querySelectorAll('.btn')], i = bs.indexOf(document.activeElement);
  if (i >= 0 && /^Arrow(Up|Down|Left|Right)$/.test(ev.key)) { const d = /Up|Left/.test(ev.key) ? -1 : 1; bs[(i + d + bs.length) % bs.length].focus(); ev.preventDefault(); }
});

/* ================================================================== solo runner */
async function doSteps(steps, run) {
  for (const step of steps) {
    S.alive(run);
    if (step.pause) { await S.wait(step.pause, run); continue; }
    if (step.who) {
      if (st.gone[step.who]) continue;
      await candidate(step.who, step.text, { run, cut: step.cut });
      continue;
    }
    if (step.you) {
      const opts = step.you === 'share' ? shareOptions(st.found) : step.you;
      const o = await choose(opts, { timeout: step.timeout || 0, run });
      if (o.say) await say('You', o.say, { faceN: st.you, cls: 'you', run });
      if (o.then) await doSteps(o.then, run);
      continue;
    }
    switch (step.do) {
      case 'scratch': A.scratch(); await S.wait(700, run); break;
      case 'tear': A.paper(); A.scratch(); await S.wait(500, run); break;
      case 'dq': await seatEmpties(step.seat, step.cause, { run }); break;
      case 'vanish': await vanish(step.seat, run); break;
      case 'lens': st.lens = true; st.nudgeLens = true; A.lensClink(); renderRoster(); await thought('The glasses are yours now. One lens is strong.', { run }); renderActions(); break;
      case 'nudgePaper': {
        const want = step.lens ? () => st.lensUses > 0 || st.found : () => st.paperVisits > 0;
        if (want()) break;
        st.nudge = !step.lens; renderActions();
        const t0 = Date.now();
        while (!want() && Date.now() - t0 < step.timeout / S.SPEED) await S.wait(400, run);
        st.nudge = false; renderActions();
        if (st.scene === 'paper' && !step.lens) { while (st.scene === 'paper' && Date.now() - t0 < (step.timeout + 20000) / S.SPEED) await S.wait(400, run); }
        break;
      }
      case 'hintLens':
        if (!st.found && !st.gone[8]) await candidate(8, 'Five. My glasses. Not the middle of the sheet. The corners.', { run });
        else if (!st.found) await thought('The glasses. The corners.', { run });
        break;
      case 'return': {
        // let the last minutes run in real time while he comes back
        const v = await returnScene({ run });
        await answer(v, run);
        return;
      }
    }
  }
}
async function startSolo() {
  st.mode = 'solo'; st.you = YOU; st.present = new Set([1, 2, 3, 4, 5, 6, 7, 8]);
  st.run = S.newRun(); const run = st.run;
  buildRoom(); renderSeats();
  try {
    await hall({ run });
    if (st.out) return;
    await fadeTo('room'); setCap('', '');
    S.spot($('dark-room'), 800, 450, 1100);
    for (const beat of BEATS) {
      S.alive(run);
      await jumpClock(beat.at);
      await doSteps(beat.steps, run);
      await S.wait(2200, run);
    }
  } catch (e) { if (!(e instanceof S.Aborted)) console.error(e); }
}

/* ================================================================== opening poster */
async function opening() {
  const strip = $('strip');
  for (let n = 1; n <= 8; n++) { const f = document.createElement('figure'); f.innerHTML = `<img alt="" src="${face(n)}">`; strip.append(f); }
  const spans = [...$('title').children];
  await S.wait(350);
  for (const s of spans) {
    if (!S.reduced.matches) for (let k = 0; k < 3; k++) { s.classList.toggle('lit'); await S.wait(50 + Math.random() * 60); }
    s.classList.add('lit'); await S.wait(S.reduced.matches ? 60 : 120);
  }
  const figs = [...strip.children], order = [3, 0, 6, 2, 5, 1, 7, 4];
  for (const i of order) { S.tween(500, e => (figs[i].style.opacity = e * 0.95)); await S.wait(110); }
  S.tween(900, e => { $('tag').style.opacity = e; document.querySelector('.poster-actions').style.opacity = e; });
  if (!S.reduced.matches) S.on12(() => { if (document.body.classList.contains('at-poster')) spans[2].style.opacity = Math.random() < 0.03 ? 0.25 : 1; });
}
let started = false;
async function begin() {
  if (started) return; started = true;
  A.unlock(); A.preload(['welcome', 'rules', 'rule1', 'rule2', 'rule3', 'anyq', 'yes', 'start', 'dq-spoil', 'dq-spoke', 'almost', 'pass', 'fail', 'time']);
  S.flash('#fff', 260);
  const P = $('poster');
  await S.tween(500, e => (P.style.opacity = 1 - e));
  P.style.opacity = ''; show('hall');
  if (st.group) return st.group.enter();
  startSolo();
}
$('begin').addEventListener('click', begin);
$('paperHit').onclick = begin;
$('together').addEventListener('click', () => { A.unlock(); $('howlong').hidden = false; $('howlong').querySelector('.btn.primary').focus(); });
$('howlongClose').addEventListener('click', () => { $('howlong').hidden = true; $('together').focus(); });
for (const b of $('howlong').querySelectorAll('[data-min]')) b.addEventListener('click', async () => {
  b.disabled = true;
  try {
    st.group = new GroupClient(ui);
    await st.group.create(+b.dataset.min);
    $('howlong').hidden = true;
    begin();
  } catch (e) { toast(e.message || 'Could not open a room. Try again.'); b.disabled = false; st.group = null; }
});
// mute
const muteBtn = $('mute');
function syncMute() { muteBtn.setAttribute('aria-pressed', String(A.isMuted())); muteBtn.setAttribute('aria-label', A.isMuted() ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'); }
muteBtn.addEventListener('click', () => { A.unlock(); A.setMuted(!A.isMuted()); syncMute(); });
syncMute();
addEventListener('pointerdown', () => A.unlock(), { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) A.bed(0, 0.2); else A.bed(1, 0.6); });

function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }

/* ================================================================== the UI surface the group client drives */
const ui = {
  st, clock, $, S, A, show, fadeTo, setCap, say, thought, candidate, btn, choose, renderActions, renderSeats, renderRoster,
  seatEmpties, hall, returnScene, answer, disqualify, finish, ending, openPaper, toast, fmt, face, INV, buildRoom, renderClock,
};

/* ================================================================== boot */
$('stage').append($('blackout'));
S.layout();
const fitLeds = () => { for (const id of ['led-hall', 'led-room']) if ($(id).clientWidth) S.fitText($(id), 150, 60); };
document.fonts?.ready.then(fitLeds);
document.fonts?.addEventListener?.('loadingdone', fitLeds);
for (const el of document.querySelectorAll('[data-slot]')) { const [x, y, w, h] = el.dataset.slot.split(',').map(Number); S.place(el, x, y, w, h); }
placeInv();
const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
if (room.length === 4) {
  st.group = new GroupClient(ui);
  $('joinPanel').hidden = false; $('together').hidden = true;
  $('joinLine').textContent = `Room ${room}. A sitting is waiting for you.`;
  $('begin').textContent = 'take your seat';
  $('begin').removeEventListener('click', begin);
  const join = async () => {
    $('begin').disabled = true;
    try { await st.group.join(room); begin(); } catch (e) { toast(e.message || 'Could not join that room.'); $('begin').disabled = false; }
  };
  $('begin').addEventListener('click', join);
  $('paperHit').onclick = join;
}
if (params.has('together')) setTimeout(() => $('together').click(), 600);
opening();
if (debug) window.__exam = { fitLeds, st, clock, ui, S, finish, disqualify, discover, lensAt, toStageQ1: () => S.applyH(Hm, Q1.x, Q1.y) };

// tapping the painted scene during the rules moves the caption on, like Space
$('view').addEventListener('click', () => { if (st.scene === 'hall') { S.skip(); holdSkip && holdSkip(); } });
