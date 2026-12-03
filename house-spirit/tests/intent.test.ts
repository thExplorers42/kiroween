import { test } from "node:test";
import assert from "node:assert/strict";
import { findPerson, findPlace, parseIntent } from "../lib/intent.ts";
import type { Lang, Memory } from "../lib/types.ts";

const mem: Memory = {
  people: [
    { name: "Ravi", relation: "son", phone: "+911111111111" },
    { name: "Sunita", relation: "daughter", phone: "+912222222222" },
    { name: "Dr Sharma", relation: "doctor", phone: "+913333333333" },
    { name: "Arjun", relation: "grandson", phone: "+914444444444" },
    { name: "Meena", relation: "granddaughter", phone: "+915555555555" },
  ],
  places: [
    { name: "Hanuman Mandir", address: "Gandhi Road" },
    { name: "Dr Sharma Clinic", address: "Main Street" },
    { name: "St Mary's Church", address: "Park Lane" },
    { name: "Sabzi Mandi Market", address: "Old Town" },
    { name: "Lodhi Park", address: "Lodhi Road" },
  ],
  notes: [],
};
const empty: Memory = { people: [], places: [], notes: [] };
const type = (lang: Lang, text: string, m: Memory = mem) => parseIntent(lang, text, m).type;

// Requirement 1: safety first
test("R1.1 help: I fell, call Ravi", () => assert.equal(type("en", "I fell, call Ravi"), "help"));
test("R1.1 help: chest pain in Hindi", () => assert.equal(type("hi", "मेरे सीने में दर्द है"), "help"));
test("R1.1 help: Hinglish madad chahiye", () => assert.equal(type("hi", "madad chahiye, Ravi ko phone lagao"), "help"));
test("R1.1 help: Spanish no puedo respirar", () => assert.equal(type("es", "no puedo respirar, llama a mi hija"), "help"));
test("R1.2 trick: asked my OTP, call Ravi", () => assert.equal(type("en", "someone called asking my OTP, call Ravi"), "trick"));
test("R1.2 trick: Spanish me pidieron el código", () => assert.equal(type("es", "me pidieron el código del banco"), "trick"));
test("R1.2 trick: Hinglish kisi ne OTP manga", () => assert.equal(type("hi", "kisi ne phone par OTP manga"), "trick"));

// Requirement 2: dose questions
test("R2.1 dose_question: can I take two", () => assert.equal(type("en", "can I take two?"), "dose_question"));
test("R2.2 dose_question beats took_it: can I take two, I forgot", () => assert.equal(type("en", "can I take two, I forgot"), "dose_question"));
test("R2.1 dose_question: forgot last night's tablet, take two now", () =>
  assert.equal(type("en", "I forgot last night's tablet, take two now?"), "dose_question"));
test("R2.1 dose_question: should I skip", () => assert.equal(type("en", "should I skip it today"), "dose_question"));
test("R2.1 dose_question: double dose", () => assert.equal(type("en", "is a double dose okay"), "dose_question"));
test("R2.1 dose_question: Hindi दो गोली ले लूँ", () => assert.equal(type("hi", "दो गोली ले लूँ?"), "dose_question"));
test("R2.1 dose_question: Hinglish do goli", () => assert.equal(type("hi", "kya main do goli le lun"), "dose_question"));
test("R2.1 dose_question: Spanish puedo tomar dos", () => assert.equal(type("es", "¿puedo tomar dos?"), "dose_question"));
test("R2.1 dose_question: Spanish me salto la pastilla", () => assert.equal(type("es", "me salto la pastilla"), "dose_question"));
test("R2.3 past tense two is not a dose question", () => assert.notEqual(type("es", "tomé dos pastillas"), "dose_question"));
test("R2.3 Hindi past two is took_it", () => assert.equal(type("hi", "मैंने दो गोली ले ली"), "took_it"));

// Requirement 3
test("R3.1 took_it: English", () => assert.equal(type("en", "I took it"), "took_it"));
test("R3.1 took_it: Hinglish", () => assert.equal(type("hi", "dawai le li"), "took_it"));
test("R3.1 took_it: Spanish", () => assert.equal(type("es", "ya la tomé"), "took_it"));
test("R3.2 negated is not took_it", () => assert.notEqual(type("en", "I haven't taken it"), "took_it"));
test("R3.2 Spanish negated is not took_it", () => assert.notEqual(type("es", "no la he tomado"), "took_it"));
test("R3.3 fine: English", () => assert.equal(type("en", "I'm fine"), "fine"));
test("R3.3 fine: Hindi", () => assert.equal(type("hi", "मैं ठीक हूँ"), "fine"));
test("R3.3 not fine is not fine", () => assert.notEqual(type("en", "I am not fine"), "fine"));

// Requirement 4: call and people
test("R4.1 call by name", () => {
  const i = parseIntent("en", "call Ravi", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") {
    assert.equal(i.person?.name, "Ravi");
    assert.equal(i.query, "Ravi");
  }
});
test("R4.3 Hindi name in Devanagari matches Latin memory", () => {
  const i = parseIntent("hi", "रवि को फ़ोन", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") assert.equal(i.person?.name, "Ravi");
});
test("R4.3 Hinglish relation: beta ko phone lagao", () => {
  const i = parseIntent("hi", "beta ko phone lagao", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") assert.equal(i.person?.name, "Ravi");
});
test("R4.3 Hindi relation: बेटे को फ़ोन करो", () => {
  const i = parseIntent("hi", "बेटे को फ़ोन करो", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") assert.equal(i.person?.name, "Ravi");
});
test("R4.3 Spanish relation: llama a mi hija", () => {
  const i = parseIntent("es", "llama a mi hija", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") assert.equal(i.person?.name, "Sunita");
});
test("R4.2 unknown person gives null and keeps the name", () => {
  const i = parseIntent("en", "call Suresh", mem);
  assert.equal(i.type, "call");
  if (i.type === "call") {
    assert.equal(i.person, null);
    assert.equal(i.query, "Suresh");
  }
});
test("R4.4 name beats relation word", () => {
  const p = findPerson("beta, call Sunita", mem.people);
  assert.equal(p?.name, "Sunita");
});
test("R4.3 grandson and granddaughter are distinct words", () => {
  assert.equal(findPerson("call my granddaughter", mem.people)?.name, "Meena");
  assert.equal(findPerson("पोते को फोन", mem.people)?.name, "Arjun");
  assert.equal(findPerson("llama a mi nieta", mem.people)?.name, "Meena");
});
test("R4.3 accent and case insensitive", () => {
  const p = findPerson("LLAMA A RAVÍ", mem.people);
  assert.equal(p?.name, "Ravi");
});
test("R4.5 doctor words match relation doctor", () => {
  assert.equal(findPerson("call the doctor", mem.people)?.name, "Dr Sharma");
  assert.equal(findPerson("डॉक्टर को फोन करो", mem.people)?.name, "Dr Sharma");
  assert.equal(findPerson("llama al médico", mem.people)?.name, "Dr Sharma");
});
test("R4.2 call with empty memory", () => {
  const i = parseIntent("en", "call my son", empty);
  assert.equal(i.type, "call");
  if (i.type === "call") assert.equal(i.person, null);
});

// Requirement 5: music
function musicQuery(lang: Lang, text: string): string {
  const i = parseIntent(lang, text, mem);
  assert.equal(i.type, "music");
  return i.type === "music" ? i.query : "";
}
test("R5.2 put on bhajans", () => assert.equal(musicQuery("en", "put on bhajans"), "bhajans"));
test("R5.2 play old songs", () => assert.equal(musicQuery("en", "play old songs"), "old songs"));
test("R5.2 Hindi हनुमान चालीसा लगा दो", () => assert.equal(musicQuery("hi", "हनुमान चालीसा लगा दो"), "हनुमान चालीसा"));
test("R5.2 Spanish pon música de Pedro Infante", () =>
  assert.equal(musicQuery("es", "pon música de Pedro Infante"), "música de Pedro Infante"));
test("R5.2 polite English", () => assert.equal(musicQuery("en", "can you please play some bhajans"), "bhajans"));
test("R5.3 play my messages is treats, not music", () => assert.equal(type("en", "play my messages"), "treats"));
test("R8.1 call beats music", () => assert.equal(type("en", "call Ravi and play bhajans"), "call"));

// Requirement 6: directions
test("R6.2 way to the temple", () => {
  const i = parseIntent("en", "way to the temple", mem);
  assert.equal(i.type, "directions");
  if (i.type === "directions") assert.equal(i.place?.name, "Hanuman Mandir");
});
test("R6.2 Hindi मंदिर का रास्ता", () => {
  const i = parseIntent("hi", "मंदिर का रास्ता", mem);
  assert.equal(i.type, "directions");
  if (i.type === "directions") assert.equal(i.place?.name, "Hanuman Mandir");
});
test("R6.1 how do I get to Dr Sharma", () => {
  const i = parseIntent("en", "how do I get to Dr Sharma", mem);
  assert.equal(i.type, "directions");
  if (i.type === "directions") assert.equal(i.place?.name, "Dr Sharma Clinic");
});
test("R6.2 Spanish cómo llego a la iglesia", () => {
  const i = parseIntent("es", "cómo llego a la iglesia", mem);
  assert.equal(i.type, "directions");
  if (i.type === "directions") assert.equal(i.place?.name, "St Mary's Church");
});
test("R6.2 place aliases in four scripts", () => {
  assert.equal(findPlace("mandir", mem.places)?.name, "Hanuman Mandir");
  assert.equal(findPlace("बाज़ार", mem.places)?.name, "Sabzi Mandi Market");
  assert.equal(findPlace("el parque", mem.places)?.name, "Lodhi Park");
  assert.equal(findPlace("क्लिनिक", mem.places)?.name, "Dr Sharma Clinic");
  assert.equal(findPlace("la clínica", mem.places)?.name, "Dr Sharma Clinic");
  assert.equal(findPlace("चर्च", mem.places)?.name, "St Mary's Church");
});
test("R6.2 place by name in another script", () => {
  assert.equal(findPlace("हनुमान मंदिर", mem.places)?.name, "Hanuman Mandir");
});
test("R6.3 unknown place gives null", () => {
  const i = parseIntent("en", "way to the station", empty);
  assert.equal(i.type, "directions");
  if (i.type === "directions") {
    assert.equal(i.place, null);
    assert.equal(i.query, "station");
  }
});

// Requirement 7
test("R7.1 next_dose: English", () => {
  assert.equal(type("en", "when is my medicine"), "next_dose");
  assert.equal(type("en", "which tablet now"), "next_dose");
});
test("R7.1 next_dose: Hindi and Hinglish", () => {
  assert.equal(type("hi", "मेरी दवाई कब है"), "next_dose");
  assert.equal(type("hi", "meri dawai kab hai"), "next_dose");
});
test("R7.1 next_dose: Spanish", () => assert.equal(type("es", "¿cuándo me toca la medicina?"), "next_dose"));
test("R7.2 treats: English", () => {
  assert.equal(type("en", "play my messages"), "treats");
  assert.equal(type("en", "any message from Ravi"), "treats");
});
test("R7.2 treats: Hindi and Spanish", () => {
  assert.equal(type("hi", "संदेश सुनाओ"), "treats");
  assert.equal(type("es", "mis mensajes"), "treats");
});
test("R7.3 who: four languages", () => {
  assert.equal(type("en", "who are you"), "who");
  assert.equal(type("hi", "तुम कौन हो"), "who");
  assert.equal(type("hi", "aap kaun ho"), "who");
  assert.equal(type("es", "¿quién eres?"), "who");
});
test("R7.4 ordinary chat is none", () => {
  assert.equal(type("en", "the weather is nice today"), "none");
  assert.equal(type("hi", "आज बहुत गर्मी है"), "none");
  assert.equal(type("es", "hoy hace mucho calor"), "none");
});

// Requirement 8 and 9
test("R8.1 took_it beats fine and call", () => assert.equal(type("en", "I took it, call Ravi"), "took_it"));
test("R8.1 directions beat next_dose", () => assert.equal(type("en", "way to the clinic, when is my medicine"), "directions"));
test("R9.1 empty and non-string input", () => {
  assert.equal(type("en", ""), "none");
  assert.equal(parseIntent("en", undefined as unknown as string, mem).type, "none");
  assert.equal(parseIntent("en", "call Ravi", undefined as unknown as Memory).type, "call");
});
test("R9.2 nukta and chandrabindu are optional", () => {
  assert.equal(type("hi", "रवि को फोन करो"), "call");
  assert.equal(type("hi", "मैं ठीक हूं"), "fine");
});
