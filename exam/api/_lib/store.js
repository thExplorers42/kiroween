// Storage adapter: Memory_Store (default) or Postgres_Store (when DATABASE_URL is set).
// The store never inspects game semantics. It only uses `code` and the opaque room.

import fs from 'node:fs';

export const MEMORY_KEY = '__examRoomStore';
export const MAX_ATTEMPTS = 5;

function memoryMap() {
  if (!(globalThis[MEMORY_KEY] instanceof Map)) globalThis[MEMORY_KEY] = new Map();
  return globalThis[MEMORY_KEY];
}

function createMemoryStore({ file } = {}) {
  const map = memoryMap();

  if (file && fs.existsSync(file)) {
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [code, entry] of Object.entries(saved)) if (!map.has(code)) map.set(code, entry);
    } catch {
      // unreadable file: start empty
    }
  }

  function persist() {
    if (!file) return;
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(map)));
    fs.renameSync(tmp, file);
  }

  return {
    async get(code) {
      const e = map.get(code);
      return e ? structuredClone(e.room) : null;
    },
    async insert(room) {
      if (map.has(room.code)) return false;
      map.set(room.code, { room: structuredClone(room), version: 0, createdAt: room.createdAt });
      persist();
      return true;
    },
    async mutate(code, fn) {
      const e = map.get(code);
      if (!e) return null;
      const out = fn(structuredClone(e.room));
      e.room = structuredClone(out.room);
      e.version += 1;
      persist();
      return out;
    },
  };
}

export function createPostgresStore({ url, sql } = {}) {
  let client = sql || null;
  let ready = null;

  async function db() {
    if (!client) {
      const { neon } = await import('@neondatabase/serverless');
      client = neon(url);
    }
    if (!ready) {
      ready = client.query(
        'CREATE TABLE IF NOT EXISTS exam_rooms (code text primary key, data jsonb not null, version int not null, created_at timestamptz default now())',
        [],
      );
    }
    await ready;
    return client;
  }

  const parse = (d) => (typeof d === 'string' ? JSON.parse(d) : d);

  return {
    async get(code) {
      const c = await db();
      const rows = await c.query('SELECT data FROM exam_rooms WHERE code = $1', [code]);
      return rows.length ? parse(rows[0].data) : null;
    },
    async insert(room) {
      const c = await db();
      const rows = await c.query(
        'INSERT INTO exam_rooms (code, data, version) VALUES ($1, $2::jsonb, 0) ON CONFLICT (code) DO NOTHING RETURNING code',
        [room.code, JSON.stringify(room)],
      );
      return rows.length > 0;
    },
    async mutate(code, fn) {
      const c = await db();
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const rows = await c.query('SELECT data, version FROM exam_rooms WHERE code = $1', [code]);
        if (!rows.length) return null;
        const version = rows[0].version;
        const out = fn(parse(rows[0].data));
        const done = await c.query(
          'UPDATE exam_rooms SET data = $3::jsonb, version = $4 WHERE code = $1 AND version = $2 RETURNING code',
          [code, version, JSON.stringify(out.room), version + 1],
        );
        if (done.length > 0) return out;
      }
      throw Object.assign(new Error('busy'), { code: 'busy' });
    },
  };
}

export function createStore() {
  if (process.env.DATABASE_URL) return createPostgresStore({ url: process.env.DATABASE_URL });
  return createMemoryStore({ file: process.env.EXAM_STORE_FILE });
}
