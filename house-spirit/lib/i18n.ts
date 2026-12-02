/**
 * Every string the elder sees or hears, in all four languages.
 * The Dict type makes a missing key a type error; the Kiro hook i18n-parity checks it too.
 * Spoken lines are short: one idea per sentence, no jargon, the person's name early.
 */
import type { Lang, Relation } from "./types";

type T1 = (a: string) => string;
type T2 = (a: string, b: string) => string;

export interface Dict {
  wakeTitle: string;
  wakeHint: string;
  talk: string;
  talkHint: string;
  listening: string;
  thinking: string;
  speaking: string;
  tookIt: string;
  tookItHint: string;
  messages: string;
  noMessages: string;
  messagesWaiting: (n: number) => string;
  dueNow: T1;
  nextDose: T2;
  allDone: string;
  noMeds: string;
  tuneHint: string;
  micOff: string;
  listeningRoom: string;
  typeInstead: string;
  send: string;
  typePlaceholder: string;
  stop: string;
  offline: string;
  motionTitle: string;
  motionFull: string;
  motionCalm: string;
  motionOff: string;
  /* spoken */
  greetMorning: T1;
  /** Dose states on the elder's list. */
  slotTaken: string;
  slotDue: string;
  slotMissed: string;
  slotLater: string;
  today: string;
  greetAfternoon: T1;
  greetEvening: T1;
  remind: T2;
  tookAck: T1;
  tookLate: T1;
  nothingDue: T2;
  nothingDueAll: string;
  messageIntro: T2;
  messageIntroNoName: T1;
  messageText: string;
  messagesDone: string;
  couldNotHear: string;
  helpOnTheWay: string;
  /** Big button label while a family knock waits for an answer. */
  iAmFine: string;
  /** Short text under the button: who is knocking. (relation, name) */
  knockHint: T2;
  /** Full spoken line for a knock. (relation, name) */
  knockLine: T2;
  /** Spoken after the elder answers a knock. */
  knockThanks: string;
  fallback: string[];
  /** Spoken relation including the possessive ("Your daughter", "आपकी बेटी"). */
  relation: Record<Relation, string>;
}

const en: Dict = {
  slotTaken: "Taken",
  slotDue: "Take now",
  slotMissed: "Take now",
  slotLater: "Later",
  today: "Today",
  wakeTitle: "Tap to start",
  wakeHint: "The house spirit will say hello.",
  talk: "Talk",
  talkHint: "Press, speak, press again",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  tookIt: "I took it",
  tookItHint: "Press when you have taken it",
  messages: "Messages",
  noMessages: "No new messages",
  messagesWaiting: (n) => (n === 1 ? "1 new message" : `${n} new messages`),
  dueNow: (med) => `Time for ${med}`,
  nextDose: (med, time) => `Next: ${med} at ${time}`,
  allDone: "All medicines taken today",
  noMeds: "No medicines set",
  tuneHint: "Turn the dial to change language",
  micOff: "Microphone is off. The buttons still work.",
  listeningRoom: "Listening for life, not words",
  typeInstead: "Type instead",
  send: "Send",
  typePlaceholder: "Write to the spirit",
  stop: "Stop",
  offline: "No connection. The spirit will keep trying.",
  motionTitle: "Movement",
  motionFull: "Full",
  motionCalm: "Calm",
  motionOff: "Still",
  greetMorning: (n) => `Good morning, ${n}. I am here, by the kettle.`,
  greetAfternoon: (n) => `Good afternoon, ${n}. I am here, keeping watch.`,
  greetEvening: (n) => `Good evening, ${n}. I am here. The house is quiet and safe.`,
  remind: (n, med) => `${n}, it is time for your ${med}. When you have taken it, press the big button or say "I took it".`,
  tookAck: (med) => `Thank you. I have marked ${med} as taken. I will tell the family.`,
  tookLate: (med) => `Better late than never. ${med} is marked as taken.`,
  nothingDue: (med, time) => `Nothing is due right now. Your next one is ${med} at ${time}.`,
  nothingDueAll: "Nothing is due right now. You have taken everything for today.",
  messageIntro: (rel, name) => `${rel} ${name} left you a message.`,
  messageIntroNoName: (rel) => `${rel} left you a message.`,
  messageText: "They wrote:",
  messagesDone: "That was the last message.",
  couldNotHear: "I could not hear that. Please press Talk and try again.",
  helpOnTheWay: "I am telling your family right now. If you are hurt, call emergency services.",
  iAmFine: "I am fine",
  knockHint: (r, n) => `${r} ${n} is knocking`,
  knockLine: (r, n) => `${r} ${n} is knocking. Are you alright? Press the big button if you are fine.`,
  knockThanks: "Thank you. I will tell the family.",
  fallback: [
    "I am listening. Tell me more, if you like.",
    "That is good to hear. The kettle and I agree.",
    "I am here all day. I only ask for a saucer of cream.",
    "Your family thinks of you often. They left the light on for you.",
  ],
  relation: {
    daughter: "Your daughter",
    son: "Your son",
    granddaughter: "Your granddaughter",
    grandson: "Your grandson",
    niece: "Your niece",
    nephew: "Your nephew",
    friend: "Your friend",
    family: "Your family",
  },
};

const hi: Dict = {
  slotTaken: "ले ली",
  slotDue: "अभी लीजिए",
  slotMissed: "अभी लीजिए",
  slotLater: "बाद में",
  today: "आज",
  wakeTitle: "शुरू करने के लिए दबाइए",
  wakeHint: "घर की आत्मा नमस्ते कहेगी।",
  talk: "बोलिए",
  talkHint: "दबाइए, बोलिए, फिर दबाइए",
  listening: "सुन रहा हूँ…",
  thinking: "सोच रहा हूँ…",
  speaking: "बोल रहा हूँ…",
  tookIt: "दवा ले ली",
  tookItHint: "दवा लेने के बाद दबाइए",
  messages: "संदेश",
  noMessages: "कोई नया संदेश नहीं",
  messagesWaiting: (n) => `${n} नया संदेश`,
  dueNow: (med) => `${med} का समय`,
  nextDose: (med, time) => `अगली दवा: ${med}, ${time} बजे`,
  allDone: "आज की सारी दवाएँ ले ली गईं",
  noMeds: "कोई दवा नहीं जोड़ी गई",
  tuneHint: "भाषा बदलने के लिए डायल घुमाइए",
  micOff: "माइक बंद है। रखवाला कमरे की आवाज़ नहीं सुन सकता।",
  listeningRoom: "आवाज़ की हलचल सुनता है, बातें नहीं",
  typeInstead: "लिखकर बताइए",
  send: "भेजिए",
  typePlaceholder: "रखवाले को लिखिए",
  stop: "रोकिए",
  offline: "इंटरनेट नहीं है। रखवाला कोशिश करता रहेगा।",
  motionTitle: "हलचल",
  motionFull: "पूरी",
  motionCalm: "धीमी",
  motionOff: "बंद",
  greetMorning: (n) => `सुप्रभात, ${n} जी। मैं यहीं हूँ, घर का ध्यान रख रही हूँ।`,
  greetAfternoon: (n) => `नमस्ते, ${n} जी। मैं यहीं हूँ, सब ठीक है।`,
  greetEvening: (n) => `शुभ संध्या, ${n} जी। मैं यहीं हूँ। घर शांत और सुरक्षित है।`,
  remind: (n, med) => `${n} जी, ${med} लेने का समय हो गया है। दवा लेने के बाद बड़ा बटन दबाइए, या कहिए "दवा ले ली"।`,
  tookAck: (med) => `धन्यवाद। ${med} लिख लिया है। परिवार को बता दूँगा।`,
  tookLate: (med) => `देर से ही सही। ${med} लिख लिया है।`,
  nothingDue: (med, time) => `अभी कोई दवा बाकी नहीं है। अगली दवा ${med} है, ${time} बजे।`,
  nothingDueAll: "अभी कोई दवा बाकी नहीं है। आज की सारी दवाएँ हो गईं।",
  messageIntro: (rel, name) => `${rel} ${name} ने आपके लिए संदेश छोड़ा है।`,
  messageIntroNoName: (rel) => `${rel} ने आपके लिए संदेश छोड़ा है।`,
  messageText: "उन्होंने लिखा है:",
  messagesDone: "बस, यही आख़िरी संदेश था।",
  couldNotHear: "मैं ठीक से सुन नहीं पाया। कृपया बोलिए बटन दबाकर फिर से कहिए।",
  helpOnTheWay: "मैं अभी आपके परिवार को बता रहा हूँ। अगर चोट लगी है, तो 112 पर फ़ोन कीजिए।",
  iAmFine: "मैं ठीक हूँ",
  knockHint: (r, n) => `${r} ${n} की दस्तक`,
  knockLine: (r, n) => `${r} ${n} की दस्तक है। आप ठीक हैं ना? ठीक हैं तो बड़ा बटन दबाइए।`,
  knockThanks: "धन्यवाद। मैं घरवालों को बता दूँगा।",
  fallback: [
    "मैं सुन रहा हूँ। और बताइए।",
    "यह सुनकर अच्छा लगा।",
    "मैं दिन भर यहीं हूँ। बस थोड़ा सा गुड़ मिल जाए तो बात बन जाए।",
    "आपका परिवार आपको बहुत याद करता है।",
  ],
  relation: {
    daughter: "आपकी बेटी",
    son: "आपके बेटे",
    granddaughter: "आपकी पोती",
    grandson: "आपके पोते",
    niece: "आपकी भतीजी",
    nephew: "आपके भतीजे",
    friend: "आपके दोस्त",
    family: "आपके परिवार",
  },
};

const es: Dict = {
  slotTaken: "Tomada",
  slotDue: "Tómela ahora",
  slotMissed: "Tómela ahora",
  slotLater: "Más tarde",
  today: "Hoy",
  wakeTitle: "Toque para empezar",
  wakeHint: "El espíritu de la casa le saludará.",
  talk: "Hablar",
  talkHint: "Pulse, hable y pulse otra vez",
  listening: "Escuchando…",
  thinking: "Pensando…",
  speaking: "Hablando…",
  tookIt: "Ya la tomé",
  tookItHint: "Pulse cuando la haya tomado",
  messages: "Mensajes",
  noMessages: "No hay mensajes nuevos",
  messagesWaiting: (n) => (n === 1 ? "1 mensaje nuevo" : `${n} mensajes nuevos`),
  dueNow: (med) => `Hora de ${med}`,
  nextDose: (med, time) => `Siguiente: ${med} a las ${time}`,
  allDone: "Hoy ya tomó todas sus medicinas",
  noMeds: "No hay medicinas",
  tuneHint: "Gire el dial para cambiar de idioma",
  micOff: "El micrófono está apagado. El duende no oye la casa.",
  listeningRoom: "Escucha si hay vida, no las palabras",
  typeInstead: "Escribir",
  send: "Enviar",
  typePlaceholder: "Escriba al duende",
  stop: "Parar",
  offline: "Sin conexión. El duende lo seguirá intentando.",
  motionTitle: "Movimiento",
  motionFull: "Todo",
  motionCalm: "Suave",
  motionOff: "Quieto",
  greetMorning: (n) => `Buenos días, ${n}. Aquí estoy, cuidando la casa.`,
  greetAfternoon: (n) => `Buenas tardes, ${n}. Aquí estoy, vigilando.`,
  greetEvening: (n) => `Buenas noches, ${n}. Aquí estoy. La casa está tranquila.`,
  remind: (n, med) => `${n}, es la hora de su ${med}. Cuando la haya tomado, pulse el botón grande o diga "ya la tomé".`,
  tookAck: (med) => `Gracias. He apuntado ${med}. Se lo diré a la familia.`,
  tookLate: (med) => `Más vale tarde que nunca. He apuntado ${med}.`,
  nothingDue: (med, time) => `Ahora no toca nada. La siguiente es ${med} a las ${time}.`,
  nothingDueAll: "Ahora no toca nada. Hoy ya lo tomó todo.",
  messageIntro: (rel, name) => `${rel} ${name} le ha dejado un mensaje.`,
  messageIntroNoName: (rel) => `${rel} le ha dejado un mensaje.`,
  messageText: "Le escribe:",
  messagesDone: "Ese era el último mensaje.",
  couldNotHear: "No le he oído bien. Pulse Hablar e inténtelo otra vez.",
  helpOnTheWay: "Estoy avisando a su familia ahora mismo. Si está herido, llame al 112.",
  iAmFine: "Estoy bien",
  knockHint: (r, n) => `${r} ${n} llama`,
  knockLine: (r, n) => `${r} ${n} está llamando a la puerta. ¿Está usted bien? Si está bien, pulse el botón grande.`,
  knockThanks: "Gracias. Se lo diré a la familia.",
  fallback: [
    "Le escucho. Cuénteme más, si quiere.",
    "Me alegra oír eso.",
    "Aquí estoy todo el día. Solo pido un dulce de vez en cuando.",
    "Su familia piensa mucho en usted.",
  ],
  relation: {
    daughter: "Su hija",
    son: "Su hijo",
    granddaughter: "Su nieta",
    grandson: "Su nieto",
    niece: "Su sobrina",
    nephew: "Su sobrino",
    friend: "Su amigo",
    family: "Su familia",
  },
};

const pl: Dict = {
  slotTaken: "Wzięte",
  slotDue: "Proszę wziąć teraz",
  slotMissed: "Proszę wziąć teraz",
  slotLater: "Później",
  today: "Dzisiaj",
  wakeTitle: "Proszę dotknąć, aby zacząć",
  wakeHint: "Duch domu się przywita.",
  talk: "Mów",
  talkHint: "Naciśnij, mów, naciśnij znowu",
  listening: "Słucham…",
  thinking: "Myślę…",
  speaking: "Mówię…",
  tookIt: "Wzięte",
  tookItHint: "Proszę nacisnąć po wzięciu leku",
  messages: "Wiadomości",
  noMessages: "Brak nowych wiadomości",
  messagesWaiting: (n) => (n === 1 ? "1 nowa wiadomość" : `Nowe wiadomości: ${n}`),
  dueNow: (med) => `Czas na ${med}`,
  nextDose: (med, time) => `Następny: ${med} o ${time}`,
  allDone: "Wszystkie dzisiejsze leki wzięte",
  noMeds: "Brak leków",
  tuneHint: "Proszę przekręcić pokrętło, aby zmienić język",
  micOff: "Mikrofon wyłączony. Domowik nie słyszy domu.",
  listeningRoom: "Słucha, czy w domu jest życie, nie słów",
  typeInstead: "Napisz",
  send: "Wyślij",
  typePlaceholder: "Napisz do Domowika",
  stop: "Stop",
  offline: "Brak połączenia. Domowik będzie próbował dalej.",
  motionTitle: "Ruch",
  motionFull: "Pełny",
  motionCalm: "Spokojny",
  motionOff: "Bez ruchu",
  greetMorning: (n) => `Dzień dobry, ${n}. Jestem tutaj, przy piecu.`,
  greetAfternoon: (n) => `Dzień dobry, ${n}. Czuwam nad domem.`,
  greetEvening: (n) => `Dobry wieczór, ${n}. Jestem tutaj. W domu cicho i bezpiecznie.`,
  remind: (n, med) => `${n}, czas na lek: ${med}. Po wzięciu proszę nacisnąć duży przycisk albo powiedzieć „wzięte”.`,
  tookAck: (med) => `Dziękuję. Zapisałem: ${med}. Powiem rodzinie.`,
  tookLate: (med) => `Lepiej późno niż wcale. Zapisałem: ${med}.`,
  nothingDue: (med, time) => `Teraz nic nie trzeba brać. Następny lek to ${med} o ${time}.`,
  nothingDueAll: "Teraz nic nie trzeba brać. Wszystkie dzisiejsze leki są wzięte.",
  messageIntro: (rel, name) => `Nowa wiadomość. Od: ${rel}, ${name}.`,
  messageIntroNoName: (rel) => `Nowa wiadomość. Od: ${rel}.`,
  messageText: "Treść wiadomości:",
  messagesDone: "To była ostatnia wiadomość.",
  couldNotHear: "Nie usłyszałem. Proszę nacisnąć Mów i spróbować jeszcze raz.",
  helpOnTheWay: "Właśnie powiadamiam rodzinę. Jeśli coś się stało, proszę dzwonić na 112.",
  iAmFine: "Wszystko w porządku",
  knockHint: (r, n) => `Puka ${r} ${n}`,
  knockLine: (r, n) => `Puka ${r} ${n}. Czy wszystko w porządku? Jeśli tak, proszę nacisnąć duży przycisk.`,
  knockThanks: "Dziękuję. Powiem rodzinie.",
  fallback: [
    "Słucham. Proszę mówić dalej.",
    "Miło to słyszeć.",
    "Jestem tu cały dzień. Wystarczy mi kawałek chleba z solą.",
    "Rodzina często o Państwu myśli.",
  ],
  relation: {
    daughter: "córka",
    son: "syn",
    granddaughter: "wnuczka",
    grandson: "wnuk",
    niece: "bratanica",
    nephew: "bratanek",
    friend: "przyjaciel",
    family: "rodzina",
  },
};

export const DICTS: Record<Lang, Dict> = { en, hi, es, pl };

export function t(lang: Lang): Dict {
  return DICTS[lang] ?? en;
}

/** Keyword match for "I took it" in each language, used offline and as a check on the model. */
const TOOK: Record<Lang, RegExp> = {
  en: /\b(i\s*(have|'ve)?\s*(took|taken|had)|took it|done|finished|swallowed)\b/i,
  hi: /(ले\s*ली|ले\s*लिया|खा\s*ली|खा\s*लिया|ली\s*है|le\s*li|le\s*liya|kha\s*li|kha\s*liya|dawa\s*li)/i,
  es: /(tom[eé]|ya\s*la\s*tom|ya\s*lo\s*tom|me\s*la\s*tom|hecho)/i,
  pl: /(wzi[eę][lł]am|wzi[aą][lł]em|wzi[eę]te|łyknęłam|łyknąłem|po\s*leku)/i,
};

const HELP: RegExp =
  /\b(help|fell|fallen|chest pain|can't breathe|ambulance)\b|मदद|गिर\s*गई|गिर\s*गया|सीने\s*में\s*दर्द|madad|gir\s*gay|ayuda|me\s*ca[ií]|dolor\s*de\s*pecho|ambulancia|pomocy|pomoc|upad[lł]am|upad[lł]em|b[oó]l\s*w\s*klatce|karetk/i;

/*
 * Negation guards. A negation inside the same clause as the "took it" words wins, so "I haven't taken it"
 * never records a dose. Clauses split on punctuation and on "but" words, so a leading yes or no word
 * followed by a positive clause ("no, I took it", "sí, ya la tomé") stays positive.
 * Words are matched as whole tokens (Unicode aware) except the stems marked below.
 */
const TOKEN_START = "(?<![\\p{L}\\p{M}'])";
const TOKEN_END = "(?![\\p{L}\\p{M}])";
const tok = (words: string) => new RegExp(`${TOKEN_START}(?:${words})${TOKEN_END}`, "iu");
const NEGATION: Record<Lang, RegExp> = {
  en: /(?:\bnot\b|n't|\bnever\b|\bforg[oe]t\w*|\bnor\b|\byet\s+to\b|\bno\s+(?:i\s+)?(?:didn't|haven't)\b)/i,
  es: tok("no|nunca|jam[aá]s|ni"),
  hi: tok("नहीं|नही|नहि|न|ना|nahi|nahin|nhi|na"),
  pl: tok("nie|nigdy|jeszcze\\s+nie"),
};
/** Stems that carry a negative meaning without a negation word: forgot, olvidé, भूल, bhool, zapomnia. */
const FORGOT = /(?:olvid[eéó]|se\s+me\s+pas[oó]|भूल|bhool|bhul|zapomnia|zapomn[ie]\w*)/iu;
const CLAUSE_SPLIT = /[,.;:!?।\n]+|\s+(?:but|pero|aunque|ale|lecz|लेकिन|मगर|magar|lekin|par)\s+/iu;

function normalise(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
}

function clauseNegated(lang: Lang, clause: string): boolean {
  const langs: Lang[] = lang === "en" ? ["en"] : [lang, "en"];
  return langs.some((l) => NEGATION[l].test(clause)) || FORGOT.test(clause);
}

/** True when the words contain a negation or a "forgot" in any clause. */
export function hasNegation(lang: Lang, text: string): boolean {
  return normalise(text)
    .split(CLAUSE_SPLIT)
    .some((c) => c && clauseNegated(lang, c));
}

/** True when some clause says "I took it" and that clause holds no negation. */
export function saysTookIt(lang: Lang, text: string): boolean {
  return normalise(text)
    .split(CLAUSE_SPLIT)
    .some((c) => !!c && (TOOK[lang]?.test(c) || TOOK.en.test(c)) && !clauseNegated(lang, c));
}

/*
 * NOTE for native review: the Hindi and Polish knock lines are drafts. Check register and word order.
 * Each language list is matched together with the English list. A negation always wins.
 */
const FINE_EN = /\bi\s*(?:'m|\s+am)\s+(?:fine|ok|okay|alright|all\s+right|good)\b|\ball\s+good\b|\byes\b.*\bfine\b/;
const FINE: Record<Lang, RegExp> = {
  en: FINE_EN,
  hi: /ठीक\s*(?:हूँ|हूं|हैं)|(?:theek|thik)\s*(?:hoon|hun|hu|hain)/,
  es: /estoy\s+bien|todo\s+bien|muy\s+bien|s[ií],?\s*estoy/,
  pl: /wszystko\s+(?:dobrze|w\s+porz[aą]dku)|dobrze\s+si[eę]\s+czuj[eę]|jestem\s+(?:ca[lł]|zdrow)|w\s+porz[aą]dku/,
};
const NOT_FINE: Record<Lang, RegExp> = {
  en: /(?:\bnot|n't|\bnever)\s+(?:\w+\s+){0,2}?(?:fine|ok|okay|alright|all\s+right|good|well)\b/,
  hi: /ठीक\s*(?:नहीं|नही)|(?:नहीं|नही)\s+(?:\S+\s+)?ठीक|(?:theek|thik)\s*nahi|nahi\s+(?:\w+\s+)?(?:theek|thik)/,
  es: /\bno\s+(?:\S+\s+){0,2}?bien|\bmal\b/,
  pl: /\bnie\s+(?:\S+\s+){0,3}?(?:dobrze|porz[aą]dku|zdrow)/,
};

/** True when the elder says they are fine. A negation ("not fine", "no estoy bien") wins. */
export function saysFine(lang: Lang, text: string): boolean {
  const s = text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  const langs: Lang[] = lang === "en" ? ["en"] : [lang, "en"];
  if (langs.some((l) => NOT_FINE[l].test(s))) return false;
  return langs.some((l) => FINE[l].test(s));
}

export function saysHelp(text: string): boolean {
  return HELP.test(text);
}
