delete process.env.DATABASE_URL;
delete process.env.EXAM_STORE_FILE;

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

const { startServer, resolveStaticPath, CONTENT_TYPES } = await import('../dev-server.mjs');
const { readJson, send } = await import('../api/_lib/http.js');
const { createStore, createPostgresStore, MEMORY_KEY } = await import('../api/_lib/store.js');
const { makeHandler } = await import('../api/room.js');
const { createRoom, FRAGMENTS } = await import('../api/_lib/game.js');

// mulberry32 and forAll copies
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
function forAll(name, body, runs = RUNS) {
  test(name, async () => {
    for (let i = 0; i < runs; i++) {
      const seed = 1000 + i;
      try {
        await body(makeRng(seed), i);
      } catch (e) {
        e.message = `seed=${seed} iteration=${i}: ${e.message}`;
        throw e;
      }
    }
  });
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

// Controllable clock for the in-process server
const realNow = Date.now.bind(Date);
let fakeNow = realNow();
const setT = (t) => { fakeNow = t; };
Date.now = () => fakeNow;

let server;
let base;
before(async () => {
  server = await startServer({ port: 0 });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  Date.now = realNow;
  await new Promise((r) => server.close(r));
});

async function call(method, p, body, headers = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
    init.headers['content-type'] = 'application/json';
  }
  const res = await fetch(base + p, init);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, headers: res.headers, text, json };
}
const post = (body) => call('POST', '/api/room', body);
const get = (code, token) => call('GET', `/api/room?code=${code}${token ? `&token=${token}` : ''}`);

// Raw request so the path is sent exactly as written
function raw(method, p) {
  return new Promise((resolve, reject) => {
    const u = new URL(base);
    const req = http.request({ host: u.hostname, port: u.port, method, path: p }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function makeRoom(minutes = 10, joins = 3) {
  const c = await post({ action: 'create', minutes });
  assert.equal(c.status, 201);
  const seats = [{ seat: 1, token: c.json.token }];
  for (let i = 0; i < joins; i++) {
    const j = await post({ action: 'join', code: c.json.code });
    assert.equal(j.status, 200);
    seats.push({ seat: j.json.seat, token: j.json.token });
  }
  return { code: c.json.code, seats };
}

// ---------- 7.2 full flow ----------

test('full HTTP flow: create, join, start, say, spoil, lens, answer', async () => {
  setT(realNow());
  const T = fakeNow;
  const seen = new Set();
  const records = []; // { seat, text }
  const rec = (seat, r) => { seen.add(r.status); records.push({ seat, text: r.text, r }); return r; };

  const created = rec(1, await post({ action: 'create', minutes: 10 }));
  assert.equal(created.status, 201);
  const { code } = created.json;
  const tokens = { 1: created.json.token };
  for (let i = 0; i < 3; i++) {
    const j = rec(i + 2, await post({ action: 'join', code: code.toLowerCase() }));
    assert.equal(j.status, 200);
    assert.equal(j.json.seat, i + 2);
    tokens[j.json.seat] = j.json.token;
  }
  seen.add((await post({ action: 'join', code: 'AB' })).status); // 400
  seen.add((await post({ action: 'join', code: 'AAAA' })).status); // 404 (unknown)
  seen.add((await get(code, 'nope')).status); // 403
  const nonHost = rec(2, await post({ action: 'start', code, token: tokens[2] }));
  assert.equal(nonHost.json.error, 'not_host');
  const started = rec(1, await post({ action: 'start', code, token: tokens[1] }));
  assert.equal(started.status, 200);
  assert.equal(started.json.state.phase, 'briefing');
  const late = await post({ action: 'join', code });
  assert.equal(late.status, 409);
  assert.equal(late.json.error, 'started');
  seen.add(late.status);
  const tooSoon = await post({ action: 'say', code, token: tokens[2], text: 'hi' });
  assert.equal(tooSoon.status, 409);
  assert.equal(tooSoon.json.error, 'not_started');
  assert.equal(tooSoon.json.message, 'The clock has not started yet.');
  const earlySpoil = await post({ action: 'spoil', code, token: tokens[3] });
  assert.equal(earlySpoil.status, 409);
  assert.equal(earlySpoil.json.error, 'not_started');
  assert.equal((await get(code, tokens[3])).json.state.seats[2].status, 'in');
  assert.equal((await post({ action: 'answer', code, token: tokens[1], answer: 'no' })).json.error, 'wrong_phase');

  const fragments = {};
  for (const s of [1, 2, 3, 4]) {
    const g = rec(s, await get(code, tokens[s]));
    fragments[s] = g.json.state.you.fragment;
    assert.ok(FRAGMENTS.includes(fragments[s]));
  }
  assert.equal(new Set(Object.values(fragments)).size, 4);

  setT(T + 40000);
  const atStart = await post({ action: 'say', code, token: tokens[4], text: 'on the dot' });
  assert.equal(atStart.status, 200);
  assert.equal(atStart.json.state.messages.at(-1).text, 'on the dot');

  setT(T + 41000);
  const said = rec(2, await post({ action: 'say', code, token: tokens[2], text: '  hello  ' }));
  assert.equal(said.status, 200);
  assert.equal(said.json.state.phase, 'sitting');
  assert.equal(said.json.state.messages.at(-1).text, 'hello');
  const fast = rec(2, await post({ action: 'say', code, token: tokens[2], text: 'again' }));
  assert.equal(fast.status, 429);
  assert.equal(fast.json.error, 'slow');
  assert.equal((await post({ action: 'say', code, token: tokens[2], text: '   ' })).status, 400);

  const spoiled = rec(3, await post({ action: 'spoil', code, token: tokens[3] }));
  assert.equal(spoiled.json.state.seats[2].status, 'spoiled');

  let state = (await get(code, tokens[1])).json.state;
  const holder = state.lensSeat;
  const others = state.seats.filter((s) => s.status === 'in' && s.seat !== holder).map((s) => s.seat);
  const np = rec(others[0], await post({ action: 'lens', code, token: tokens[others[0]], toSeat: holder }));
  assert.equal(np.json.error, 'no_lens');
  const bt = rec(holder, await post({ action: 'lens', code, token: tokens[holder], toSeat: 3 }));
  assert.equal(bt.json.error, 'bad_target');
  const pass = rec(holder, await post({ action: 'lens', code, token: tokens[holder], toSeat: others[0] }));
  assert.equal(pass.json.state.lensSeat, others[0]);

  const early = await post({ action: 'answer', code, token: tokens[1], answer: 'no' });
  assert.equal(early.json.error, 'wrong_phase');

  setT(T + 40000 + 562500 + 1);
  const ans = rec(1, await post({ action: 'answer', code, token: tokens[1], answer: 'no' }));
  assert.equal(ans.json.state.you.status, 'passed');
  assert.equal(ans.json.state.phase, 'return');
  const bad = rec(2, await post({ action: 'answer', code, token: tokens[2], answer: 'time' }));
  assert.equal(bad.json.state.you.status, 'failed');

  setT(T + 40000 + 600000);
  const final = rec(null, await get(code));
  assert.equal(final.json.state.phase, 'ended');
  assert.deepEqual(final.json.state.seats.map((s) => s.status), ['passed', 'failed', 'spoiled', 'timeout']);
  assert.ok(!('you' in final.json.state));

  for (const code of [200, 201, 400, 403, 404, 409, 429]) assert.ok(seen.has(code), `status ${code} seen`);
  for (const r of records) assert.equal(r.r.headers.get('cache-control'), 'no-store');
  // privacy: no body holds another seat's token or fragment
  for (const { seat, text } of records) {
    for (const s of [1, 2, 3, 4]) {
      if (s === seat) continue;
      assert.ok(!text.includes(tokens[s]), `token of ${s} leaked to ${seat}`);
      assert.ok(!text.includes(JSON.stringify(fragments[s])), `fragment of ${s} leaked to ${seat}`);
    }
    if (seat === null) for (const s of [1, 2, 3, 4]) assert.ok(!text.includes(tokens[s]));
    assert.ok(!text.includes('misleading'));
  }
  setT(realNow());
});

// ---------- 7.3 static path rejection ----------

test('blocked and hostile static paths answer 404', async () => {
  const paths = [
    '/.kiro/steering/tech.md', '/.KIRO/steering/tech.md', '/api/_lib/game.js', '/api/room.js', '/API/room.js',
    '/Api/Room.js', '/tests/api.test.js', '/TESTS/api.test.js', '/kiro-log/x.json', '/node_modules/x/index.js',
    '/../package.json', '/css/../package.json', '/%2e%2e/package.json', '/css/%2e%2e/package.json',
    '/css//exam.css', '//package.json', '/css%2f..%2fpackage.json', '/css%5c..%5cpackage.json', '/package.json%00.png',
    '/%00', '/.git/config', '/missing-file.css', '/api/room/', '/api',
  ];
  for (const p of paths) {
    const r = await raw('GET', p);
    assert.equal(r.status, 404, p);
    assert.ok(!r.body.includes('"name": "exam"'), p);
  }
});

// ---------- 7.4 P31 ----------

function fakeReq(chunks) {
  return Readable.from(chunks.map((c) => Buffer.from(c)));
}
function caught(p) { return p.then(() => null, (e) => e); }

// Feature: group-room, Property 31: body parsing handles valid, oversized, and malformed input
forAll('P31 readJson', async (rng) => {
  const obj = { a: int(rng, 0, 1e6), s: 'é'.repeat(int(rng, 0, 50)), n: { x: [1, 2, 3] } };
  const text = JSON.stringify(obj);
  const cut = int(rng, 0, text.length);
  const parts = [text.slice(0, cut), text.slice(cut)];
  assert.deepEqual(await readJson(fakeReq(parts)), obj);
  assert.deepEqual(await readJson({ body: obj }), obj);
  const big = JSON.stringify({ pad: 'x'.repeat(8200 + int(rng, 0, 5000)) });
  assert.deepEqual(await caught(readJson(fakeReq([big.slice(0, 5000), big.slice(5000)]))), { code: 'too_big' });
  const junk = pick(rng, ['', '{', 'not json', '[]', '5', 'null', '"s"', '{"a":']);
  assert.deepEqual(await caught(readJson(fakeReq([junk]))), { code: 'bad_json' });
});

test('P31 over HTTP: too_big and bad_json', async () => {
  const big = await call('POST', '/api/room', JSON.stringify({ action: 'create', pad: 'x'.repeat(9000) }));
  assert.equal(big.status, 400);
  assert.equal(big.json.error, 'too_big');
  for (const body of ['{', '[]', 'nope', '']) {
    const r = await call('POST', '/api/room', body, { 'content-type': 'application/json' });
    assert.equal(r.status, 400, body);
    assert.equal(r.json.error, 'bad_json');
  }
});

// ---------- 7.5 P32 ----------

// Feature: group-room, Property 32: unknown HTTP methods and actions are rejected uniformly
forAll('P32 methods and actions', async (rng) => {
  const method = pick(rng, ['PUT', 'DELETE', 'PATCH']);
  const r = await call(method, '/api/room', method === 'DELETE' ? undefined : {});
  assert.equal(r.status, 405);
  assert.equal(r.json.error, 'bad_method');
  const action = pick(rng, ['', 'nope', 'CREATE', 'drop', 'x'.repeat(int(rng, 1, 20)), 5, null]);
  const a = await post(action === undefined ? {} : { action });
  assert.equal(a.status, 400);
  assert.equal(a.json.error, 'bad_action');
}, 40);

// ---------- 7.6 P33 ----------

// Feature: group-room, Property 33: every API response carries the required headers
forAll('P33 headers', async (rng) => {
  const reqs = [
    () => post({ action: 'create' }),
    () => post({ action: 'nope' }),
    () => call('PUT', '/api/room', {}),
    () => get('ZZZZ'),
    () => call('GET', '/api/room'),
    () => call('POST', '/api/room', '{'),
    () => post({ action: 'say', code: 'ZZZZ', token: 'x', text: 'a' }),
  ];
  const r = await pick(rng, reqs)();
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.headers.get('content-type'), /^application\/json; charset=utf-8$/);
}, 40);

// ---------- 7.7 P34 ----------

// Feature: group-room, Property 34: rooms expire after six hours
forAll('P34 expiry', async (rng) => {
  const T = realNow();
  setT(T);
  const { code, seats } = await makeRoom(10, 1);
  const H = 6 * 3600 * 1000;
  setT(T + H - 1);
  assert.equal((await get(code, seats[0].token)).status, 200);
  setT(T + H - 1 + 0);
  assert.equal((await post({ action: 'ping', code, token: seats[0].token })).status, 200);
  setT(T + H + int(rng, 0, 1000));
  assert.equal((await get(code)).json.error, 'no_room');
  assert.equal((await post({ action: 'join', code })).status, 404);
  assert.equal((await post({ action: 'ping', code, token: seats[0].token })).status, 404);
  setT(realNow());
}, 10);

// ---------- 7.8 P23 ----------

// Feature: group-room, Property 23: token resolution is room-scoped
forAll('P23 token scope', async (rng) => {
  const T = realNow();
  setT(T);
  const A = await makeRoom(10, 1);
  const B = await makeRoom(10, 1);
  assert.equal((await get(B.code, A.seats[0].token)).json.error, 'bad_token');
  assert.equal((await post({ action: 'ping', code: B.code, token: A.seats[1].token })).status, 403);
  assert.equal((await post({ action: 'ping', code: B.code })).status, 403);
  assert.equal((await post({ action: 'ping', code: B.code, token: 5 })).status, 403);
  // lastSeen refresh
  setT(T + 16000);
  const spectator = (await get(B.code)).json.state;
  assert.deepEqual(spectator.seats.map((s) => s.here), [false, false]);
  const ping = await post({ action: 'ping', code: B.code, token: B.seats[1].token });
  assert.deepEqual(ping.json.state.seats.map((s) => s.here), [false, true]);
  setT(realNow());
}, 10);

// ---------- 7.9 to 7.11 store ----------

// Feature: group-room, Property 36: store insert/get round trip and collision behavior
forAll('P36 store insert/get', async (rng) => {
  const store = createStore();
  const room = createRoom({ minutes: 20, now: 5, rng });
  room.code = 'T' + String(int(rng, 0, 1e9)).padStart(9, '0').slice(0, 3).replace(/\d/g, 'X');
  globalThis[MEMORY_KEY]?.delete(room.code);
  assert.equal(await store.insert(room), true);
  assert.deepEqual(await store.get(room.code), room);
  const other = { ...structuredClone(room), minutes: 80 };
  assert.equal(await store.insert(other), false);
  assert.deepEqual(await store.get(room.code), room);
  assert.equal(await store.get('NOPE'), null);
  globalThis[MEMORY_KEY].delete(room.code);
});

// Feature: group-room, Property 37: mutate contract and version bookkeeping
forAll('P37 mutate', async (rng) => {
  const store = createStore();
  const room = createRoom({ minutes: 20, now: 5, rng });
  room.code = 'MUTX';
  globalThis[MEMORY_KEY].delete('MUTX');
  let called = 0;
  assert.equal(await store.mutate('MUTX', () => { called++; return { room }; }), null);
  assert.equal(called, 0);
  await store.insert(room);
  const n = int(rng, 1, 10);
  for (let i = 0; i < n; i++) {
    const out = await store.mutate('MUTX', (r) => {
      assert.equal(r.minutes, i === 0 ? 20 : 10 + i);
      return { room: { ...r, minutes: 11 + i }, result: { i }, error: undefined };
    });
    assert.equal(out.result.i, i);
  }
  assert.equal(globalThis[MEMORY_KEY].get('MUTX').version, n);
  assert.equal((await store.get('MUTX')).minutes, 10 + n);
  globalThis[MEMORY_KEY].delete('MUTX');
}, 30);

// Feature: group-room, Property 38: file-persisted Memory_Store round trip
forAll('P38 file persistence', async (rng) => {
  const file = path.join(os.tmpdir(), `exam-store-${process.pid}-${Math.floor(rng() * 1e9)}.json`);
  const saved = globalThis[MEMORY_KEY];
  try {
    process.env.EXAM_STORE_FILE = file;
    globalThis[MEMORY_KEY] = new Map();
    const store = createStore();
    const rooms = [];
    for (let i = 0; i < int(rng, 1, 4); i++) {
      const r = createRoom({ minutes: 20, now: 7, rng });
      if (await store.insert(r)) rooms.push(r);
    }
    const last = rooms[0];
    await store.mutate(last.code, (r) => ({ room: { ...r, minutes: 80 } }));
    last.minutes = 80;
    globalThis[MEMORY_KEY] = new Map();
    const fresh = createStore();
    for (const r of rooms) assert.deepEqual(await fresh.get(r.code), r);
  } finally {
    delete process.env.EXAM_STORE_FILE;
    globalThis[MEMORY_KEY] = saved;
    fs.rmSync(file, { force: true });
    fs.rmSync(`${file}.tmp`, { force: true });
  }
}, 20);

// ---------- 7.12 to 7.14 static ----------

// Feature: group-room, Property 39: static file content type matches extension
forAll('P39 content types', async (rng) => {
  const ext = pick(rng, Object.keys(CONTENT_TYPES));
  const r = resolveStaticPath(`/dir/file${int(rng, 0, 99)}${ext.toUpperCase() === ext ? ext : ext}`);
  assert.equal(r.type, CONTENT_TYPES[ext]);
  assert.equal(resolveStaticPath('/file.exe'), null);
});

test('P39 over HTTP', async () => {
  const pkg = await raw('GET', '/package.json');
  assert.equal(pkg.status, 200);
  assert.equal(pkg.headers['content-type'], 'application/json; charset=utf-8');
  const dev = await raw('GET', '/dev-server.mjs');
  assert.equal(dev.headers['content-type'], 'text/javascript; charset=utf-8');
  const root = await raw('GET', '/');
  assert.ok([200, 404].includes(root.status));
  if (root.status === 200) assert.equal(root.headers['content-type'], 'text/html; charset=utf-8');
});

// Feature: group-room, Property 40: path traversal and blocked paths always 404
forAll('P40 blocked paths', (rng) => {
  const blocked = pick(rng, ['.kiro', 'api', 'tests', 'kiro-log', 'node_modules']);
  const cased = [...blocked].map((c) => (rng() < 0.5 ? c.toUpperCase() : c)).join('');
  const leaf = pick(rng, ['a.js', 'b.json', 'c.css']);
  const adversarial = [
    `/${cased}/${leaf}`,
    `/${cased}`,
    `/x/../${leaf}`,
    `/../${leaf}`,
    `/x/%2e%2e/${leaf}`,
    `/x/%2E%2E/${leaf}`,
    `/x%2f${leaf}`,
    `/x%5C${leaf}`,
    `/x//${leaf}`,
    `/${leaf}%00`,
    `/x/${leaf}\0`,
    `/%E0%A4%A/${leaf}`,
    `/${'../'.repeat(int(rng, 1, 6))}etc/passwd`,
  ];
  for (const p of adversarial) assert.equal(resolveStaticPath(p), null, JSON.stringify(p));
});

// Feature: group-room, Property 41: static methods other than GET/HEAD are rejected
forAll('P41 static methods', async (rng) => {
  const method = pick(rng, ['POST', 'PUT', 'DELETE', 'PATCH']);
  const r = await raw(method, '/package.json');
  assert.equal(r.status, 405);
  assert.ok(!r.body.includes('exam'));
  const head = await raw('HEAD', '/package.json');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
}, 20);

// ---------- 7.15 mocked Postgres ----------

function fakeSql({ conflicts = 0 } = {}) {
  const table = new Map();
  const calls = [];
  let left = conflicts;
  const sql = {
    calls,
    table,
    async query(text, params = []) {
      calls.push({ text, params });
      if (/^CREATE TABLE IF NOT EXISTS exam_rooms/.test(text)) return [];
      if (/^INSERT/.test(text)) {
        if (table.has(params[0])) return [];
        table.set(params[0], { data: JSON.parse(params[1]), version: 0 });
        return [{ code: params[0] }];
      }
      if (/^SELECT/.test(text)) {
        const row = table.get(params[0]);
        return row ? [{ data: row.data, version: row.version }] : [];
      }
      if (/^UPDATE/.test(text)) {
        const row = table.get(params[0]);
        if (left > 0) {
          left--;
          row.version += 1; // someone else wrote
          return [];
        }
        if (!row || row.version !== params[1]) return [];
        table.set(params[0], { data: JSON.parse(params[2]), version: params[3] });
        return [{ code: params[0] }];
      }
      throw new Error(`unexpected sql: ${text}`);
    },
  };
  return sql;
}

test('Postgres store: table creation, parameters, retry and busy', async () => {
  const rng = makeRng(77);
  const room = createRoom({ minutes: 20, now: 9, rng });

  const sql0 = fakeSql();
  const s0 = createPostgresStore({ sql: sql0 });
  assert.equal(await s0.insert(room), true);
  assert.equal(await s0.insert(room), false);
  assert.match(sql0.calls[0].text, /CREATE TABLE IF NOT EXISTS exam_rooms \(code text primary key, data jsonb not null, version int not null, created_at timestamptz default now\(\)\)/);
  assert.equal(sql0.calls.filter((c) => /CREATE TABLE/.test(c.text)).length, 1);
  for (const c of sql0.calls) assert.ok(!c.text.includes(room.code), 'no value in SQL text');
  assert.deepEqual(await s0.get(room.code), room);
  assert.equal(await s0.get('NOPE'), null);
  assert.equal(await s0.mutate('NOPE', () => assert.fail('fn must not run')), null);

  let runs = 0;
  const out = await s0.mutate(room.code, (r) => { runs++; return { room: { ...r, minutes: 80 }, result: 1 }; });
  assert.equal(out.result, 1);
  assert.equal(runs, 1);
  const upd = sql0.calls.filter((c) => /^UPDATE/.test(c.text)).at(-1);
  assert.match(upd.text, /WHERE code = \$1 AND version = \$2/);
  assert.equal(upd.params[1], 0);
  assert.equal(sql0.table.get(room.code).version, 1);

  const sql1 = fakeSql({ conflicts: 1 });
  const s1 = createPostgresStore({ sql: sql1 });
  await s1.insert(room);
  runs = 0;
  await s1.mutate(room.code, (r) => { runs++; return { room: r }; });
  assert.equal(runs, 2);

  const sql5 = fakeSql({ conflicts: 5 });
  const s5 = createPostgresStore({ sql: sql5 });
  await s5.insert(room);
  runs = 0;
  const err = await caught(s5.mutate(room.code, (r) => { runs++; return { room: r }; }));
  assert.equal(err.code, 'busy');
  assert.equal(runs, 5);
});

test('handler maps a store that stays in conflict to 409 busy', async () => {
  const rng = makeRng(78);
  const sql = fakeSql();
  const store = createPostgresStore({ sql });
  const handler = makeHandler(() => store);
  const room = createRoom({ minutes: 20, now: Date.now(), rng });
  await store.insert(room);
  // a client that always conflicts on UPDATE
  const conflicting = fakeSql({ conflicts: 1000 });
  conflicting.table.set(room.code, { data: room, version: 0 });
  const busyHandler = makeHandler(() => createPostgresStore({ sql: conflicting }));
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
  await busyHandler({ method: 'POST', url: '/api/room', headers: {}, body: { action: 'ping', code: room.code, token: room.seats[0].token } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(JSON.parse(res.body).error, 'busy');
  assert.equal(res.headers['cache-control'], 'no-store');

  const ok = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
  await handler({ method: 'POST', url: '/api/room', headers: {}, body: { action: 'ping', code: room.code, token: room.seats[0].token } }, ok);
  assert.equal(ok.statusCode, 200);
});

test('send writes status, JSON body and headers', () => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  send(res, 201, { a: 1 });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body, '{"a":1}');
  assert.equal(res.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(res.headers['Cache-Control'], 'no-store');
});
