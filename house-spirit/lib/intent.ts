/**
 * What she wants, from her words. Pure: no I/O, no clock, no network, no logging.
 * Runs before any model. Rules are written down in .kiro/specs/spirit-intents/.
 * Priority: help > trick > dose_question > took_it > fine > call > music > directions > next_dose > treats > who > none.
 */
import { checkMessage } from "./guard.ts";
import { saysFine, saysHelp, saysTookIt } from "./i18n.ts";
import type { Lang, Memory, Person, Place } from "./types.ts";

export type Intent =
  | { type: "help" }
  | { type: "trick" }
  | { type: "dose_question" }
  | { type: "took_it" }
  | { type: "fine" }
  | { type: "call"; person: Person | null; query: string }
  | { type: "music"; query: string }
  | { type: "directions"; place: Place | null; query: string }
  | { type: "next_dose" }
  | { type: "treats" }
  | { type: "who" }
  | { type: "none" };

const MAX_LEN = 2000;

/* ---------- normalising ---------- */

/** Lowercase, drop Latin accents, drop the Devanagari nukta, chandrabindu to anusvara. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u093c\u200c\u200d]/g, "")
    .replace(/\u0901/g, "\u0902")
    .normalize("NFC");
}

/** Normal form for pattern matching: punctuation becomes spaces. */
function clean(s: string): string {
  return norm(s)
    .replace(/[^\p{L}\p{M}\p{N}'\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(s: string): string[] {
  return s
    .split(/[\s,;:!?¿¡"()।]+/u)
    .map((t) => t.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter(Boolean);
}

/* ---------- Devanagari to Latin, for names ---------- */

const CONS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh",
  ष: "sh", स: "s", ह: "h",
};
const VOWEL: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ii", उ: "u", ऊ: "uu", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o",
};
const MATRA: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o",
};

function transliterate(word: string): string {
  let out = "";
  let pending = false;
  for (const ch of word) {
    if (CONS[ch]) {
      if (pending) out += "a";
      out += CONS[ch];
      pending = true;
    } else if (MATRA[ch]) {
      pending = false;
      out += MATRA[ch];
    } else if (ch === "\u094d") {
      pending = false;
    } else {
      if (pending) out += "a";
      pending = false;
      if (VOWEL[ch]) out += VOWEL[ch];
      else if (ch === "\u0902") out += "n";
      else if (ch === "\u0903") out += "h";
      else out += ch;
    }
  }
  return out;
}

/** Phonetic key shared by Latin and Devanagari spellings of the same name. */
function key(word: string): string {
  const w = transliterate(norm(word))
    .replace(/[^a-z]/g, "")
    .replace(/aa/g, "a")
    .replace(/ii|ee/g, "i")
    .replace(/uu|oo/g, "u")
    .replace(/(?<=[bcdfgjklmnpqrstvwxyz])h/g, "")
    .replace(/w/g, "v")
    .replace(/[fz]/g, (c) => (c === "f" ? "p" : "j"))
    .replace(/(.)\1+/g, "$1");
  return w;
}

/* ---------- people ---------- */

type Rel = "son" | "daughter" | "grandson" | "granddaughter" | "niece" | "nephew" | "friend" | "doctor" | "brother" | "sister";

const REL_WORDS: Record<Rel, string[]> = {
  son: ["son", "beta", "बेटा", "बेटे", "hijo", "mijo"],
  daughter: ["daughter", "beti", "बेटी", "hija", "mija"],
  grandson: ["grandson", "pota", "पोता", "पोते", "nieto"],
  granddaughter: ["granddaughter", "poti", "पोती", "nieta"],
  niece: ["niece", "sobrina", "भतीजी"],
  nephew: ["nephew", "sobrino", "भतीजा"],
  friend: ["friend", "dost", "दोस्त", "amigo", "amiga", "सहेली", "saheli"],
  doctor: ["doctor", "dr", "डॉक्टर", "डाक्टर", "डॉक्टरसाहब", "doktor", "medico", "medica"],
  brother: ["brother", "bhai", "भाई", "hermano"],
  sister: ["sister", "behen", "bahan", "बहन", "hermana"],
};
const REL_OF = new Map<string, Rel>();
for (const [rel, words] of Object.entries(REL_WORDS) as [Rel, string[]][]) for (const w of words) REL_OF.set(norm(w), rel);

const TITLES = new Set(["dr", "mr", "mrs", "ms", "shri", "shree", "smt", "ji", "sr", "sra", "don", "dona", "de", "la", "el", "mi", "my", "to", "the", "a"]);

function relClass(s: string): Rel | null {
  const n = clean(s);
  const whole = REL_OF.get(n);
  if (whole) return whole;
  for (const t of n.split(" ")) {
    const r = REL_OF.get(t);
    if (r) return r;
  }
  return null;
}

function nameScore(text: string[], name: string): number {
  const plain = new Set(text.map(norm));
  const keys = new Set(text.map(key));
  let score = 0;
  for (const raw of tokens(name)) {
    const n = norm(raw);
    if (TITLES.has(n) || REL_OF.has(n)) continue;
    const k = key(raw);
    if ((n.length >= 2 && plain.has(n)) || (k.length >= 3 && keys.has(k))) score++;
  }
  return score;
}

/** Match a person by name (any script, any case or accent), else by relation word. */
export function findPerson(text: string, people: Person[]): Person | null {
  if (typeof text !== "string" || !Array.isArray(people) || people.length === 0) return null;
  const toks = tokens(text.slice(0, MAX_LEN));
  let best: Person | null = null;
  let bestScore = 0;
  for (const p of people) {
    if (!p || typeof p.name !== "string") continue;
    const s = nameScore(toks, p.name);
    if (s > bestScore) {
      best = p;
      bestScore = s;
    }
  }
  if (best) return best;
  for (const t of toks) {
    const r = REL_OF.get(norm(t));
    if (!r) continue;
    const hit = people.find((p) => p && typeof p.relation === "string" && relClass(p.relation) === r);
    if (hit) return hit;
  }
  return null;
}

/* ---------- places ---------- */

const PLACE_CLASSES: Record<string, RegExp> = {
  temple: /\b(?:temple|mandir|templo)\b|मंदिर/,
  church: /\b(?:church|iglesia|parroquia|capilla|chapel)\b|चर्च/,
  doctor: /\b(?:doctor|dr|clinic|clinica|medico|hospital|dispensary)\b|क्लिनिक|डॉक्टर|डाक्टर|अस्पताल/,
  market: /\b(?:market|bazaar|bazar|mercado|supermercado|mandi)\b|बाजार|मार्केट|मंडी/,
  park: /\b(?:park|parque|garden)\b|पार्क|बगीचा/,
};
const GENERIC_PLACE = new Set([
  "temple", "mandir", "templo", "church", "iglesia", "clinic", "clinica", "hospital", "market", "mercado", "bazaar", "park", "parque",
  "garden", "the", "of", "de", "la", "el", "del", "dr", "doctor", "saint", "st", "shri", "my", "to", "a",
]);

/** Match a place by name, else by alias class (temple, church, doctor, market, park). */
export function findPlace(text: string, places: Place[]): Place | null {
  if (typeof text !== "string" || !Array.isArray(places) || places.length === 0) return null;
  const cut = text.slice(0, MAX_LEN);
  const toks = tokens(cut);
  const plain = new Set(toks.map(norm));
  const keys = new Set(toks.map(key));
  let best: Place | null = null;
  let bestScore = 0;
  for (const p of places) {
    if (!p || typeof p.name !== "string") continue;
    let s = 0;
    for (const raw of tokens(p.name)) {
      const n = norm(raw);
      if (GENERIC_PLACE.has(n)) continue;
      const k = key(raw);
      if ((n.length >= 2 && plain.has(n)) || (k.length >= 3 && keys.has(k))) s++;
    }
    if (s > bestScore) {
      best = p;
      bestScore = s;
    }
  }
  if (best) return best;
  const c = clean(cut);
  for (const re of Object.values(PLACE_CLASSES)) {
    if (!re.test(c)) continue;
    const hit = places.find((p) => p && typeof p.name === "string" && re.test(clean(p.name)));
    if (hit) return hit;
  }
  return null;
}

/* ---------- intent patterns, written against clean() ---------- */

const PAST_TOOK = /ले\s*ली(?![\p{L}\p{M}])|ले\s*लिया|खा\s*ली(?![\p{L}\p{M}])|खा\s*लिया|\ble li\b|\ble liya\b|\bkha li\b|\bkha liya\b|\btome\b/u;

const DOSE_Q: RegExp[] = [
  // English
  /\b(?:take|taking|have|having|eat|swallow)\s+(?:it\s+)?(?:two|2|twice|double|extra|another|more|both|them\s+all)\b/,
  /\bdouble(?:\s+(?:up|the\s+dose|dose))?\b|\btwice\s+the\b|\bextra\s+(?:dose|tablet|pill|medicine)\b|\btake\s+(?:an\s+)?extra\b/,
  /\bskip(?:ping|ped)?\b|\bstop\s+(?:taking|my\s+(?:medicine|tablets?|pills?))\b|\bchange\s+(?:the\s+|my\s+)?dose\b|\bmiss\s+(?:a|the|my|this)\s+(?:dose|tablet|pill)\b/,
  // Hinglish
  /\bdo\s+(?:goli|golia|goliyan|tablet|dawa|dawai|dawaai|khurak)\b|\bdono\s+(?:goli|golia|goliyan)\b|\bdugn[ai]\b|\bdugun[ai]\b|\bduguni\b|\bchhod\s*(?:du|dun|doon|don)\b|\b(?:goli|dawa|dawai|dawaai|tablet)\s+(?:chhod|skip|band)\b|\bzyada\s+(?:goli|dawa|dawai)\b/,
  // Hindi
  /दो\s*(?:गोली|गोलिय|टैबलेट|खुराक|दवा)|दोगुन|दुगन|डबल|छोड़?\s*दू|(?:गोली|दवा|दवाई|खुराक)\s*छोड|ज्यादा\s*(?:गोली|दवा)|ज़्यादा\s*(?:गोली|दवा)|एक\s*साथ\s*दो/,
  // Spanish
  /\b(?:puedo|debo|deberia|tomar|tomarme|tomarlas|tomarla)\b.{0,15}\b(?:dos|doble|2|otra|de\s+mas)\b|\bdoble\b|\bdosis\s+(?:doble|extra)\b|\bme\s+salto\b|\bsaltarme\b|\bsaltar(?:me)?\s+(?:la|una|mi|el)\b|\bdejar\s+de\s+tomar\b|\bdejo\s+de\s+tomar\b/,
];
// Number words that only count as a question when she has not already taken the dose.
const PAST_SENSITIVE = new Set([4, 3]);

function isDoseQuestion(c: string): boolean {
  return DOSE_Q.some((re, i) => re.test(c) && !(PAST_SENSITIVE.has(i) && PAST_TOOK.test(c)));
}

const TREATS_WORD = /\b(?:messages?|messege|treats?|voice\s*notes?|notes?|mensajes?|recados?|sandesh|sandesha|message)\b|संदेश|सन्देश|मैसेज|मेसेज/;
const TREATS: RegExp[] = [
  /\b(?:play|hear|listen|read|check|open|any|new|my|show|got|have\s+i)\b.{0,20}\b(?:messages?|treats?|notes?|voice\s*notes?)\b/,
  /\b(?:messages?|notes?)\s+from\b/,
  /(?:संदेश|सन्देश|मैसेज|मेसेज).{0,20}(?:सुना|पढ़|पढ|आया|आए|दिखा|कोई)|(?:कोई|मेरे|मेरा|मेरी|नया).{0,12}(?:संदेश|सन्देश|मैसेज|मेसेज)/,
  /\b(?:sandesh|message|messege)\b.{0,20}\b(?:suna|sunao|padh|padho|aaya|aya|dikha|dikhao)\b|\b(?:koi|mere|mera|meri|naya)\b.{0,12}\b(?:sandesh|message|messege)\b/,
  /\b(?:mis|mi|algun|algunos|hay|nuevo|nuevos|reproduce|escuchar|leer|lee|pon|ver)\b.{0,15}\b(?:mensajes?|recados?)\b|\bmensajes?\s+de\b|^mensajes$/,
];

const CALL: RegExp[] = [
  /\bcall\b(?<!\ba\s+call)(?<!\bmissed\s+call)|\bphone\s+(?!is\b|number\b|battery\b|screen\b)\w|\b(?:dial|ring\s+up)\b|\b(?:speak|talk)\s+(?:to|with)\b|\bget\s+me\b.{0,20}\bon\s+the\s+phone\b/,
  /(?:फोन|कॉल|काल)\s*(?:कर|लगा|मिला|कीजिए)|(?:को)\s*(?:फोन|कॉल|काल)(?![\p{L}\p{M}])|बात\s*(?:कर|करा)|बुला/u,
  /\b(?:phone|fon|call)\s*(?:kar|laga|mila|karo|lagao|milao|kijiye|karna)|\b(?:ko|se)\s+(?:phone|fon|call)\b|\bbaat\s*(?:kar|karao|karni|karna)|\bbula/,
  /\bllam(?:a|ar|e|ame)\b|\btelefonea|\bmarca\s+a\b|\bhablar\s+con\b|\bcomunicame\b|\bcomuniqueme\b/,
  /ಕರೆ\s*ಮಾಡ|ಫೋನ್\s*ಮಾಡ/,
];

const MUSIC_NOUN = /\b(?:music|song|songs|bhajan|bhajans|bhajana|gaana|gana|gaane|aarti|chalisa|kirtan|radio|musica|cancion|canciones|corrido|corridos|bolero|boleros|mantra|ghazal|ghazals|katha|melodies|tunes?)\b|भजन|गाना|गाने|संगीत|आरती|चालीसा|कीर्तन|मंत्र|गजल|कथा|रेडियो|ಭಜನೆ/;
const MUSIC_STRONG = /\b(?:play|put\s+on|listen\s+to|sing|pon|ponme|poner|ponga|reproduce|reproducir|escuchar)\b/;
const MUSIC_WEAK = /लगा\s*दो|लगाओ|चला\s*दो|चलाओ|सुना\s*दो|सुनाओ|सुनना|सुनाइए|\b(?:laga\s*do|lagao|chala\s*do|chalao|sunao|suna\s*do|sunna|sunni|sunana)\b/;

const DIRECTIONS: RegExp[] = [
  /\b(?:way|road|route|directions?)\s+(?:to|for)\b|\bhow\s+(?:do\s+i\s+|can\s+i\s+|to\s+)?(?:get|go|reach)\s+(?:to\s+)?\b|\btake\s+me\s+to\b|\bnavigate\b|\bwhere\s+is\b|\bhow\s+far\b|\bmap\s+to\b/,
  /रास्ता|रस्ता|कैसे\s*(?:जाऊ|जाउ|पहुँच|पहुंच|जाएं|जाएँ)|जाना\s*है|ले\s*चलो|ले\s*जाओ|कहाँ\s*है|कहां\s*है/,
  /\b(?:rasta|raasta|rasta)\b|\bkaise\s+(?:jau|jaun|jaoon|pahunch|pahunchu|jaye|jayen)\b|\bjana\s+hai\b|\bjaana\s+hai\b|\ble\s+chalo\b|\bkahan\s+hai\b/,
  /\bcomo\s+(?:llego|voy|ir|se\s+va|puedo\s+llegar)\b|\bcamino\s+(?:a|al|hacia)\b|\bruta\b|\bdirecciones\b|\bdonde\s+(?:queda|esta|se\s+encuentra)\b|\bllevame\b|\bquiero\s+ir\s+a\b/,
];

const NEXT_DOSE: RegExp[] = [
  /\b(?:when|which|what|next)\b.{0,30}\b(?:medicine|medicines|medication|tablet|tablets|pill|pills|dose)\b|\b(?:medicine|tablet|pill|dose)\s+time\b|^(?:my\s+)?(?:medicines?|tablets?|pills?)$/,
  /(?:दवा|दवाई|गोली|गोलियाँ|गोलियां|खुराक|टैबलेट).{0,20}(?:कब|कौन|कौनसी|अगली|समय|टाइम)|(?:कब|कौन\s*सी|कौनसी|अगली|कौन\s*सा).{0,20}(?:दवा|दवाई|गोली|खुराक|टैबलेट)/,
  /\b(?:dawa|dawai|dawaai|goli|tablet|khurak)\b.{0,20}\b(?:kab|kaun|agli|time|baje)\b|\b(?:kab|kaun\s+si|kaunsi|agli)\b.{0,20}\b(?:dawa|dawai|dawaai|goli|tablet|khurak)\b/,
  /\b(?:cuando|que|cual|proxima|siguiente|a\s+que\s+hora)\b.{0,30}\b(?:medicina|medicinas|pastilla|pastillas|medicamento|dosis|toca)\b|\btoca\b.{0,15}\b(?:medicina|pastilla)\b|\bhora\s+de\s+(?:mi\s+)?(?:medicina|pastilla)s?\b/,
];

const WHO: RegExp[] = [
  /\bwho\s+are\s+you\b|\bwhat\s+are\s+you\b|\bwhat(?:'s|\s+is)\s+your\s+name\b|\bwho\s+is\s+this\b|\bare\s+you\s+(?:a\s+)?(?:person|real|human)\b/,
  /(?:तुम|आप|तू)\s*कौन|(?:तेरा|आपका|तुम्हारा)\s*नाम/,
  /\b(?:tum|aap|tu)\s+kaun\b|\b(?:tera|aapka|tumhara)\s+naam\b/,
  /\bquien\s+(?:eres|es\s+usted|sos)\b|\bcomo\s+te\s+llamas\b|\bcomo\s+se\s+llama\s+usted\b|\bcual\s+es\s+(?:su|tu)\s+nombre\b|\beres\s+una\s+persona\b/,
  /ನೀವು\s*ಯಾರು|ನೀನು\s*ಯಾರು/,
];

const any = (res: RegExp[], c: string) => res.some((r) => r.test(c));

/* ---------- queries ---------- */

const COMMON_STOP = [
  "please", "plz", "can", "could", "you", "would", "will", "i", "me", "my", "mine", "to", "the", "a", "an", "want", "wanna", "like",
  "now", "some", "for", "ok", "okay", "hey", "spirit", "na", "zara", "ek", "mujhe", "mera", "meri", "mere", "ko", "ka", "ki", "ke", "liye",
  "hai", "hain", "ho", "kya", "kripya", "कृपया", "ज़रा", "जरा", "मुझे", "मेरा", "मेरी", "मेरे", "को", "का", "की", "के", "लिए", "ना", "प्लीज", "प्लीज़", "है", "हैं",
  "por", "favor", "quiero", "puedes", "puede", "podria", "podrias", "mi", "mis", "la", "el", "al", "un", "una", "quisiera",
];
const CALL_STOP = new Set([...COMMON_STOP, "call", "calls", "phone", "ring", "dial", "up", "speak", "talk", "with", "get", "on", "the", "fon", "kar", "karo", "kara", "karna", "laga", "lagao", "mila", "milao", "kijiye", "do", "de", "baat", "bula", "bulao", "dijiye", "se", "फोन", "कॉल", "काल", "कर", "करो", "करना", "लगा", "लगाओ", "मिला", "दो", "दे", "बात", "बुला", "से", "कीजिए", "llama", "llamar", "llame", "llamame", "telefonea", "marca", "hablar", "con", "comunicame", "a"].map(norm));
const MUSIC_STOP = new Set([...COMMON_STOP, "play", "put", "on", "listen", "sing", "hear", "pon", "ponme", "poner", "ponga", "reproduce", "reproducir", "escuchar", "laga", "lagao", "chala", "chalao", "sunao", "suna", "sunna", "sunni", "do", "dijiye", "लगा", "लगाओ", "चला", "चलाओ", "दो", "सुना", "सुनाओ", "सुनना", "सुनाइए", "दीजिए", "ज्यादा"].map(norm));
const DIR_STOP = new Set([...COMMON_STOP, "how", "do", "can", "get", "go", "reach", "way", "road", "route", "directions", "direction", "take", "navigate", "where", "is", "far", "map", "rasta", "raasta", "kaise", "jau", "jaun", "pahunch", "jana", "jaana", "le", "chalo", "kahan", "batao", "bataiye", "रास्ता", "रस्ता", "कैसे", "जाऊँ", "जाऊं", "जाउं", "पहुँचू", "जाना", "ले", "चलो", "जाओ", "कहाँ", "कहां", "बताओ", "बताइए", "como", "llego", "voy", "ir", "camino", "ruta", "direcciones", "donde", "queda", "esta", "llevame", "a", "hacia", "se", "va", "puedo", "llegar"].map(norm));

function buildQuery(text: string, stop: Set<string>): string {
  return tokens(text.slice(0, MAX_LEN))
    .filter((t) => !stop.has(norm(t)))
    .join(" ")
    .trim();
}

/* ---------- the parser ---------- */

export function parseIntent(lang: Lang, text: string, memory: Memory): Intent {
  if (typeof text !== "string") return { type: "none" };
  const raw = text.slice(0, MAX_LEN);
  if (!raw.trim()) return { type: "none" };
  const c = clean(raw);
  if (!c) return { type: "none" };

  if (saysHelp(raw)) return { type: "help" };
  if (checkMessage(raw).verdict === "trick") return { type: "trick" };
  if (isDoseQuestion(c)) return { type: "dose_question" };
  if (saysTookIt(lang, raw)) return { type: "took_it" };
  if (saysFine(lang, raw)) return { type: "fine" };

  const people = Array.isArray(memory?.people) ? memory.people : [];
  const places = Array.isArray(memory?.places) ? memory.places : [];

  if (any(CALL, c)) {
    return { type: "call", person: findPerson(raw, people), query: buildQuery(raw, CALL_STOP) };
  }

  const asksTreats = any(TREATS, c);
  if (!(TREATS_WORD.test(c) && asksTreats) && (MUSIC_NOUN.test(c) || MUSIC_STRONG.test(c)) ) {
    return { type: "music", query: buildQuery(raw, MUSIC_STOP) };
  }
  if (!TREATS_WORD.test(c) && MUSIC_WEAK.test(c) && MUSIC_NOUN.test(c)) {
    return { type: "music", query: buildQuery(raw, MUSIC_STOP) };
  }

  if (any(DIRECTIONS, c)) {
    const place = findPlace(raw, places);
    const q = buildQuery(raw, DIR_STOP);
    return { type: "directions", place, query: q || place?.name || "" };
  }
  if (any(NEXT_DOSE, c)) return { type: "next_dose" };
  if (asksTreats) return { type: "treats" };
  if (any(WHO, c)) return { type: "who" };
  return { type: "none" };
}
