/**
 * Shared state for households. Postgres (Neon, via the Vercel marketplace) when DATABASE_URL is set,
 * otherwise an in-memory store so `npm run dev` works with no setup.
 * Privacy rule: this module stores events, never the elder's audio or conversation text.
 */
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { EMPTY_MEMORY, type EventKind, type FamilyMessage, type HouseEvent, type Household, type Med, type Memory, type Relation } from "./types";

export interface PushSub {
  endpoint: string;
  sub: unknown;
  /** Who gets it: the family (alerts) or her phone (medicine reminders, family requests). */
  role?: "family" | "elder";
}

export interface NewHousehold extends Omit<Household, "createdAt"> {}

export interface Store {
  createHousehold(h: NewHousehold, meds: Omit<Med, "id">[]): Promise<void>;
  getHousehold(id: string): Promise<Household | null>;
  getHouseholdByDeviceCode(code: string): Promise<Household | null>;
  updateHousehold(id: string, patch: Partial<Omit<Household, "id" | "createdAt" | "isDemo">>): Promise<void>;
  /** Event timestamps default to `at`; callers pass the household clock. */
  listMeds(id: string): Promise<Med[]>;
  replaceMeds(id: string, meds: Omit<Med, "id">[]): Promise<void>;
  addEvent(id: string, kind: EventKind, data: Record<string, unknown>, at?: Date): Promise<HouseEvent>;
  listEvents(id: string, since: Date): Promise<HouseEvent[]>;
  addMessage(
    id: string,
    m: { fromName: string; relation: Relation; text: string; audio: Buffer | null; audioMime: string | null; durationSec: number; createdAt?: Date },
  ): Promise<FamilyMessage>;
  listMessages(id: string, limit: number): Promise<FamilyMessage[]>;
  getMessageAudio(id: string, messageId: number): Promise<{ audio: Buffer; mime: string } | null>;
  markMessagePlayed(id: string, messageId: number, at: Date): Promise<boolean>;
  savePushSub(id: string, sub: PushSub): Promise<void>;
  listPushSubs(id: string, role?: "family" | "elder"): Promise<PushSub[]>;
  deletePushSub(endpoint: string): Promise<void>;
  /** Returns true the first time a key is claimed for a household. */
  claimAlert(id: string, key: string): Promise<boolean>;
  /** Gives a claimed alert key back, so a push that reached nobody is tried again on the next check. */
  releaseAlert(id: string, key: string): Promise<void>;
  /** Increments today's AI call counter; returns false once the cap is reached. */
  bumpAiUsage(cap: number): Promise<boolean>;
  listActiveHouseholdIds(): Promise<string[]>;
  cleanup(): Promise<{ demos: number; audio: number; events: number }>;
}

/* ------------------------------------------------------------------ Postgres */

type Row = Record<string, any>;

function toHousehold(r: Row): Household {
  return {
    id: r.id,
    elderName: r.elder_name,
    familyName: r.family_name,
    spiritName: r.spirit_name,
    lang: r.lang,
    tz: r.tz,
    quietHours: Number(r.quiet_hours),
    wakeHour: Number(r.wake_hour),
    sleepHour: Number(r.sleep_hour),
    graceMin: Number(r.grace_min),
    knockTimeoutMin: Number(r.knock_timeout_min ?? 15),
    phone: r.phone ?? "",
    familyRelation: r.family_relation ?? "family",
    // Households made before device codes existed keep using their id on the device.
    deviceCode: r.device_code || r.id,
    memory: toMemory(r.memory),
    clockOffsetMin: Number(r.clock_offset_min ?? 0),
    isDemo: Boolean(r.is_demo),
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export function toMemory(v: unknown): Memory {
  const m = (v && typeof v === "object" ? v : {}) as Partial<Memory>;
  return {
    people: Array.isArray(m.people) ? m.people : [],
    places: Array.isArray(m.places) ? m.places : [],
    notes: Array.isArray(m.notes) ? m.notes : [],
    routines: Array.isArray(m.routines) ? m.routines : [],
  };
}

function toMessage(r: Row): FamilyMessage {
  return {
    id: Number(r.id),
    fromName: r.from_name,
    relation: r.relation,
    text: r.text,
    hasAudio: Boolean(r.has_audio),
    audioMime: r.audio_mime ?? null,
    durationSec: Number(r.duration_sec ?? 0),
    createdAt: new Date(r.created_at).toISOString(),
    playedAt: r.played_at ? new Date(r.played_at).toISOString() : null,
  };
}

const SCHEMA = [
  `create table if not exists households (
    id text primary key,
    elder_name text not null,
    family_name text not null,
    spirit_name text not null,
    lang text not null,
    tz text not null,
    quiet_hours int not null default 4,
    wake_hour int not null default 8,
    sleep_hour int not null default 21,
    grace_min int not null default 60,
    clock_offset_min int not null default 0,
    is_demo boolean not null default false,
    created_at timestamptz not null default now()
  )`,
  `alter table households add column if not exists knock_timeout_min int not null default 15`,
  `alter table households add column if not exists phone text not null default ''`,
  `alter table households add column if not exists family_relation text not null default 'family'`,
  `alter table households add column if not exists device_code text`,
  `create unique index if not exists households_device_code on households(device_code)`,
  `alter table households add column if not exists memory jsonb not null default '{}'::jsonb`,
  `create table if not exists meds (
    id serial primary key,
    household_id text not null references households(id) on delete cascade,
    name text not null,
    dose_label text not null,
    times text[] not null,
    active boolean not null default true
  )`,
  `create table if not exists events (
    id bigserial primary key,
    household_id text not null references households(id) on delete cascade,
    kind text not null,
    at timestamptz not null default now(),
    data jsonb not null default '{}'::jsonb
  )`,
  `create index if not exists events_house_at on events(household_id, at desc)`,
  `create table if not exists messages (
    id bigserial primary key,
    household_id text not null references households(id) on delete cascade,
    from_name text not null,
    relation text not null default 'family',
    text text not null default '',
    audio bytea,
    audio_mime text,
    duration_sec int not null default 0,
    created_at timestamptz not null default now(),
    played_at timestamptz
  )`,
  `create index if not exists messages_house on messages(household_id, created_at desc)`,
  `create table if not exists push_subs (
    endpoint text primary key,
    household_id text not null references households(id) on delete cascade,
    sub jsonb not null,
    created_at timestamptz not null default now()
  )`,
  `alter table push_subs add column if not exists role text not null default 'family'`,
  `create table if not exists alerts_sent (
    household_id text not null references households(id) on delete cascade,
    key text not null,
    at timestamptz not null default now(),
    primary key (household_id, key)
  )`,
  `create table if not exists ai_usage (day date primary key, count int not null default 0)`,
];

class PgStore implements Store {
  private sql: NeonQueryFunction<false, false>;
  private ready: Promise<void> | null = null;
  constructor(url: string) {
    this.sql = neon(url);
  }
  private async q(text: string, params: unknown[] = []): Promise<Row[]> {
    if (!this.ready) {
      this.ready = (async () => {
        for (const stmt of SCHEMA) await this.sql.query(stmt);
      })().catch((e) => {
        this.ready = null;
        throw e;
      });
    }
    await this.ready;
    return (await this.sql.query(text, params)) as Row[];
  }

  async createHousehold(h: NewHousehold, meds: Omit<Med, "id">[]) {
    await this.q(
      `insert into households (id, elder_name, family_name, spirit_name, lang, tz, quiet_hours, wake_hour, sleep_hour, grace_min, is_demo, clock_offset_min, knock_timeout_min, phone, family_relation, device_code, memory)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [h.id, h.elderName, h.familyName, h.spiritName, h.lang, h.tz, h.quietHours, h.wakeHour, h.sleepHour, h.graceMin, h.isDemo, h.clockOffsetMin, h.knockTimeoutMin, h.phone, h.familyRelation, h.deviceCode, JSON.stringify(h.memory ?? EMPTY_MEMORY)],
    );
    await this.replaceMeds(h.id, meds);
  }
  async getHousehold(id: string) {
    const rows = await this.q(`select * from households where id = $1`, [id]);
    return rows[0] ? toHousehold(rows[0]) : null;
  }
  async getHouseholdByDeviceCode(code: string) {
    const rows = await this.q(`select * from households where device_code = $1`, [code]);
    return rows[0] ? toHousehold(rows[0]) : null;
  }
  async updateHousehold(id: string, p: Partial<Household>) {
    const map: Record<string, string> = {
      elderName: "elder_name",
      familyName: "family_name",
      spiritName: "spirit_name",
      lang: "lang",
      tz: "tz",
      quietHours: "quiet_hours",
      wakeHour: "wake_hour",
      sleepHour: "sleep_hour",
      graceMin: "grace_min",
      clockOffsetMin: "clock_offset_min",
      knockTimeoutMin: "knock_timeout_min",
      phone: "phone",
      familyRelation: "family_relation",
      memory: "memory",
    };
    const sets: string[] = [];
    const vals: unknown[] = [id];
    for (const [k, col] of Object.entries(map)) {
      const v = (p as Record<string, unknown>)[k];
      if (v !== undefined) {
        vals.push(k === "memory" ? JSON.stringify(v) : v);
        sets.push(`${col} = $${vals.length}`);
      }
    }
    if (sets.length) await this.q(`update households set ${sets.join(", ")} where id = $1`, vals);
  }
  async listMeds(id: string) {
    const rows = await this.q(`select * from meds where household_id = $1 order by id`, [id]);
    return rows.map((r) => ({ id: Number(r.id), name: r.name, doseLabel: r.dose_label, times: r.times, active: r.active }));
  }
  async replaceMeds(id: string, meds: Omit<Med, "id">[]) {
    // Keep ids of meds whose name is unchanged so past dose events still match.
    const existing = await this.listMeds(id);
    const keep = new Set<number>();
    for (const m of meds) {
      const match = existing.find((e) => e.name.toLowerCase() === m.name.toLowerCase() && !keep.has(e.id));
      if (match) {
        keep.add(match.id);
        await this.q(`update meds set dose_label=$2, times=$3, active=$4 where id=$1`, [match.id, m.doseLabel, m.times, m.active]);
      } else {
        const r = await this.q(
          `insert into meds (household_id, name, dose_label, times, active) values ($1,$2,$3,$4,$5) returning id`,
          [id, m.name, m.doseLabel, m.times, m.active],
        );
        keep.add(Number(r[0].id));
      }
    }
    const drop = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
    if (drop.length) await this.q(`delete from meds where id = any($1::int[])`, [drop]);
  }
  async addEvent(id: string, kind: EventKind, data: Record<string, unknown>, at?: Date) {
    const rows = await this.q(
      `insert into events (household_id, kind, data, at) values ($1,$2,$3,$4) returning id, kind, at, data`,
      [id, kind, JSON.stringify(data), (at ?? new Date()).toISOString()],
    );
    const r = rows[0];
    return { id: Number(r.id), kind: r.kind, at: new Date(r.at).toISOString(), data: r.data };
  }
  async listEvents(id: string, since: Date) {
    const rows = await this.q(
      `select id, kind, at, data from events where household_id = $1 and at >= $2 order by at asc limit 5000`,
      [id, since.toISOString()],
    );
    return rows.map((r) => ({ id: Number(r.id), kind: r.kind, at: new Date(r.at).toISOString(), data: r.data ?? {} }));
  }
  async addMessage(id: string, m: Parameters<Store["addMessage"]>[1]) {
    const rows = await this.q(
      `insert into messages (household_id, from_name, relation, text, audio, audio_mime, duration_sec, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       returning id, from_name, relation, text, audio is not null as has_audio, audio_mime, duration_sec, created_at, played_at`,
      [id, m.fromName, m.relation, m.text, m.audio, m.audioMime, m.durationSec, (m.createdAt ?? new Date()).toISOString()],
    );
    return toMessage(rows[0]);
  }
  async listMessages(id: string, limit: number) {
    const rows = await this.q(
      `select id, from_name, relation, text, audio is not null as has_audio, audio_mime, duration_sec, created_at, played_at
       from messages where household_id = $1 order by created_at desc limit $2`,
      [id, limit],
    );
    return rows.map(toMessage);
  }
  async getMessageAudio(id: string, messageId: number) {
    const rows = await this.q(`select audio, audio_mime from messages where household_id = $1 and id = $2`, [id, messageId]);
    const r = rows[0];
    if (!r || !r.audio) return null;
    const audio = Buffer.isBuffer(r.audio)
      ? r.audio
      : typeof r.audio === "string" && r.audio.startsWith("\\x")
        ? Buffer.from(r.audio.slice(2), "hex")
        : Buffer.from(r.audio);
    return { audio, mime: r.audio_mime || "audio/webm" };
  }
  async markMessagePlayed(id: string, messageId: number, at: Date) {
    const rows = await this.q(
      `update messages set played_at = $3 where household_id = $1 and id = $2 and played_at is null returning id`,
      [id, messageId, at.toISOString()],
    );
    return rows.length > 0;
  }
  async savePushSub(id: string, s: PushSub) {
    await this.q(
      `insert into push_subs (endpoint, household_id, sub, role) values ($1,$2,$3,$4)
       on conflict (endpoint) do update set household_id = excluded.household_id, sub = excluded.sub, role = excluded.role`,
      [s.endpoint, id, JSON.stringify(s.sub), s.role ?? "family"],
    );
  }
  async listPushSubs(id: string, role: "family" | "elder" = "family") {
    const rows = await this.q(`select endpoint, sub, role from push_subs where household_id = $1 and role = $2`, [id, role]);
    return rows.map((r) => ({ endpoint: r.endpoint, sub: r.sub, role: r.role }));
  }
  async deletePushSub(endpoint: string) {
    await this.q(`delete from push_subs where endpoint = $1`, [endpoint]);
  }
  async claimAlert(id: string, key: string) {
    const rows = await this.q(
      `insert into alerts_sent (household_id, key) values ($1,$2) on conflict do nothing returning key`,
      [id, key],
    );
    return rows.length > 0;
  }  async releaseAlert(id: string, key: string) {
    await this.q(`delete from alerts_sent where household_id = $1 and key = $2`, [id, key]);
  }

  async bumpAiUsage(cap: number) {
    const rows = await this.q(
      `insert into ai_usage (day, count) values (current_date, 1)
       on conflict (day) do update set count = ai_usage.count + 1 returning count`,
    );
    return Number(rows[0].count) <= cap;
  }
  async listActiveHouseholdIds() {
    const rows = await this.q(
      `select distinct household_id from events where at > now() - interval '3 days' and kind <> 'alert'`,
    );
    return rows.map((r) => r.household_id as string);
  }
  async cleanup() {
    const d = await this.q(`delete from households where is_demo and created_at < now() - interval '2 days' returning id`);
    const a = await this.q(
      `update messages set audio = null where audio is not null and played_at < now() - interval '7 days' returning id`,
    );
    const e = await this.q(`delete from events where at < now() - interval '60 days' returning id`);
    return { demos: d.length, audio: a.length, events: e.length };
  }
}

/* ------------------------------------------------------------------ Memory */

class MemoryStore implements Store {
  houses = new Map<string, Household>();
  meds = new Map<string, Med[]>();
  events = new Map<string, HouseEvent[]>();
  messages = new Map<string, (FamilyMessage & { audio: Buffer | null })[]>();
  subs = new Map<string, { household: string; sub: unknown; role: "family" | "elder" }>();
  alerts = new Set<string>();
  usage = new Map<string, number>();
  seq = 1;

  async createHousehold(h: NewHousehold, meds: Omit<Med, "id">[]) {
    this.houses.set(h.id, { ...h, memory: h.memory ?? EMPTY_MEMORY, createdAt: new Date().toISOString() });
    await this.replaceMeds(h.id, meds);
  }
  async getHousehold(id: string) {
    return this.houses.get(id) ?? null;
  }
  async getHouseholdByDeviceCode(code: string) {
    return [...this.houses.values()].find((h) => h.deviceCode === code) ?? null;
  }
  async updateHousehold(id: string, p: Partial<Household>) {
    const h = this.houses.get(id);
    if (!h) return;
    const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
    this.houses.set(id, { ...h, ...clean });
  }
  async listMeds(id: string) {
    return this.meds.get(id) ?? [];
  }
  async replaceMeds(id: string, meds: Omit<Med, "id">[]) {
    const existing = this.meds.get(id) ?? [];
    this.meds.set(
      id,
      meds.map((m) => {
        const match = existing.find((e) => e.name.toLowerCase() === m.name.toLowerCase());
        return { ...m, id: match ? match.id : this.seq++ };
      }),
    );
  }
  async addEvent(id: string, kind: EventKind, data: Record<string, unknown>, at?: Date) {
    const e = { id: this.seq++, kind, at: (at ?? new Date()).toISOString(), data };
    const list = this.events.get(id) ?? [];
    list.push(e);
    list.sort((a, b) => a.at.localeCompare(b.at));
    this.events.set(id, list);
    return e;
  }
  async listEvents(id: string, since: Date) {
    return (this.events.get(id) ?? []).filter((e) => e.at >= since.toISOString());
  }
  async addMessage(id: string, m: Parameters<Store["addMessage"]>[1]) {
    const msg = {
      id: this.seq++,
      fromName: m.fromName,
      relation: m.relation,
      text: m.text,
      hasAudio: Boolean(m.audio),
      audioMime: m.audioMime,
      durationSec: m.durationSec,
      createdAt: (m.createdAt ?? new Date()).toISOString(),
      playedAt: null,
      audio: m.audio,
    };
    const list = this.messages.get(id) ?? [];
    list.push(msg);
    this.messages.set(id, list);
    const { audio: _a, ...pub } = msg;
    return pub;
  }
  async listMessages(id: string, limit: number) {
    return (this.messages.get(id) ?? [])
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map(({ audio: _a, ...m }) => m);
  }
  async getMessageAudio(id: string, messageId: number) {
    const m = (this.messages.get(id) ?? []).find((x) => x.id === messageId);
    return m?.audio ? { audio: m.audio, mime: m.audioMime || "audio/webm" } : null;
  }
  async markMessagePlayed(id: string, messageId: number, at: Date) {
    const m = (this.messages.get(id) ?? []).find((x) => x.id === messageId);
    if (!m || m.playedAt) return false;
    m.playedAt = at.toISOString();
    return true;
  }
  async savePushSub(id: string, s: PushSub) {
    this.subs.set(s.endpoint, { household: id, sub: s.sub, role: s.role ?? "family" });
  }
  async listPushSubs(id: string, role: "family" | "elder" = "family") {
    return [...this.subs.entries()]
      .filter(([, v]) => v.household === id && v.role === role)
      .map(([endpoint, v]) => ({ endpoint, sub: v.sub, role: v.role }));
  }
  async deletePushSub(endpoint: string) {
    this.subs.delete(endpoint);
  }
  async claimAlert(id: string, key: string) {
    const k = `${id}|${key}`;
    if (this.alerts.has(k)) return false;
    this.alerts.add(k);
    return true;
  }  async releaseAlert(id: string, key: string) {
    this.alerts.delete(`${id}|${key}`);
  }

  async bumpAiUsage(cap: number) {
    const day = new Date().toISOString().slice(0, 10);
    const n = (this.usage.get(day) ?? 0) + 1;
    this.usage.set(day, n);
    return n <= cap;
  }
  async listActiveHouseholdIds() {
    return [...this.houses.keys()];
  }
  async cleanup() {
    return { demos: 0, audio: 0, events: 0 };
  }
}

const g = globalThis as unknown as { __houseStore?: Store };

export function store(): Store {
  if (!g.__houseStore) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    g.__houseStore = url ? new PgStore(url) : new MemoryStore();
  }
  return g.__houseStore;
}

export function usingMemoryStore(): boolean {
  return !(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}
