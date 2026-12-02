import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { wipeAll, saveRoom, setConsent, updateStats, getRooms, getConsent, getStats } from "./store.ts";

class Mem {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}
// Object.keys(localStorage) must list the stored keys, so expose them as own properties via a proxy.
function storage() {
  const mem = new Mem();
  return new Proxy(mem, {
    ownKeys: () => [...mem.m.keys()],
    getOwnPropertyDescriptor: (_t, k) => (mem.m.has(String(k)) ? { enumerable: true, configurable: true, value: mem.m.get(String(k)) } : undefined),
  });
}

type Call = { url: string; body: { hostToken: string } };
let calls: Call[] = [];
function setup(handler: (url: string) => Response | Promise<Response>) {
  const g = globalThis as Record<string, unknown>;
  g.localStorage = storage();
  g.sessionStorage = storage();
  g.window = { addEventListener() {}, removeEventListener() {} };
  calls = [];
  g.fetch = async (url: string, init: { body: string }) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return handler(url);
  };
}

beforeEach(() => setup(() => new Response(null, { status: 200 })));

test("setConsent writes the record under doppel.consent.v1", () => {
  setConsent({ at: 123, ownWriting: true, labelling: true });
  assert.deepEqual(JSON.parse(localStorage.getItem("doppel.consent.v1")!), { at: 123, ownWriting: true, labelling: true });
});

test("wipeAll sends one DELETE per hosted room with its host token", async () => {
  saveRoom("AAAA", "tok-a");
  saveRoom("BBBB", "tok-b");
  const r = await wipeAll();
  assert.deepEqual(r, { roomsDeleted: 2, roomsFailed: 0 });
  assert.deepEqual(calls.map((c) => [c.url, c.body.hostToken]).sort(), [["/api/rooms/AAAA", "tok-a"], ["/api/rooms/BBBB", "tok-b"]]);
});

test("404 counts as deleted, a server error and a thrown fetch count as failed", async () => {
  (globalThis as Record<string, unknown>).fetch = async (url: string) => {
    if (url.endsWith("GONE")) return new Response(null, { status: 404 });
    if (url.endsWith("BOOM")) return new Response(null, { status: 500 });
    throw new TypeError("offline");
  };
  saveRoom("GONE", "t1"); saveRoom("BOOM", "t2"); saveRoom("DOWN", "t3");
  const r = await wipeAll();
  assert.deepEqual(r, { roomsDeleted: 1, roomsFailed: 2 });
});

test("wipeAll leaves no doppel key and resets consent, rooms and stats", async () => {
  setConsent({ at: 1, ownWriting: true, labelling: true });
  saveRoom("AAAA", "tok");
  updateStats((s) => ({ ...s, draftsCopied: 5 }));
  localStorage.setItem("doppel.twin.v1", "{}");
  localStorage.setItem("doppel.demorooms.v1", "[]");
  localStorage.setItem("doppel.counted.v1", "[]");
  localStorage.setItem("other.key", "keep");
  sessionStorage.setItem("doppel.friendName", "x");
  await wipeAll();
  assert.deepEqual(Object.keys(localStorage).filter((k) => k.startsWith("doppel.")), []);
  assert.equal(localStorage.getItem("other.key"), "keep");
  assert.equal(sessionStorage.length, 0);
  assert.equal(getConsent(), null);
  assert.deepEqual(getRooms(), {});
  assert.equal(getStats().draftsCopied, 0);
});
