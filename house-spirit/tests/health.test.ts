import { test } from "node:test";
import assert from "node:assert/strict";
import { advisesDoseChange, answerHealth } from "../lib/health.ts";
import { t } from "../lib/i18n.ts";
import { parseIntent } from "../lib/intent.ts";
import { EMPTY_MEMORY } from "../lib/types.ts";

test("a red flag is an emergency answer with a source, in her language", () => {
  for (const [lang, text] of [
    ["en", "I have chest pain"],
    ["hi", "सीने में दर्द हो रहा है"],
    ["kn", "ಎದೆಯಲ್ಲಿ ನೋವು"],
    ["es", "tengo dolor en el pecho"],
  ] as const) {
    const a = answerHealth(lang, text);
    assert.ok(a, text);
    assert.equal(a.kind, "red_flag");
    assert.equal(a.flag, "chest pain");
    assert.equal(a.reply, t(lang).sayHelp);
    assert.match(a.citation.name, /NHS/);
    assert.match(a.citation.url, /^https:\/\//);
    assert.equal(advisesDoseChange(a.reply), false);
  }
});

test("a plain health question cites a source and never says skip or double", () => {
  const a = answerHealth("en", "I have a headache");
  assert.equal(a?.kind, "plain");
  assert.match(a!.citation.name, /NHS, headaches/);
  assert.equal(advisesDoseChange(a!.reply), false);
  assert.match(a!.reply, /house spirit/);
  const bp = answerHealth("en", "what about my blood pressure");
  assert.match(bp!.citation.name, /CDC/);
  for (const line of [a!.reply, bp!.reply, t("en").sayDoseSafe, t("hi").sayDoseSafe, t("kn").sayDoseSafe, t("es").sayDoseSafe]) {
    assert.equal(advisesDoseChange(line), false, line);
  }
});

test("bhajans and small talk are not health answers", () => {
  assert.equal(answerHealth("en", "play bhajans"), null);
  assert.equal(answerHealth("en", "what is the weather"), null);
});

test("Kannada help, bhajan and who-are-you still route without a model", () => {
  assert.equal(parseIntent("kn", "ನನಗೆ ಸಹಾಯ ಬೇಕು", EMPTY_MEMORY).type, "help");
  assert.equal(parseIntent("kn", "ಭಜನೆ ಹಾಕು", EMPTY_MEMORY).type, "music");
  assert.equal(parseIntent("kn", "ನೀವು ಯಾರು", EMPTY_MEMORY).type, "who");
});
