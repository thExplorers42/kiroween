import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ask,
  answer,
  guess,
  fooledCount,
  roundStatus,
  toPublic,
  twinAnswerOk,
  pickHumanIndex,
  positionDeck,
  errorStatus,
  MAX_ROUNDS,
  type RoundState,
} from "./game.ts";

const room = { code: "ABCDE", hostName: "Mara", createdAt: 1, expiresAt: 2 };
const lo = () => 0.1; // humanIndex 0
const hi = () => 0.9; // humanIndex 1

function must<T>(r: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error("expected ok, got " + r.error);
  return r.value;
}

function played(): RoundState[] {
  const r1 = must(ask([], "sam", "what did you eat?", 10));
  const r2 = must(answer(r1, true, "pasta lol", "tacos obviously", lo));
  return [r2];
}

test("ask creates round 1 waiting", () => {
  const r = must(ask([], "sam", "q?", 5));
  assert.equal(r.n, 1);
  assert.equal(roundStatus(r), "waiting");
});

test("ask refused while a round is open (waiting or guessing)", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.deepEqual(ask([r1], "sam", "q2", 6), { ok: false, error: "open_round" });
  const r1g = must(answer(r1, true, "a", "b", lo));
  assert.equal(roundStatus(r1g), "guessing");
  assert.deepEqual(ask([r1g], "sam", "q2", 6), { ok: false, error: "open_round" });
});

test("ask allowed after reveal, n increments", () => {
  const [r] = played();
  const rev = must(guess(r, 0));
  const r2 = must(ask([rev], "sam", "next", 20));
  assert.equal(r2.n, 2);
});

test("ask refused past MAX_ROUNDS", () => {
  const rounds: RoundState[] = [];
  for (let i = 1; i <= MAX_ROUNDS; i++)
    rounds.push({ n: i, asker: "a", question: "q", askedAt: i, humanAnswer: "h", twinAnswer: "t", humanIndex: 0, guess: 1 });
  assert.deepEqual(ask(rounds, "a", "q", 0), { ok: false, error: "too_many_rounds" });
});

test("answer: non-host refused", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.deepEqual(answer(r1, false, "a", "b", lo), { ok: false, error: "not_host" });
});

test("answer: missing round", () => {
  assert.deepEqual(answer(undefined, true, "a", "b", lo), { ok: false, error: "no_round" });
});

test("answer: twice refused, also after reveal", () => {
  const [r] = played();
  assert.deepEqual(answer(r, true, "x", "y", lo), { ok: false, error: "already_answered" });
  const rev = must(guess(r, 1));
  assert.deepEqual(answer(rev, true, "x", "y", lo), { ok: false, error: "already_answered" });
});

test("answer: twin identical to human refused", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.deepEqual(answer(r1, true, "Yes!!", "yes", lo), { ok: false, error: "same_answer" });
  assert.equal(twinAnswerOk("ok cool", "OK, cool."), false);
  assert.equal(twinAnswerOk("ok cool", "ok cool 😅"), true);
  assert.equal(twinAnswerOk("x", "   "), false);
});

test("answer: injected random chooses humanIndex", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.equal(must(answer(r1, true, "a", "b", lo)).humanIndex, 0);
  assert.equal(must(answer(r1, true, "a", "b", hi)).humanIndex, 1);
  assert.equal(pickHumanIndex(() => 0.5), 1);
});

test("answer: the human slot never repeats three times running", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.equal(must(answer(r1, true, "a", "b", lo, [0, 0])).humanIndex, 1);
  assert.equal(must(answer(r1, true, "a", "b", hi, [1, 1])).humanIndex, 0);
  assert.equal(must(answer(r1, true, "a", "b", hi, [0, 1])).humanIndex, 1);
});

test("positionDeck: both slots used, no run longer than two, even with a stuck random", () => {
  for (const rnd of [lo, hi, Math.random]) {
    for (let k = 0; k < 50; k++) {
      const d = positionDeck(5, rnd);
      assert.equal(d.length, 5);
      assert.ok(d.includes(0) && d.includes(1));
      for (let i = 2; i < d.length; i++) assert.ok(!(d[i] === d[i - 1] && d[i] === d[i - 2]));
    }
  }
});

test("guess: refused while waiting", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  assert.deepEqual(guess(r1, 0), { ok: false, error: "not_guessing" });
});

test("guess: refused for missing round and bad values", () => {
  const [r] = played();
  assert.deepEqual(guess(undefined, 0), { ok: false, error: "no_round" });
  assert.deepEqual(guess(r, 2), { ok: false, error: "bad_guess" });
  assert.deepEqual(guess(r, "0"), { ok: false, error: "bad_guess" });
});

test("guess: only once", () => {
  const [r] = played();
  const rev = must(guess(r, 1));
  assert.equal(roundStatus(rev), "revealed");
  assert.deepEqual(guess(rev, 0), { ok: false, error: "already_guessed" });
});

test("toPublic hides answers while waiting", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  const half = { ...r1, humanAnswer: "secret" }; // human answered, twin not yet
  const p = toPublic(room, [half]);
  assert.equal(p.rounds[0].status, "waiting");
  assert.equal(p.rounds[0].humanAnswered, true);
  assert.equal(p.rounds[0].twinAnswered, false);
  assert.equal(p.rounds[0].answers, undefined);
  assert.ok(!JSON.stringify(p).includes("secret"));
});

test("toPublic shows shuffled answers while guessing, hides humanIndex", () => {
  const r1 = must(ask([], "sam", "q?", 5));
  const g0 = must(answer(r1, true, "human", "twin", lo));
  const g1 = must(answer(r1, true, "human", "twin", hi));
  const p0 = toPublic(room, [g0]).rounds[0];
  const p1 = toPublic(room, [g1]).rounds[0];
  assert.deepEqual(p0.answers, ["human", "twin"]);
  assert.deepEqual(p1.answers, ["twin", "human"]);
  assert.equal(p0.humanIndex, undefined);
  assert.equal(p0.guess, undefined);
});

test("toPublic reveals after guess; fooled counts wrong guesses", () => {
  const [r] = played(); // humanIndex 0
  const right = must(guess(r, 0));
  const wrong = { ...must(guess(r, 1)), n: 2 };
  const p = toPublic(room, [wrong, right]);
  assert.deepEqual(p.rounds.map((x) => x.n), [1, 2]);
  assert.equal(p.rounds[0].humanIndex, 0);
  assert.equal(p.rounds[0].guess, 0);
  assert.equal(p.fooled, 1);
  assert.equal(fooledCount([r]), 0);
});

test("errorStatus mapping", () => {
  assert.equal(errorStatus("no_round"), 404);
  assert.equal(errorStatus("not_host"), 403);
  assert.equal(errorStatus("open_round"), 409);
});
