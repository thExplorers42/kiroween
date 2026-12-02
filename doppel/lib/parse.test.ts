import { test } from "node:test";
import assert from "node:assert/strict";
import { looksLikeWhatsApp, newId, parseWhatsApp, samplesFromChat, samplesFromPlain } from "./parse.ts";

const IOS = `[12/03/2024, 21:14:05] Group: ‎Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
[12/03/2024, 21:14:05] Sam: are you coming tonight?
[12/03/2024, 21:15:10] Mara: lmaooo maybe
[12/03/2024, 21:15:30] Mara: ‎image omitted
[12/03/2024, 21:16:00] Sam: come on
it'll be fun
[12/03/2024, 21:17:00] Mara: ok fine
see u there <This message was edited>
[13/03/2024, 09:00:00] Sam: ‎This message was deleted
[13/03/2024, 09:01:00] Mara: ‎You deleted this message`;

const ANDROID = `12/03/2024, 21:14 - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.
12/03/2024, 21:14 - Sam: are you coming tonight?
12/03/2024, 21:15 - Mara: lmaooo maybe
12/03/2024, 21:15 - Mara: <Media omitted>
12/03/2024, 21:16 - Sam: Missed voice call
12/03/2024, 21:17 - Mara: ok fine`;

const US_12H = `3/14/24, 9:14 PM - Sam: hey
3/14/24, 9:15 PM - Mara: heyyy
3/14/24, 12:05 AM - Mara: late one`;

test("parses iOS export with multi-line and system lines", () => {
  const chat = parseWhatsApp(IOS);
  assert.deepEqual(chat.senders, [
    { name: "Mara", count: 2 },
    { name: "Sam", count: 2 },
  ]);
  assert.deepEqual(
    chat.messages.map((m) => [m.sender, m.text]),
    [
      ["Sam", "are you coming tonight?"],
      ["Mara", "lmaooo maybe"],
      ["Sam", "come on\nit'll be fun"],
      ["Mara", "ok fine\nsee u there"],
    ],
  );
  assert.equal(chat.messages[0].at, new Date(2024, 2, 12, 21, 14, 5).getTime());
});

test("parses Android export", () => {
  const chat = parseWhatsApp(ANDROID);
  assert.equal(chat.senders[0].name, "Mara");
  assert.equal(chat.senders[0].count, 2);
  assert.deepEqual(
    chat.messages.map((m) => m.text),
    ["are you coming tonight?", "lmaooo maybe", "ok fine"],
  );
  assert.equal(chat.messages[2].at, new Date(2024, 2, 12, 21, 17).getTime());
});

test("parses 12h times, month-first dates, dotted dates", () => {
  const chat = parseWhatsApp(US_12H);
  assert.equal(chat.messages.length, 3);
  assert.equal(chat.messages[1].at, new Date(2024, 2, 14, 21, 15).getTime());
  assert.equal(chat.messages[2].at, new Date(2024, 2, 14, 0, 5).getTime());
  const dotted = parseWhatsApp("12.03.24, 21:14 - A: hi\n12.03.24, 21:15 - B: yo");
  assert.equal(dotted.messages.length, 2);
  assert.equal(dotted.messages[0].at, new Date(2024, 2, 12, 21, 14).getTime());
});

test("looksLikeWhatsApp", () => {
  assert.ok(looksLikeWhatsApp(IOS));
  assert.ok(looksLikeWhatsApp(ANDROID));
  assert.ok(!looksLikeWhatsApp("just some text\nanother line\nand more"));
});

test("samplesFromChat keeps my messages with context and stable ids", () => {
  const chat = parseWhatsApp(IOS);
  const s = samplesFromChat(chat, "Mara");
  assert.equal(s.length, 2);
  assert.equal(s[0].text, "lmaooo maybe");
  assert.equal(s[0].context, "are you coming tonight?");
  assert.equal(s[1].context, "come on\nit'll be fun");
  assert.equal(s[0].source, "whatsapp");
  assert.deepEqual(
    samplesFromChat(chat, "Mara").map((x) => x.id),
    s.map((x) => x.id),
  );
  assert.notEqual(s[0].id, s[1].id);
});

test("samplesFromPlain: lines vs prose paragraphs, dedupe, cap", () => {
  const raw = `ok wait
lol
ok wait

This is a long paragraph that was written as prose and wrapped over
multiple lines because the editor wrapped it at some arbitrary width
and it should be one sample.

${"x".repeat(1500)}`;
  const s = samplesFromPlain(raw, "paste");
  assert.equal(s[0].text, "ok wait");
  assert.equal(s[1].text, "lol");
  assert.ok(s[2].text.startsWith("This is a long paragraph") && s[2].text.endsWith("one sample."));
  assert.equal(s[3].text.length, 1200);
  assert.equal(s.length, 4);
  assert.ok(s.every((x) => x.source === "paste"));
});

test("newId is short and random", () => {
  const a = newId();
  assert.ok(a.length >= 8 && a.length <= 16);
  assert.notEqual(a, newId());
});
