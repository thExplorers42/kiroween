import { test } from "node:test";
import assert from "node:assert/strict";
import { ipHashFor, utcDayOf } from "./privacy.ts";

test("hash is 32 hex chars and does not contain the raw IP", () => {
  const h = ipHashFor("203.0.113.7", "2025-01-01");
  assert.match(h, /^[0-9a-f]{32}$/);
  assert.ok(!h.includes("203"));
});

test("same ip and day give the same hash", () => {
  assert.equal(ipHashFor("203.0.113.7", "2025-01-01"), ipHashFor("203.0.113.7", "2025-01-01"));
});

test("a new UTC day or a new ip changes the hash", () => {
  assert.notEqual(ipHashFor("203.0.113.7", "2025-01-01"), ipHashFor("203.0.113.7", "2025-01-02"));
  assert.notEqual(ipHashFor("203.0.113.7", "2025-01-01"), ipHashFor("203.0.113.8", "2025-01-01"));
});

test("utcDayOf rolls over at UTC midnight", () => {
  assert.equal(utcDayOf(Date.UTC(2025, 0, 1, 23, 59, 59)), "2025-01-01");
  assert.equal(utcDayOf(Date.UTC(2025, 0, 2, 0, 0, 0)), "2025-01-02");
});
