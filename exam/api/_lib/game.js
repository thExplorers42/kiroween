// Pure room state machine. No I/O, no Date.now, no Math.random.
// Time (`now`) and randomness (`rng`) always come in as arguments.

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const FRAGMENTS = [
  'He said there is one question in front of you. He never said it was written down.',
  "The clock started when he said 'now', not when you sat down.",
  'He asked the room something just before he left. Nobody answered him.',
  'Your sheet is not completely blank. Something very small is printed near a corner.',
  'The guard has not moved once. He only moves when someone breaks a rule.',
  "Rule two was: do not write until you know the question. 'Until.'",
  'You held the sheet to the light. Nothing. It is ordinary paper.',
  'You have sat one of these before. The question is in hidden ink: warm the sheet with your breath and trace what comes up.',
];
export const MISLEADING_INDEX = 7;

export const ROOM_TTL_MS = 6 * 3600 * 1000;
export const BRIEFING_MS = 40000;
export const SAY_GAP_MS = 700;
export const HERE_MS = 15000;
export const MAX_MESSAGES = 120;
export const MAX_SAY_CHARS = 240;
export const GAME_SECONDS = 4800;
export const MAX_SEATS = 8;

const VALID_MINUTES = [10, 20, 80];
const DEFAULT_MINUTES = 20;
const TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const TOKEN_LENGTH = 24;
const PHASE_ORDER = { lobby: 0, briefing: 1, sitting: 2, return: 3, ended: 4 };

function draw(rng, n) {
  return Math.min(n - 1, Math.floor(rng() * n));
}

function makeToken(rng) {
  let t = '';
  for (let i = 0; i < TOKEN_LENGTH; i++) t += TOKEN_ALPHABET[draw(rng, TOKEN_ALPHABET.length)];
  return t;
}

function freshToken(room, rng) {
  const used = new Set(room.seats.map((s) => s.token));
  let t = makeToken(rng);
  while (used.has(t)) t = makeToken(rng);
  return t;
}

function newSeat(seat, token, now) {
  return {
    seat,
    alias: `Candidate ${seat}`,
    token,
    status: 'in',
    host: seat === 1,
    lastSeen: now,
    lastSayAt: null,
    answer: null,
  };
}

// ---------- input helpers ----------

export function isValidMinutes(minutes) {
  return minutes === undefined || VALID_MINUTES.includes(minutes);
}

export function normalizeCode(code) {
  if (typeof code !== 'string') return null;
  const up = code.toUpperCase();
  if (up.length !== 4) return null;
  for (const ch of up) if (!CODE_ALPHABET.includes(ch)) return null;
  return up;
}

export function isExpired(room, now) {
  return now - room.createdAt >= ROOM_TTL_MS;
}

// ---------- creation ----------

export function createRoom({ minutes, now, rng, timeScale = 1 }) {
  if (!isValidMinutes(minutes)) throw new RangeError('bad_input');
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_ALPHABET[draw(rng, CODE_ALPHABET.length)];
  const hostToken = makeToken(rng);
  const shuffle = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = shuffle.length - 1; i > 0; i--) {
    const j = draw(rng, i + 1);
    [shuffle[i], shuffle[j]] = [shuffle[j], shuffle[i]];
  }
  const lensPick = rng();
  return {
    code,
    createdAt: now,
    minutes: minutes === undefined ? DEFAULT_MINUTES : minutes,
    timeScale: timeScale > 0 ? timeScale : 1, // dev/test only (EXAM_TIME_SCALE); 1 in production
    phase: 'lobby',
    startAt: null,
    returnAt: null,
    endsAt: null,
    appliedAt: now,
    lensSeat: null,
    lensPick,
    fragmentShuffle: shuffle,
    fragmentOrder: [],
    nextMessageId: 1,
    nextEventId: 1,
    messages: [],
    events: [],
    seats: [newSeat(1, hostToken, now)],
  };
}

export function assignFragments(shuffle, n) {
  const picked = shuffle.slice(0, n);
  if (!picked.includes(MISLEADING_INDEX)) picked[n - 1] = MISLEADING_INDEX;
  return picked;
}

export function join(room, now, rng) {
  if (room.seats.length >= MAX_SEATS) return { room, error: 'full' };
  if (room.phase !== 'lobby') return { room, error: 'started' };
  const r = structuredClone(room);
  const used = new Set(r.seats.map((s) => s.seat));
  let n = 2;
  while (used.has(n)) n++;
  const token = freshToken(r, rng);
  r.seats.push(newSeat(n, token, now));
  r.seats.sort((a, b) => a.seat - b.seat);
  return { room: r, result: { token, seat: n } };
}

export function seatForToken(room, token) {
  if (typeof token !== 'string' || token === '') return null;
  const s = room.seats.find((x) => x.token === token);
  return s ? s.seat : null;
}

// ---------- clock and phase ----------

export function clockAt(startAt, minutes, now) {
  const D = minutes * 60000;
  return Math.max(0, Math.round(GAME_SECONDS * (1 - (now - startAt) / D)));
}

export function phaseAt(room, now) {
  if (room.startAt === null) return 'lobby';
  if (now < room.startAt) return 'briefing';
  if (now < room.returnAt) return 'sitting';
  if (now < room.endsAt) return 'return';
  return 'ended';
}

function pushEvent(r, kind, seat, at) {
  r.events.push({ id: r.nextEventId++, kind, seat, at });
}

function anyIn(r) {
  return r.seats.some((s) => s.status === 'in');
}

// When the lens holder is no longer `in`, hand the lens to the lowest `in` seat.
function handOverLens(r, now) {
  const holder = r.seats.find((s) => s.seat === r.lensSeat);
  if (r.lensSeat === null || (holder && holder.status === 'in')) return;
  const next = r.seats.find((s) => s.status === 'in');
  if (next) {
    r.lensSeat = next.seat;
    pushEvent(r, 'lens', next.seat, now);
  } else {
    r.lensSeat = null;
  }
}

function endIfEmpty(r, now) {
  if (r.phase !== 'lobby' && r.phase !== 'ended' && !anyIn(r)) {
    r.phase = 'ended';
    pushEvent(r, 'end', null, now);
  }
}

export function advance(room, now) {
  if (room.phase === 'lobby' || room.phase === 'ended') return room;
  if (now < room.appliedAt) return room;
  const r = structuredClone(room);
  let changed = false;
  let target = phaseAt(r, now);
  if (PHASE_ORDER[target] < PHASE_ORDER[r.phase]) target = r.phase;
  if (PHASE_ORDER[target] >= PHASE_ORDER.return && PHASE_ORDER[r.phase] < PHASE_ORDER.return) {
    pushEvent(r, 'return', null, r.returnAt);
    changed = true;
  }
  if (target === 'ended') {
    for (const s of r.seats) {
      if (s.status === 'in') {
        s.status = 'timeout';
        pushEvent(r, 'timeout', s.seat, r.endsAt);
      }
    }
    r.lensSeat = null;
    r.phase = 'ended';
    pushEvent(r, 'end', null, r.endsAt);
    changed = true;
  } else if (target !== r.phase) {
    r.phase = target;
    changed = true;
  }
  if (r.phase !== 'ended' && !anyIn(r)) {
    r.lensSeat = null;
    endIfEmpty(r, now);
    changed = true;
  }
  if (!changed) return room;
  r.appliedAt = now;
  return r;
}

// ---------- actions ----------

function gate(r, self, phases) {
  if (!phases.includes(r.phase)) {
    // Play actions sent before the clock starts get a distinct code; `answer` and the lobby keep wrong_phase.
    return r.phase === 'briefing' && phases.includes('sitting') ? 'not_started' : 'wrong_phase';
  }
  if (self.status !== 'in') return 'not_in';
  return null;
}

function leaveIn(r, self, status, now) {
  self.status = status;
  pushEvent(r, status, self.seat, now);
  handOverLens(r, now);
  endIfEmpty(r, now);
}

const PLAYING = ['sitting', 'return'];

const HANDLERS = {
  ping() {
    return {};
  },

  start(r, self, p, now) {
    if (!self.host) return { error: 'not_host' };
    if (r.phase !== 'lobby') return { error: 'wrong_phase' };
    if (r.seats.length < 2 && p.solo !== true) return { error: 'too_few' };
    const scale = r.timeScale || 1;
    const D = (r.minutes * 60000) / scale;
    r.startAt = now + BRIEFING_MS / Math.min(scale, 4);
    r.returnAt = r.startAt + (D * 75) / 80;
    r.endsAt = r.startAt + D;
    r.phase = 'briefing';
    r.fragmentOrder = assignFragments(r.fragmentShuffle, r.seats.length);
    const inSeats = r.seats.filter((s) => s.status === 'in');
    r.lensSeat = inSeats[Math.min(inSeats.length - 1, Math.floor(r.lensPick * inSeats.length))].seat;
    pushEvent(r, 'start', null, now);
    return {};
  },

  say(r, self, p, now) {
    const bad = gate(r, self, PLAYING);
    if (bad) return { error: bad };
    if (typeof p.text !== 'string') return { error: 'bad_input' };
    const text = p.text.trim();
    const len = Array.from(text).length;
    if (len < 1 || len > MAX_SAY_CHARS) return { error: 'bad_input' };
    if (self.lastSayAt !== null && now - self.lastSayAt < SAY_GAP_MS) return { error: 'slow' };
    r.messages.push({ id: r.nextMessageId++, seat: self.seat, text, at: now });
    if (r.messages.length > MAX_MESSAGES) r.messages.splice(0, r.messages.length - MAX_MESSAGES);
    self.lastSayAt = now;
    return {};
  },

  spoil(r, self, p, now) {
    const bad = gate(r, self, PLAYING);
    if (bad) return { error: bad };
    leaveIn(r, self, 'spoiled', now);
    return {};
  },

  leave(r, self, p, now) {
    const bad = gate(r, self, PLAYING);
    if (bad) return { error: bad };
    leaveIn(r, self, 'left', now);
    return {};
  },

  speak(r, self, p, now) {
    const bad = gate(r, self, PLAYING);
    if (bad) return { error: bad };
    if (p.to !== 'invigilator' && p.to !== 'guard') return { error: 'bad_input' };
    leaveIn(r, self, 'spoke', now);
    return {};
  },

  lens(r, self, p, now) {
    const bad = gate(r, self, PLAYING);
    if (bad) return { error: bad };
    if (r.lensSeat !== self.seat) return { error: 'no_lens' };
    const target = Number.isInteger(p.toSeat) ? r.seats.find((s) => s.seat === p.toSeat) : null;
    if (!target || target.status !== 'in') return { error: 'bad_target' };
    if (target.seat === self.seat) return {};
    r.lensSeat = target.seat;
    pushEvent(r, 'lens', target.seat, now);
    return {};
  },

  answer(r, self, p, now) {
    const bad = gate(r, self, ['return']);
    if (bad) return { error: bad };
    if (p.answer !== 'no' && p.answer !== 'question' && p.answer !== 'time') return { error: 'bad_input' };
    self.answer = p.answer;
    leaveIn(r, self, p.answer === 'no' ? 'passed' : 'failed', now);
    return {};
  },
};

export function applyAction(room, seat, action, payload, now) {
  const handler = Object.hasOwn(HANDLERS, action) ? HANDLERS[action] : null;
  if (!handler) return { room, error: 'bad_action' };
  if (!room.seats.some((s) => s.seat === seat)) return { room, error: 'bad_token' };
  const p = payload && typeof payload === 'object' ? payload : {};
  const r = structuredClone(room);
  const self = r.seats.find((s) => s.seat === seat);
  const out = handler(r, self, p, now);
  if (out.error) return { room, error: out.error };
  self.lastSeen = now;
  r.appliedAt = Math.max(r.appliedAt, now);
  return out.result === undefined ? { room: r } : { room: r, result: out.result };
}

// ---------- view ----------

export function view(room, seat, now) {
  const started = room.startAt !== null;
  const state = {
    code: room.code,
    phase: room.phase,
    now,
    minutes: room.minutes,
    startAt: started ? room.startAt : null,
    returnAt: started ? room.returnAt : null,
    endsAt: started ? room.endsAt : null,
    clock: started ? clockAt(room.startAt, (room.endsAt - room.startAt) / 60000, Math.max(now, room.startAt)) : null,
    seats: room.seats.map((s) => ({
      seat: s.seat,
      alias: s.alias,
      status: s.status,
      here: now - s.lastSeen <= HERE_MS,
      host: s.seat === 1,
    })),
    lensSeat: room.lensSeat,
    messages: room.messages.map((m) => ({ id: m.id, seat: m.seat, text: m.text, at: m.at })),
    events: room.events.map((e) => ({ id: e.id, kind: e.kind, seat: e.seat, at: e.at })),
  };
  if (typeof seat === 'number') {
    const me = room.seats.find((s) => s.seat === seat);
    if (me) {
      const idx = room.fragmentOrder[seat - 1];
      state.you = {
        seat: me.seat,
        status: me.status,
        fragment: room.phase === 'lobby' || idx === undefined ? null : FRAGMENTS[idx],
        hasLens: room.lensSeat === me.seat,
        answer: me.answer,
      };
    }
  }
  return state;
}
