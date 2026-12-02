// The single group-room endpoint. Wires http, store and engine. Holds no game rules.

import { randomBytes } from 'node:crypto';
import {
  advance,
  applyAction,
  createRoom,
  isExpired,
  isValidMinutes,
  join,
  normalizeCode,
  seatForToken,
  view,
} from './_lib/game.js';
import { readJson, send } from './_lib/http.js';
import { createStore } from './_lib/store.js';

const STATUS = {
  bad_input: 400,
  bad_json: 400,
  too_big: 400,
  bad_action: 400,
  bad_target: 400,
  bad_method: 405,
  not_host: 403,
  bad_token: 403,
  not_in: 403,
  no_lens: 403,
  no_room: 404,
  full: 409,
  started: 409,
  wrong_phase: 409,
  not_started: 409,
  too_few: 409,
  busy: 409,
  slow: 429,
};

const MESSAGES = {
  bad_input: 'Something in that request is not valid.',
  bad_json: 'The request body is not a JSON object.',
  too_big: 'The request body is too large.',
  bad_action: 'That action is not known.',
  bad_target: 'That seat cannot take the lens.',
  bad_method: 'Use GET or POST.',
  not_host: 'Only the host can do that.',
  bad_token: 'That seat key is not valid for this room.',
  not_in: 'That seat is no longer in the room.',
  no_lens: 'You do not hold the lens.',
  no_room: 'There is no room with that code.',
  full: 'The room is full.',
  started: 'The sitting has already started.',
  wrong_phase: 'That cannot be done right now.',
  not_started: 'The clock has not started yet.',
  too_few: 'At least two seats are needed to start.',
  busy: 'The room is busy. Try again.',
  slow: 'Too fast. Wait a moment.',
};

const WRITE_ACTIONS = new Set(['start', 'say', 'spoil', 'leave', 'speak', 'lens', 'answer', 'ping']);

function realRng() {
  return randomBytes(6).readUIntBE(0, 6) / 2 ** 48;
}

function fail(res, code) {
  const status = STATUS[code];
  if (!status) {
    send(res, 500, { error: 'internal', message: 'Something went wrong.' });
    return;
  }
  send(res, status, { error: code, message: MESSAGES[code] });
}

export function makeHandler(getStore) {
  return async function handler(req, res) {
    try {
      const now = Date.now();
      const method = req.method;
      if (method !== 'GET' && method !== 'POST') return fail(res, 'bad_method');
      const store = getStore();
      if (method === 'GET') return await handleGet(store, req, res, now);

      let body;
      try {
        body = await readJson(req);
      } catch (e) {
        return fail(res, e && e.code);
      }
      const action = body.action;
      if (action === 'create') return await handleCreate(store, body, res, now);
      if (action === 'join') return await handleJoin(store, body, res, now);
      if (typeof action !== 'string' || !WRITE_ACTIONS.has(action)) return fail(res, 'bad_action');
      return await handleWrite(store, action, body, res, now);
    } catch (e) {
      if (e && typeof e.code === 'string' && STATUS[e.code]) return fail(res, e.code);
      console.error('room handler error', e);
      return fail(res, 'internal');
    }
  };
}

async function handleGet(store, req, res, now) {
  const url = new URL(req.url || '/', 'http://localhost');
  const code = normalizeCode(url.searchParams.get('code'));
  if (!code) return fail(res, 'bad_input');
  const stored = await store.get(code);
  if (!stored || isExpired(stored, now)) return fail(res, 'no_room');
  const token = url.searchParams.get('token');
  let seat = null;
  if (token) {
    seat = seatForToken(stored, token);
    if (seat === null) return fail(res, 'bad_token');
  }
  const out = await store.mutate(code, (room) => {
    const adv = advance(room, now);
    if (seat === null) return { room: adv };
    return applyAction(adv, seat, 'ping', {}, now);
  });
  if (!out) return fail(res, 'no_room');
  send(res, 200, { state: view(out.room, seat, now) });
}

async function handleCreate(store, body, res, now) {
  if (body.minutes !== undefined && !isValidMinutes(body.minutes)) return fail(res, 'bad_input');
  const rng = realRng;
  for (let i = 0; i < 20; i++) {
    const room = createRoom({ minutes: body.minutes, now, rng, timeScale: Number(process.env.EXAM_TIME_SCALE) || 1 });
    if (await store.insert(room)) {
      send(res, 201, {
        code: room.code,
        token: room.seats[0].token,
        seat: 1,
        state: view(room, 1, now),
      });
      return;
    }
  }
  fail(res, 'busy');
}

async function handleJoin(store, body, res, now) {
  const code = normalizeCode(body.code);
  if (!code) return fail(res, 'bad_input');
  const out = await store.mutate(code, (room) => {
    if (isExpired(room, now)) return { room, error: 'no_room' };
    const adv = advance(room, now);
    return join(adv, now, realRng);
  });
  if (!out) return fail(res, 'no_room');
  if (out.error) return fail(res, out.error);
  send(res, 200, {
    code,
    token: out.result.token,
    seat: out.result.seat,
    state: view(out.room, out.result.seat, now),
  });
}

async function handleWrite(store, action, body, res, now) {
  const code = normalizeCode(body.code);
  if (!code) return fail(res, 'bad_input');
  const out = await store.mutate(code, (room) => {
    if (isExpired(room, now)) return { room, error: 'no_room' };
    const seat = seatForToken(room, body.token);
    if (seat === null) return { room, error: 'bad_token' };
    const adv = advance(room, now);
    const done = applyAction(adv, seat, action, body, now);
    return { room: done.room, error: done.error, seat };
  });
  if (!out) return fail(res, 'no_room');
  if (out.error) return fail(res, out.error);
  send(res, 200, { state: view(out.room, out.seat, now) });
}

let defaultStore = null;
export default makeHandler(() => (defaultStore ??= createStore()));
