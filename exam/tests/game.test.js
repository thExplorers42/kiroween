import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FRAGMENTS,
  CODE_ALPHABET,
  advance,
  applyAction,
  assignFragments,
  clockAt,
  createRoom,
  isValidMinutes,
  join,
  normalizeCode,
  view,
} from '../api/_lib/game.js';

// mulberry32
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RUNS = 200;
function forAll(name, body) {
  test(name, () => {
    for (let i = 0; i < RUNS; i++) {
      const seed = 1000 + i;
      try {
        body(makeRng(seed), i);
      } catch (e) {
        e.message = `seed=${seed} iteration=${i}: ${e.message}`;
        throw e;
      }
    }
  });
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const TEXT_BITS = ['a', 'b', ' ', 'é', '日', '😀', 'x'];
function randomText(rng) {
  const mode = int(rng, 0, 5);
  if (mode === 0) return '';
  if (mode === 1) return ' '.repeat(int(rng, 1, 5));
  if (mode === 2) return 'a'.repeat(int(rng, 238, 242));
  let s = '';
  for (let i = int(rng, 1, 30); i > 0; i--) s += pick(rng, TEXT_BITS);
  return s;
}

const T0 = 1_700_000_000_000;
const MINUTES = [10, 20, 80];
const D = (room) => room.minutes * 60000;

// Drive the public API: create, join to `seats`, start, advance to `phase`.
function buildRoom(rng, { seats = int(rng, 1, 8), minutes = pick(rng, MINUTES), phase = 'sitting' } = {}) {
  let room = createRoom({ minutes, now: T0, rng });
  for (let i = 1; i < seats; i++) room = join(room, T0, rng).room;
  const started = applyAction(room, 1, 'start', { solo: seats === 1 }, T0);
  assert.equal(started.error, undefined);
  room = started.room;
  const now =
    phase === 'briefing' ? T0 + 1000
    : phase === 'sitting' ? room.startAt + int(rng, 1, 1000)
    : phase === 'return' ? room.returnAt + int(rng, 0, 1000)
    : room.endsAt;
  room = advance(room, now);
  assert.equal(room.phase, phase);
  return { room, now };
}

// advance + action, as the endpoint does
const act = (room, seat, action, payload, now) => applyAction(advance(room, now), seat, action, payload, now);
const inSeats = (room) => room.seats.filter((s) => s.status === 'in').map((s) => s.seat);

// ---------- 6.2 fragments ----------

test('fragment texts are the eight fixed strings', () => {
  assert.equal(FRAGMENTS.length, 8);
  assert.equal(FRAGMENTS[0], 'He said there is one question in front of you. He never said it was written down.');
  assert.equal(FRAGMENTS[1], "The clock started when he said 'now', not when you sat down.");
  assert.equal(FRAGMENTS[2], 'He asked the room something just before he left. Nobody answered him.');
  assert.equal(FRAGMENTS[3], 'Your sheet is not completely blank. Something very small is printed near a corner.');
  assert.equal(FRAGMENTS[4], 'The guard has not moved once. He only moves when someone breaks a rule.');
  assert.equal(FRAGMENTS[5], "Rule two was: do not write until you know the question. 'Until.'");
  assert.equal(FRAGMENTS[6], 'You held the sheet to the light. Nothing. It is ordinary paper.');
  assert.equal(
    FRAGMENTS[7],
    'You have sat one of these before. The question is in hidden ink: warm the sheet with your breath and trace what comes up.',
  );
});

test('assignFragments edge cases', () => {
  assert.deepEqual(assignFragments([3, 1, 2, 7, 0, 4, 5, 6], 1), [7]);
  assert.deepEqual(assignFragments([3, 7, 2, 1, 0, 4, 5, 6], 3), [3, 7, 2]);
  assert.deepEqual(assignFragments([3, 1, 2, 7, 0, 4, 5, 6], 3), [3, 1, 7]);
  assert.deepEqual(assignFragments([3, 1, 2, 7, 0, 4, 5, 6], 8), [3, 1, 2, 7, 0, 4, 5, 6]);
});

// ---------- 6.3 phase and clock boundaries ----------

test('phase and clock at the six boundary instants for 10, 20 and 80 minutes', () => {
  for (const minutes of MINUTES) {
    const rng = makeRng(minutes);
    let room = createRoom({ minutes, now: T0, rng });
    room = applyAction(room, 1, 'start', { solo: true }, T0).room;
    const { startAt, returnAt, endsAt } = room;
    const Dm = minutes * 60000;
    assert.equal(startAt, T0 + 40000);
    assert.equal(returnAt, startAt + (Dm * 75) / 80);
    assert.equal(endsAt, startAt + Dm);
    const at = (t) => {
      const r = advance(room, t);
      return [r.phase, view(r, 1, t).clock];
    };
    assert.deepEqual(at(startAt - 1), ['briefing', Math.max(0, Math.round(4800 * (1 + 1 / Dm)))]);
    assert.deepEqual(at(startAt), ['sitting', 4800]);
    assert.deepEqual(at(returnAt - 1), ['sitting', Math.round(4800 * (1 - (returnAt - 1 - startAt) / Dm))]);
    assert.deepEqual(at(returnAt), ['return', 300]);
    assert.deepEqual(at(endsAt - 1), ['return', Math.round(4800 * (1 / Dm))]);
    assert.deepEqual(at(endsAt), ['ended', 0]);
  }
});

// ---------- 6.4 disqualification ----------

test('spoiled, spoke (both targets), left and timeout set status and event kind', () => {
  const cases = [
    ['spoil', {}, 'spoiled'],
    ['speak', { to: 'invigilator' }, 'spoke'],
    ['speak', { to: 'guard' }, 'spoke'],
    ['leave', {}, 'left'],
  ];
  for (const [action, payload, kind] of cases) {
    const { room, now } = buildRoom(makeRng(5), { seats: 3, phase: 'sitting' });
    const out = act(room, 2, action, payload, now + 10);
    assert.equal(out.error, undefined);
    assert.equal(out.room.seats[1].status, kind);
    const ev = out.room.events.at(-1);
    assert.equal(ev.kind, kind);
    assert.equal(ev.seat, 2);
  }
  const { room } = buildRoom(makeRng(6), { seats: 3, phase: 'return' });
  const ended = advance(room, room.endsAt);
  assert.equal(ended.phase, 'ended');
  assert.ok(ended.seats.every((s) => s.status === 'timeout'));
  const kinds = ended.events.map((e) => e.kind);
  assert.equal(kinds.filter((k) => k === 'timeout').length, 3);
  assert.equal(kinds.at(-1), 'end');
});

// ---------- 6.5 lens ----------

test('lens pass, non-holder, bad target, reassignment on departure', () => {
  const { room, now } = buildRoom(makeRng(9), { seats: 4, phase: 'sitting' });
  const holder = room.lensSeat;
  const other = inSeats(room).find((s) => s !== holder);
  const passed = act(room, holder, 'lens', { toSeat: other }, now);
  assert.equal(passed.room.lensSeat, other);
  assert.deepEqual(
    { kind: passed.room.events.at(-1).kind, seat: passed.room.events.at(-1).seat },
    { kind: 'lens', seat: other },
  );
  assert.equal(act(room, other, 'lens', { toSeat: holder }, now).error, 'no_lens');
  const gone = act(room, other, 'leave', {}, now).room;
  assert.equal(act(gone, holder, 'lens', { toSeat: other }, now).error, 'bad_target');
  assert.equal(act(room, holder, 'lens', { toSeat: 99 }, now).error, 'bad_target');
  const left = act(room, holder, 'leave', {}, now).room;
  assert.equal(left.lensSeat, inSeats(left)[0]);
  assert.equal(left.events.at(-1).kind, 'lens');
});

// ---------- 6.6 answers ----------

test('answer no passes, question and time fail', () => {
  for (const [answer, status] of [['no', 'passed'], ['question', 'failed'], ['time', 'failed']]) {
    const { room, now } = buildRoom(makeRng(3), { seats: 2, phase: 'return' });
    const out = act(room, 2, 'answer', { answer }, now);
    assert.equal(out.room.seats[1].status, status);
    assert.equal(out.room.seats[1].answer, answer);
    assert.ok(out.room.events.some((e) => e.kind === status && e.seat === 2));
  }
});

// ---------- 6.7 rate limit ----------

test('say rate limit: 699 ms rejected, 700 ms accepted', () => {
  const { room, now } = buildRoom(makeRng(4), { seats: 2, phase: 'sitting' });
  const first = act(room, 2, 'say', { text: 'hi' }, now);
  assert.equal(first.error, undefined);
  assert.equal(act(first.room, 2, 'say', { text: 'again' }, now + 699).error, 'slow');
  assert.equal(act(first.room, 2, 'say', { text: 'again' }, now + 700).error, undefined);
  // another seat is not limited by this seat
  assert.equal(act(first.room, 1, 'say', { text: 'me' }, now + 1).error, undefined);
});

// ---------- 6.8 Property 3 ----------

// Feature: group-room, Property 3: fragments assigned at start are distinct and include the misleading one once
forAll('P3 fragment assignment', (rng, i) => {
  for (let n = 1; n <= 8; n++) {
    const make = () => {
      const r = makeRng(1000 + i);
      let room = createRoom({ minutes: 20, now: T0, rng: r });
      for (let k = 1; k < n; k++) room = join(room, T0, r).room;
      return applyAction(room, 1, 'start', { solo: n === 1 }, T0).room.fragmentOrder;
    };
    const order = make();
    assert.equal(order.length, n);
    assert.equal(new Set(order).size, n);
    assert.equal(order.filter((x) => x === 7).length, 1);
    assert.ok(order.every((x) => x >= 0 && x <= 7));
    assert.deepEqual(make(), order);
  }
});

// ---------- 6.9 Property 12 ----------

// Feature: group-room, Property 12: fragments are private and stable
forAll('P12 fragment privacy', (rng) => {
  const { room, now } = buildRoom(rng, { phase: pick(rng, ['briefing', 'sitting', 'return']) });
  for (const s of room.seats) {
    const own = FRAGMENTS[room.fragmentOrder[s.seat - 1]];
    const v = view(room, s.seat, now);
    assert.equal(v.you.fragment, own);
    const json = JSON.stringify(v);
    for (const o of room.seats) {
      assert.ok(!json.includes(o.token));
      if (o.seat !== s.seat) assert.ok(!json.includes(JSON.stringify(FRAGMENTS[room.fragmentOrder[o.seat - 1]])));
    }
    assert.ok(!json.includes('misleading'));
    assert.ok(!json.includes('lastSeen'));
    assert.ok(!json.includes('fragmentOrder') && !json.includes('fragmentShuffle'));
  }
  if (room.phase === 'sitting') {
    const out = act(room, 1, 'leave', {}, now);
    assert.equal(view(out.room, 1, now).you.fragment, FRAGMENTS[room.fragmentOrder[0]]);
  }
});

// random action sequences
const ACTIONS = ['say', 'spoil', 'leave', 'speak', 'lens', 'answer', 'ping', 'start', 'bogus'];
function randomPayload(rng, action, n) {
  switch (action) {
    case 'say': return { text: randomText(rng) };
    case 'speak': return { to: pick(rng, ['invigilator', 'guard', 'door', 5]) };
    case 'lens': return { toSeat: pick(rng, [int(rng, 1, n), int(rng, 0, 10), 'x', 1.5]) };
    case 'answer': return { answer: pick(rng, ['no', 'question', 'time', 'maybe', 3]) };
    default: return {};
  }
}
// Runs a random sequence. onStep(before, out, step) is called after every step.
function runSequence(rng, onStep, steps = 40) {
  const n = int(rng, 1, 8);
  let { room, now } = buildRoom(rng, { seats: n, phase: 'sitting' });
  for (let k = 0; k < steps; k++) {
    now += pick(rng, [0, 1, 300, 700, 5000, D(room) / 20]);
    const before = advance(room, now);
    const seat = pick(rng, [int(rng, 1, n), int(rng, 1, n), int(rng, 1, n + 2)]);
    const action = pick(rng, ACTIONS);
    const out = applyAction(before, seat, action, randomPayload(rng, action, n), now);
    onStep(before, out, { seat, action, now });
    room = out.room;
  }
  return room;
}

// ---------- 6.10 Property 18 ----------

// Feature: group-room, Property 18: terminal status is permanent, alias and history survive
forAll('P18 terminal status permanent', (rng) => {
  const seen = new Map();
  const spoken = new Map();
  runSequence(rng, (before, out) => {
    for (const s of out.room.seats) {
      if (seen.has(s.seat)) assert.equal(s.status, seen.get(s.seat));
      else if (s.status !== 'in') seen.set(s.seat, s.status);
      assert.equal(s.alias, `Candidate ${s.seat}`);
    }
    for (const m of out.room.messages) spoken.set(m.id, m);
    const ids = new Set(out.room.messages.map((m) => m.id));
    for (const [id, m] of spoken) if (m.id > out.room.nextMessageId - 1 - 119 && !ids.has(id)) assert.fail('message lost');
  });
});

// ---------- 6.11 Property 35 ----------

// Feature: group-room, Property 35: round trip through JSON
forAll('P35 JSON round trip', (rng) => {
  const room = runSequence(rng, () => {}, int(rng, 0, 30));
  const copy = JSON.parse(JSON.stringify(room));
  assert.deepEqual(copy, room);
  assert.deepEqual(view(copy, 1, room.appliedAt), view(room, 1, room.appliedAt));
  assert.deepEqual(view(copy, null, room.appliedAt), view(room, null, room.appliedAt));
});

// ---------- 6.12 Property 1 ----------

// Feature: group-room, Property 1: create produces a well-formed lobby room
forAll('P1 create', (rng) => {
  const minutes = pick(rng, [10, 20, 80, undefined]);
  const room = createRoom({ minutes, now: T0, rng });
  assert.equal(room.phase, 'lobby');
  assert.equal(room.minutes, minutes ?? 20);
  assert.match(room.code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
  assert.equal(room.seats.length, 1);
  assert.equal(room.seats[0].host, true);
  assert.equal(room.seats[0].status, 'in');
  assert.deepEqual([...room.fragmentShuffle].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(room.fragmentOrder, []);
  assert.equal(room.createdAt, T0);
});

// ---------- 6.13 Property 2 ----------

// Feature: group-room, Property 2: invalid minutes are rejected
forAll('P2 invalid minutes', (rng) => {
  const bad = [-5, 0, 1.5, 21, '20', null, NaN, true, [], {}, int(rng, 100, 1000), -int(rng, 1, 90)];
  for (const b of bad) assert.equal(isValidMinutes(b), false, String(b));
  for (const g of [10, 20, 80, undefined]) assert.equal(isValidMinutes(g), true);
});

// ---------- 6.14 Property 4 ----------

// Feature: group-room, Property 4: join assigns the lowest free seat
forAll('P4 join lowest seat', (rng) => {
  let room = createRoom({ minutes: 20, now: T0, rng });
  const tokens = new Set([room.seats[0].token]);
  const k = int(rng, 1, 7);
  for (let i = 0; i < k; i++) {
    const out = join(room, T0 + i, rng);
    assert.equal(out.result.seat, i + 2);
    assert.ok(!tokens.has(out.result.token));
    tokens.add(out.result.token);
    room = out.room;
    assert.equal(room.seats.at(-1).alias, `Candidate ${i + 2}`);
    assert.equal(room.seats.at(-1).lastSeen, T0 + i);
  }
  while (room.seats.length < 8) room = join(room, T0, rng).room;
  assert.equal(join(room, T0, rng).error, 'full');
  const started = applyAction(room, 1, 'start', {}, T0).room;
  assert.equal(join(started, T0, rng).error, 'full');
  const small = applyAction(join(createRoom({ minutes: 10, now: T0, rng }), T0, rng).room, 1, 'start', {}, T0).room;
  assert.equal(join(small, T0, rng).error, 'started');
});

// ---------- 6.15 Property 5 ----------

// Feature: group-room, Property 5: malformed or case-folded codes behave correctly
forAll('P5 codes', (rng) => {
  let code = '';
  for (let i = 0; i < 4; i++) code += pick(rng, [...CODE_ALPHABET]);
  assert.equal(normalizeCode(code), code);
  assert.equal(normalizeCode(code.toLowerCase()), code);
  assert.equal(normalizeCode(code.slice(0, 3)), null);
  assert.equal(normalizeCode(code + 'A'), null);
  assert.equal(normalizeCode(code.slice(0, 3) + pick(rng, ['I', 'O', '0', '1', ' ', '-'])), null);
  for (const bad of [undefined, null, 12, {}, '']) assert.equal(normalizeCode(bad), null);
});

// ---------- 6.16 Property 6 ----------

// Feature: group-room, Property 6: starting sets timing fields deterministically
forAll('P6 start timing', (rng) => {
  const minutes = pick(rng, MINUTES);
  const n = int(rng, 2, 8);
  let room = createRoom({ minutes, now: T0, rng });
  for (let i = 1; i < n; i++) room = join(room, T0, rng).room;
  const now = T0 + int(rng, 0, 1e9);
  const out = applyAction(room, 1, 'start', {}, now);
  const r = out.room;
  const Dm = minutes * 60000;
  assert.equal(r.startAt, now + 40000);
  assert.equal(r.returnAt, r.startAt + (Dm * 75) / 80);
  assert.equal(r.endsAt, r.startAt + Dm);
  assert.equal(r.phase, 'briefing');
  assert.ok(r.lensSeat >= 1 && r.lensSeat <= n);
  assert.equal(r.events.at(-1).kind, 'start');
});

// ---------- 6.17 Property 7 ----------

// Feature: group-room, Property 7: start is rejected outside valid conditions
forAll('P7 start rejections', (rng) => {
  const n = int(rng, 2, 8);
  let room = createRoom({ minutes: 20, now: T0, rng });
  for (let i = 1; i < n; i++) room = join(room, T0, rng).room;
  assert.equal(applyAction(room, int(rng, 2, n), 'start', {}, T0).error, 'not_host');
  const solo = createRoom({ minutes: 20, now: T0, rng });
  const tooFew = applyAction(solo, 1, 'start', {}, T0);
  assert.equal(tooFew.error, 'too_few');
  assert.equal(tooFew.room, solo);
  assert.equal(applyAction(solo, 1, 'start', { solo: 'true' }, T0).error, 'too_few');
  const started = applyAction(room, 1, 'start', {}, T0).room;
  const again = applyAction(started, 1, 'start', {}, T0 + 1);
  assert.equal(again.error, 'wrong_phase');
  assert.equal(again.room, started);
});

// ---------- 6.18 Property 8 ----------

// Feature: group-room, Property 8: phase is a pure function of time and seat state
forAll('P8 phase derivation', (rng) => {
  const { room } = buildRoom(rng, { phase: 'briefing' });
  const t = pick(rng, [
    room.startAt - 1, room.startAt, room.returnAt - 1, room.returnAt, room.endsAt - 1, room.endsAt,
    room.startAt + int(rng, -50000, D(room) + 50000),
  ]);
  const expected = t < room.startAt ? 'briefing' : t < room.returnAt ? 'sitting' : t < room.endsAt ? 'return' : 'ended';
  assert.equal(advance(room, t).phase, expected);
  // everyone gone -> ended regardless of time
  let r = advance(room, room.startAt);
  for (const s of inSeats(r)) r = act(r, s, 'leave', {}, room.startAt).room;
  assert.equal(r.phase, 'ended');
});

// ---------- 6.19 Property 9 ----------

// Feature: group-room, Property 9: clock formula is exact and monotonic
forAll('P9 clock', (rng) => {
  const minutes = pick(rng, MINUTES);
  const startAt = T0 + int(rng, 0, 1e6);
  const Dm = minutes * 60000;
  const t1 = startAt + int(rng, 0, Dm);
  const t2 = t1 + int(rng, 0, Dm);
  assert.equal(clockAt(startAt, minutes, t1), Math.max(0, Math.round(4800 * (1 - (t1 - startAt) / Dm))));
  assert.ok(clockAt(startAt, minutes, t2) <= clockAt(startAt, minutes, t1));
  assert.equal(clockAt(startAt, minutes, startAt), 4800);
  assert.equal(clockAt(startAt, minutes, startAt + Dm + int(rng, 0, 1e6)), 0);
});

// ---------- 6.20 Property 10 ----------

// Feature: group-room, Property 10: timeout at endsAt
forAll('P10 timeout', (rng) => {
  let { room, now } = buildRoom(rng, { seats: int(rng, 2, 8), phase: 'return' });
  const before = inSeats(room);
  const passer = before[0];
  room = act(room, passer, 'answer', { answer: 'no' }, now).room;
  const t = room.endsAt + int(rng, 0, 100000);
  const ended = advance(room, t);
  assert.equal(ended.phase, 'ended');
  for (const s of ended.seats) assert.equal(s.status, s.seat === passer ? 'passed' : 'timeout');
});

// ---------- 6.21 Property 11 ----------

// Feature: group-room, Property 11: advance is idempotent and monotonic
forAll('P11 advance idempotent', (rng) => {
  const { room } = buildRoom(rng, { phase: 'briefing' });
  const t = room.startAt + int(rng, -1000, D(room) + 1000);
  const once = advance(room, t);
  assert.deepEqual(advance(once, t), once);
  const earlier = advance(once, t - int(rng, 1, 100000));
  assert.deepEqual(earlier, once);
});

// ---------- 6.22 Property 13 ----------

// Feature: group-room, Property 13: spectator and lobby views omit fields correctly
forAll('P13 spectator and lobby views', (rng) => {
  let room = createRoom({ minutes: 20, now: T0, rng });
  const n = int(rng, 1, 8);
  for (let i = 1; i < n; i++) room = join(room, T0, rng).room;
  for (const s of room.seats) {
    const v = view(room, s.seat, T0);
    assert.equal(v.you.fragment, null);
    assert.equal(v.startAt, null);
    assert.equal(v.returnAt, null);
    assert.equal(v.endsAt, null);
    assert.equal(v.clock, null);
  }
  assert.ok(!('you' in view(room, null, T0)));
  const { room: sitting, now } = buildRoom(rng);
  assert.ok(!('you' in view(sitting, null, now)));
});

// ---------- 6.23 Property 14 ----------

// Feature: group-room, Property 14: say appends, validates, and rate-limits correctly
forAll('P14 say', (rng) => {
  const { room, now } = buildRoom(rng, { phase: pick(rng, ['sitting', 'return']) });
  const text = randomText(rng);
  const trimmed = text.trim();
  const len = Array.from(trimmed).length;
  const seat = pick(rng, inSeats(room));
  const out = act(room, seat, 'say', { text }, now);
  if (len >= 1 && len <= 240) {
    assert.equal(out.error, undefined);
    assert.equal(out.room.messages.length, room.messages.length + 1);
    assert.equal(out.room.messages.at(-1).text, trimmed);
    assert.equal(out.room.messages.at(-1).seat, seat);
    const gap = int(rng, 0, 699);
    const slow = act(out.room, seat, 'say', { text: 'x' }, now + gap);
    assert.equal(slow.error, 'slow');
    assert.deepEqual(slow.room.messages, out.room.messages);
    const ok = act(out.room, seat, 'say', { text: 'x' }, now + 700 + gap);
    assert.ok(ok.room.messages.at(-1).id > out.room.messages.at(-1).id);
  } else {
    assert.equal(out.error, 'bad_input');
    assert.equal(out.room, advance(room, now));
  }
  assert.equal(act(room, seat, 'say', { text: 5 }, now).error, 'bad_input');
});

// ---------- 6.24 Property 15 ----------

// Feature: group-room, Property 15: messages are capped at the latest 120
forAll('P15 message cap', (rng) => {
  let { room, now } = buildRoom(rng, { seats: 2, phase: 'sitting' });
  const total = int(rng, 121, 200);
  for (let i = 0; i < total; i++) {
    now += 700;
    room = act(room, 1 + (i % 2), 'say', { text: `m${i}` }, now).room;
    if (room.phase !== 'sitting') break;
  }
  if (room.phase === 'sitting') {
    assert.equal(room.messages.length, 120);
    assert.equal(room.messages[0].text, `m${total - 120}`);
    assert.equal(room.messages.at(-1).text, `m${total - 1}`);
    for (let i = 1; i < 120; i++) assert.ok(room.messages[i].id > room.messages[i - 1].id);
  }
});

// ---------- 6.25 Property 16 ----------

// Feature: group-room, Property 16: status-and-phase gated actions reject uniformly
forAll('P16 gated actions', (rng) => {
  const gated = [
    ['say', { text: 'hi' }], ['spoil', {}], ['leave', {}], ['speak', { to: 'guard' }],
    ['lens', { toSeat: 1 }], ['answer', { answer: 'no' }],
  ];
  const { room: base, now } = buildRoom(rng, { seats: int(rng, 2, 8), phase: 'sitting' });
  const gone = act(base, 2, 'leave', {}, now).room;
  for (const [a, p] of gated) {
    const out = act(gone, 2, a, p, now);
    assert.equal(out.error, a === 'answer' ? 'wrong_phase' : 'not_in');
    assert.equal(out.room, advance(gone, now));
  }
  const ret = buildRoom(rng, { seats: 2, phase: 'return' });
  const retGone = act(ret.room, 2, 'leave', {}, ret.now).room;
  for (const [a, p] of gated) assert.equal(act(retGone, 2, a, p, ret.now).error, 'not_in');
  for (const phase of ['briefing', 'ended']) {
    const b = buildRoom(rng, { seats: 2, phase });
    for (const [a, p] of gated) {
      const out = act(b.room, 1, a, p, b.now);
      assert.equal(out.error, phase === 'briefing' && a !== 'answer' ? 'not_started' : 'wrong_phase');
      assert.equal(out.room, advance(b.room, b.now));
    }
  }
  let lobby = createRoom({ minutes: 20, now: T0, rng });
  lobby = join(lobby, T0, rng).room;
  for (const [a, p] of gated) assert.equal(applyAction(lobby, 1, a, p, T0).error, 'wrong_phase');
  assert.equal(act(base, 1, 'answer', { answer: 'no' }, now).error, 'wrong_phase');
});

// ---------- 6.26 Property 17 ----------

// Feature: group-room, Property 17: disqualifying actions transition status and log an event
forAll('P17 disqualifying actions', (rng) => {
  const { room, now } = buildRoom(rng, { seats: int(rng, 2, 8), phase: pick(rng, ['sitting', 'return']) });
  const seat = pick(rng, inSeats(room));
  const [action, payload, kind] = pick(rng, [
    ['spoil', {}, 'spoiled'],
    ['leave', {}, 'left'],
    ['speak', { to: pick(rng, ['invigilator', 'guard']) }, 'spoke'],
  ]);
  const before = advance(room, now);
  const out = applyAction(before, seat, action, payload, now);
  assert.equal(out.room.seats[seat - 1].status, kind);
  const added = out.room.events.slice(before.events.length).filter((e) => e.kind === kind);
  assert.equal(added.length, 1);
  assert.equal(added[0].seat, seat);
  const bad = applyAction(before, seat, 'speak', { to: pick(rng, ['door', '', null, 3]) }, now);
  assert.equal(bad.error, 'bad_input');
  assert.equal(bad.room, before);
});

// ---------- 6.27 Property 19 ----------

// Feature: group-room, Property 19: lens reassignment on departure
forAll('P19 lens reassignment', (rng) => {
  const { room, now } = buildRoom(rng, { seats: int(rng, 2, 8), phase: 'sitting' });
  const holder = room.lensSeat;
  const out = act(room, holder, pick(rng, ['leave', 'spoil']), {}, now);
  const left = inSeats(out.room);
  assert.equal(out.room.lensSeat, left[0]);
  assert.equal(out.room.events.at(-1).kind, 'lens');
  // everyone leaves -> null
  let r = room;
  for (const s of inSeats(room)) r = act(r, s, 'leave', {}, now).room;
  assert.equal(r.lensSeat, null);
  // answering holder also hands over
  const ret = buildRoom(rng, { seats: 3, phase: 'return' });
  const h = ret.room.lensSeat;
  const ans = act(ret.room, h, 'answer', { answer: 'no' }, ret.now).room;
  assert.notEqual(ans.lensSeat, h);
  assert.ok(inSeats(ans).includes(ans.lensSeat));
});

// ---------- 6.28 Property 20 ----------

// Feature: group-room, Property 20: lens transfer rules
forAll('P20 lens transfer', (rng) => {
  const { room, now } = buildRoom(rng, { seats: int(rng, 3, 8), phase: pick(rng, ['sitting', 'return']) });
  const holder = room.lensSeat;
  const others = inSeats(room).filter((s) => s !== holder);
  const to = pick(rng, others);
  const ok = act(room, holder, 'lens', { toSeat: to }, now);
  assert.equal(ok.room.lensSeat, to);
  assert.equal(ok.room.events.at(-1).kind, 'lens');
  assert.equal(act(room, to, 'lens', { toSeat: holder }, now).error, 'no_lens');
  assert.equal(act(room, holder, 'lens', { toSeat: pick(rng, [0, 9, 99, 'a', null, 1.5]) }, now).error, 'bad_target');
  const adv = advance(room, now);
  const self = applyAction(adv, holder, 'lens', { toSeat: holder }, now);
  assert.equal(self.error, undefined);
  assert.equal(self.room.lensSeat, holder);
  assert.equal(self.room.events.length, adv.events.length);
  const gone = act(room, to, 'leave', {}, now).room;
  assert.equal(act(gone, holder, 'lens', { toSeat: to }, now).error, 'bad_target');
});

// ---------- 6.29 Property 21 ----------

// Feature: group-room, Property 21: exactly one or zero seats hold the lens
forAll('P21 single lens holder', (rng) => {
  runSequence(rng, (before, out, step) => {
    for (const r of [before, out.room]) {
      const holders = r.seats.filter((s) => view(r, s.seat, step.now).you.hasLens).map((s) => s.seat);
      if (r.lensSeat === null) assert.deepEqual(holders, []);
      else assert.deepEqual(holders, [r.lensSeat]);
    }
  });
});

// ---------- 6.30 Property 22 ----------

// Feature: group-room, Property 22: answering resolves to passed or failed correctly
forAll('P22 answers', (rng) => {
  const { room, now } = buildRoom(rng, { seats: int(rng, 1, 8), phase: 'return' });
  const seat = pick(rng, inSeats(room));
  const answer = pick(rng, ['no', 'question', 'time']);
  const before = advance(room, now);
  const out = applyAction(before, seat, 'answer', { answer }, now);
  const kind = answer === 'no' ? 'passed' : 'failed';
  assert.equal(out.room.seats[seat - 1].status, kind);
  assert.equal(view(out.room, seat, now).you.answer, answer);
  assert.equal(out.room.events.filter((e) => e.kind === kind && e.seat === seat).length, 1);
  const bad = applyAction(before, seat, 'answer', { answer: pick(rng, ['yes', '', 'No', null, 1]) }, now);
  assert.equal(bad.error, 'bad_input');
  assert.equal(bad.room, before);
});

// ---------- 6.31 Property 24 ----------

// Feature: group-room, Property 24: presence threshold is exact
forAll('P24 presence', (rng) => {
  const room = createRoom({ minutes: 20, now: T0, rng });
  const lastSeen = room.seats[0].lastSeen;
  assert.equal(view(room, null, lastSeen + 15000).seats[0].here, true);
  assert.equal(view(room, null, lastSeen + 15001).seats[0].here, false);
  const d = int(rng, 0, 40000);
  assert.equal(view(room, null, lastSeen + d).seats[0].here, d <= 15000);
});

// ---------- 6.32 Property 25 ----------

// Feature: group-room, Property 25: host flag is exclusive to seat 1
forAll('P25 host flag', (rng) => {
  const { room, now } = buildRoom(rng);
  for (const s of view(room, null, now).seats) assert.equal(s.host, s.seat === 1);
});

// ---------- 6.33 Property 26 ----------

// Feature: group-room, Property 26: public state has a stable, complete shape
forAll('P26 view shape', (rng) => {
  const room = runSequence(rng, () => {}, int(rng, 0, 20));
  const keys = ['code', 'phase', 'now', 'minutes', 'startAt', 'returnAt', 'endsAt', 'clock', 'seats', 'lensSeat', 'messages', 'events'];
  const spectator = view(room, null, room.appliedAt);
  assert.deepEqual(Object.keys(spectator).sort(), [...keys].sort());
  const v = view(room, 1, room.appliedAt);
  assert.deepEqual(Object.keys(v).sort(), [...keys, 'you'].sort());
  for (const s of v.seats) assert.deepEqual(Object.keys(s).sort(), ['alias', 'here', 'host', 'seat', 'status']);
  assert.deepEqual(Object.keys(v.you).sort(), ['answer', 'fragment', 'hasLens', 'seat', 'status']);
});

// ---------- 6.34 Property 27 ----------

// Feature: group-room, Property 27: event and message ids are strictly increasing
forAll('P27 ids increase', (rng) => {
  const room = runSequence(rng, () => {});
  for (const list of [room.events, room.messages]) {
    for (let i = 1; i < list.length; i++) assert.ok(list[i].id > list[i - 1].id);
  }
});

// ---------- 6.35 Property 28 ----------

// Feature: group-room, Property 28: view is a pure, deterministic function
forAll('P28 view deterministic', (rng) => {
  const room = runSequence(rng, () => {}, int(rng, 0, 20));
  const seat = pick(rng, [null, 1, 2]);
  const now = room.appliedAt + int(rng, 0, 30000);
  const snapshot = JSON.stringify(room);
  assert.deepEqual(view(room, seat, now), view(room, seat, now));
  assert.equal(JSON.stringify(room), snapshot);
});

// ---------- 6.36 Property 29 ----------

// Feature: group-room, Property 29: rejections are uniform and leak nothing
forAll('P29 rejections', (rng) => {
  runSequence(rng, (before, out) => {
    if (!out.error) return;
    assert.equal(out.room, before);
    assert.match(out.error, /^[a-z_]+$/);
    for (const s of before.seats) assert.ok(!out.error.includes(s.token));
    for (const f of FRAGMENTS) assert.ok(!out.error.includes(f));
  });
});

// ---------- 6.37 Property 30 ----------

// Feature: group-room, Property 30: accepted actions always return an updated room with no error
forAll('P30 accepted actions', (rng) => {
  let accepted = 0;
  runSequence(rng, (before, out) => {
    if (out.error) return;
    accepted++;
    assert.ok(out.room && typeof out.room === 'object');
    assert.ok(!('error' in out));
    assert.notEqual(out.room, before);
  });
  assert.ok(accepted > 0);
});

// ---------- say-before-clock-starts ----------

// Feature: say-before-clock-starts, P16b: play actions before the clock starts say `not_started`
forAll('P16b briefing play actions', (rng) => {
  const { room, now } = buildRoom(rng, { seats: int(rng, 2, 8), phase: 'briefing' });
  const seat = pick(rng, inSeats(room));
  const plays = [
    ['say', { text: 'hi' }], ['spoil', {}], ['leave', {}], ['speak', { to: 'guard' }],
    ['lens', { toSeat: 1 }],
  ];
  for (const [a, p] of plays) {
    const out = act(room, seat, a, p, now);
    assert.equal(out.error, 'not_started');
    assert.deepEqual(out.room, advance(room, now));
    assert.ok(out.room.seats.every((s) => s.status === 'in'));
  }
  assert.equal(act(room, seat, 'answer', { answer: 'no' }, now).error, 'wrong_phase');
});

test('spoil during briefing is rejected', () => {
  const rng = Math.random;
  const { room, now } = buildRoom(rng, { seats: 3, phase: 'briefing' });
  const out = act(room, 2, 'spoil', {}, now);
  assert.equal(out.error, 'not_started');
  assert.equal(out.room.seats[1].status, 'in');
  assert.equal(out.room.events.length, room.events.length);
});

test('say at exactly startAt is accepted', () => {
  const { room } = buildRoom(Math.random, { seats: 2, phase: 'briefing' });
  const before = act(room, 2, 'say', { text: 'hi' }, room.startAt - 1);
  assert.equal(before.error, 'not_started');
  const at = act(room, 2, 'say', { text: 'hi' }, room.startAt);
  assert.equal(at.error, undefined);
  assert.equal(at.room.messages.length, 1);
});
