/**
 * The trick guard. Pure: text in, verdict out. No I/O, no clock, no network.
 * The rules are written down in .kiro/specs/trick-check/requirements.md (numbers in comments below).
 * The text is never stored or logged by this module.
 */

export type TrickVerdict = "trick" | "careful" | "safe";

export type TrickKind =
  | "asks_code"
  | "bank_kyc"
  | "prize"
  | "family_emergency"
  | "remote_access"
  | "payment"
  | "impersonation"
  | "link"
  | "other";

export type TrickSignal =
  | "asks_code"
  | "contains_code"
  | "urgency"
  | "threat"
  | "money"
  | "link"
  | "prize"
  | "bank"
  | "authority"
  | "new_number"
  | "remote_app"
  | "secrecy"
  | "delivery";

export interface TrickResult {
  verdict: TrickVerdict;
  kind: TrickKind | null;
  signals: TrickSignal[];
}

/** Short plain English for the family dashboard. */
export const TRICK_KIND_LABEL: Record<TrickKind, string> = {
  asks_code: "Asked for her OTP or PIN",
  bank_kyc: "Fake bank or KYC warning",
  prize: "Prize or lottery bait",
  family_emergency: "Fake family emergency",
  remote_access: "Asked her to install a remote-control app",
  payment: "Asked her to pay money",
  impersonation: "Posed as police or a government office",
  link: "Pushy link",
  other: "Something odd",
};

/* ---------- normalising ---------- */

function normalise(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Latin accents
    .replace(/[\u093c\u200c\u200d]/g, "") // Devanagari nukta and joiners
    .replace(/\u0901/g, "\u0902") // chandrabindu to anusvara
    .replace(/[\u0966-\u096f]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/\s+/g, " ")
    .trim();
}

/** Latin alternation with word edges. */
const lat = (src: string): string => `(?<![a-z0-9])(?:${src})(?![a-z0-9])`;
/** Devanagari alternation with a leading edge only (suffixes vary). */
const dev = (src: string): string => `(?<![\\u0900-\\u097f])(?:${src})`;
const either = (l: string, d?: string): RegExp =>
  new RegExp(d ? `${lat(l)}|${dev(d)}` : lat(l));

/* ---------- vocabulary ---------- */

const CODE_L =
  "otps?|cvv|cvc|passwords?|passcode|passwd|mpin|(?:upi|atm|card|bank) ?pin|pin(?! ?(?:code|location|drop|number of))|" +
  "(?<!pin |zip |promo |coupon |area |dress |country |source |postal |discount |qr |bar )codes?|" +
  "codigos?(?! (?:postal|de descuento|de cupon|de barras))|clave|contrasena";
const CODE_D = "ओटीपी|पासवर्ड|(?<!पिन )पिन(?! ?कोड)|सीवीवी|सीवीसी|(?<!पिन )कोड";
const CODE = `(?:${lat(CODE_L)}|${dev(CODE_D)})`;

const VERB_L =
  "share|tell|send|give|forward|read|provide|reply|text|confirm|say|dictate|disclose|reveal|submit|" +
  "bata\\w*|bhej\\w*|bol(?:o|iye|ein|na)|dijiy?e|dijie|de ?do|de dijiye|de dein|dein|dena|den|batao|" +
  "compart\\w*|envi\\w*|mand\\w*|dime|dinos|dame|digas|dicta\\w*|pasa\\w*|facilit\\w*|proporcion\\w*|" +
  "indica\\w*|reenvi\\w*|comunic\\w*|confirma\\w*";
const VERB_D =
  "बता\\S*|भेज\\S*|शेयर\\S*|साझा\\S*|दीजि\\S*|दें|दे ?दो|देना|दो(?![\\u0900-\\u097f])|बोल\\S*|फॉरवर्ड\\S*|सेंड\\S*";
const VERB = `(?:${lat(VERB_L)}|${dev(VERB_D)})`;

const SPOKEN_L =
  "asked|asking|demand\\w*|wants?|wanted|mang\\w*|maang\\w*|puch\\w*|poochh?\\w*|pidi\\w*|pide\\w*|piden|solicit\\w*|exig\\w*|quier\\w*";
const SPOKEN_D = "मांग\\S*|मंग\\S*|पूछ\\S*";
const SPOKEN = `(?:${lat(SPOKEN_L)}|${dev(SPOKEN_D)})`;

const SENT = "[^.!?\\n\\u0964]";
const ASKS_RES = [
  new RegExp(`${VERB}${SENT}{0,40}?${CODE}`),
  new RegExp(`${CODE}${SENT}{0,40}?${VERB}`),
  new RegExp(`${SPOKEN}${SENT}{0,30}?${CODE}`),
  new RegExp(`${CODE}${SENT}{0,30}?${SPOKEN}`),
];

/** Phrases that say "do not share" or "we never ask". Removed before looking for a request. */
const NEGATIONS: RegExp[] = [
  /(?<![a-z0-9])(?:do not|don't|dont|never|must not|should not|shouldn't|not to|cannot|can't)\s+(?:\w+\s+){0,2}?(?:share|tell|give|send|forward|reveal|disclose|provide|read|say)\w*/g,
  /(?<![a-z0-9])(?:share|tell|give|send|forward|reveal|disclose)\w*\s+(?:it |this )?(?:with |to )?(?:no ?one|nobody)/g,
  /(?<![a-z0-9])(?:mat|na|nahi|nahin)\s+(?:share|bata\w*|bhej\w*|de|den\w*|dena|bol\w*)/g,
  /(?<![a-z0-9])(?:share|forward)\s+(?:\w+\s+)?(?:na|nahi|nahin|mat)\s+kar\w*/g,
  /(?<![a-z0-9])(?:nunca|jamas|no)\s+(?:\w+\s+){0,2}?(?:compart\w*|des|digas|reveles|envi\w*|facilit\w*|proporcion\w*|dicte\w*|comuniqu\w*|pid\w*|solicit\w*|exig\w*)/g,
  /(?<![a-z0-9])(?:nahi|nahin)\s+(?:mang\w*|maang\w*|puch\w*)/g,
  /(?<![\u0900-\u097f])(?:मत|न|नहीं)\s*(?:बता|भेज|दे|दी|शेयर|साझा|बोल)\S*/g,
  /(?:शेयर|साझा)\s*(?:न|नहीं|मत)\s*(?:कर\S*)?/g,
  /(?:नहीं|नही)\s*(?:मांग|मंग|पूछ)\S*/g,
];

/** Shared household passwords are not a scam. */
const HOUSEHOLD_SECRET = new RegExp(
  `${lat("wi-?fi|wifi|router|netflix|hotspot|alexa")}\\s+(?:${lat("password|passcode|pin")})|` +
    `(?:${lat("password|passcode|contrasena|clave")})\\s+(?:of |for |del? )?(?:the |el |la )?${lat("wi-?fi|wifi|router|netflix|hotspot")}`,
  "g",
);

const LINK = either(
  "https?:|www\\.|[a-z0-9-]+\\.(?:com|in|co|net|org|xyz|top|info|link|ly|me|app|click|online|site|gov|io|cc|vip)(?:/\\S*)?|links?|click|tap here|haz clic|pincha|enlace|bit\\.ly|tinyurl",
  "लिंक|क्लिक",
);
const URGENCY = either(
  "urgent\\w*|immediately|asap|at once|act now|right away|without delay|before midnight|today only|last chance|final (?:notice|warning|reminder)|" +
    "expires? (?:today|tonight|soon)|within \\d+ ?(?:hours?|hrs?|minutes?|mins?)|in \\d+ ?hours|" +
    "turant|foran|\\d+ ?(?:ghante|ghanta|hours?|minutes?) ?(?:me|mein|ke andar|ke ander)|" +
    "urgente|inmediat\\w*|ahora mismo|ya mismo|de inmediato|cuanto antes|hoy mismo|ultimo aviso|ultima oportunidad|(?:dentro de|en) \\d+ horas",
  "तुरंत|तत्काल|फौरन|\\d+ ?घंटे|अंतिम चेतावनी|आखिरी मौका",
);
const THREAT = either(
  "blocked|suspend\\w*|deactivat\\w*|terminat\\w*|frozen|freeze|seiz\\w*|arrest\\w*|warrant|jail|prison|legal action|lawsuit|prosecut\\w*|penalt\\w*|fined|" +
    "will be (?:closed|cancel\\w*|disconnect\\w*|deleted)|closed permanently|illegal|laundering|case (?:has been )?(?:registered|filed)|fir|" +
    "band (?:ho|kar)\\w*|block (?:ho|kar)\\w*|giraftar\\w*|girftar\\w*|case darj|fir darj|karrawai|karwai|kanooni|" +
    "bloquead\\w*|suspendid\\w*|cancelad\\w*|congelad\\w*|embarg\\w*|detenid\\w*|orden de (?:arresto|captura)|multa|demanda|denuncia|carcel|prision|accion legal|" +
    "se cerrara|cierre de (?:su )?cuenta|desactivad\\w*",
  "बंद ?(?:हो|कर)\\S*|ब्लॉक|निलंबित|गिरफ्तार\\S*|जेल|वारंट|मामला दर्ज|केस दर्ज|कार्रवाई|कानूनी|जब्त|रद्द|फ्रीज",
);
const MONEY = either(
  "money|cash|rupees?|rupaye|rupay|paise|paisa|rs\\.? ?\\d+|\\d+ ?rs|inr|usd|dollars?|bucks|euros?|pesos?|dinero|plata|efectivo|lakh|lac|crore|" +
    "fees?|charges?|tax|gst|processing|transfer\\w*|transferencia|wire|deposit\\w*|payments?|pay|paying|pagar|pago|pague|abona\\w*|giro|tarifa|comision|impuesto|cuota|upi|gift ?cards?|bitcoin|crypto",
  "रुपये|रुपए|रुपया|पैसे|पैसा|लाख|करोड|शुल्क|फीस|टैक्स|ट्रांसफर|भुगतान|नकद|जमा",
);
const MONEY_SYMBOL = /[₹€£]|\$ ?\d/;
const PRIZE = either(
  "prize|lottery|lucky draw|lucky winner|jackpot|kbc|crorepati|winner|you (?:have |'ve )?won|you are selected|inaam|puraskar|" +
    "(?:aap(?:ne)?|aapko|tumne)\\s+(?:\\w+\\s+){0,4}?jeet\\w*|premio|sorteo|loteria|ganaste|ganador|has ganado",
  "इनाम|लॉटरी|लाटरी|जैकपॉट|केबीसी|करोड़?पति|लकी ड्रॉ|पुरस्कार|आपने.{0,25}?जीत\\S*",
);
const BANK = either(
  "banks?|kyc|accounts?|a/c|acct|debit card|credit card|atm|upi|net ?banking|pan card|aadhaar|aadhar|sbi|hdfc|icici|axis|paytm|phonepe|" +
    "cuenta|banco|tarjeta|bbva|santander|caixa",
  "खाता|खाते|बैंक|केवाईसी|पैन|आधार|एटीएम|कार्ड",
);
const AUTHORITY = either(
  "police|cbi|customs?|court|digital arrest|irs|social security|medicare|medicaid|narcotics|cyber ?(?:crime|cell|police)|crime branch|income tax|enforcement directorate|trai|fbi|interpol|ssa|immigration|tax department|" +
    "policia|guardia civil|aduana|juzgado|tribunal|fiscalia|hacienda|agencia tributaria|seguridad social|seguro social|arresto digital|juez",
  "पुलिस|सीबीआई|कस्टम\\S*|कोर्ट|अदालत|डिजिटल अरेस्ट|साइबर क्राइम|नारकोटिक्स|इनकम टैक्स|आयकर|ट्राई|क्राइम ब्रांच",
);
const REMOTE = either(
  "anydesk|any desk|teamviewer|team viewer|quick ?support|rustdesk|rust desk|ultraviewer|ammyy|supremo|aweray|airdroid",
  "एनी ?डेस्क|टीम ?व्यूअर|क्विक ?सपोर्ट|रस्ट ?डेस्क",
);
const SECRECY = either(
  "don't tell (?:anyone|anybody|mom|dad|your)|do not (?:tell|inform)|keep (?:this|it) (?:a )?(?:secret|between us|private|confidential)|between us|our secret|tell no ?one|tell nobody|" +
    "kisi ko (?:mat|na|nahi) bata\\w*|kisi ko batana mat|secret rakho|no (?:le )?(?:digas|cuentes) a nadie|no se lo (?:digas|cuentes)|es un secreto|en secreto|entre nosotros",
  "किसी को (?:मत|न) (?:बता|कह)\\S*|किसी को नहीं बताना|गुप्त",
);
const DELIVERY = either(
  "parcel|package|courier|delivery|delivered|shipment|dispatch\\w*|india post|fedex|dhl|bluedart|paquete|envio|entrega|correos",
  "पार्सल|कूरियर|डिलीवरी",
);
/** Explicit "this is my new number". */
const NEW_NUMBER = either(
  "new number|number (?:has )?changed|changed (?:my )?number|new phone|lost my phone|phone (?:broke|broken|is broken|fell)|naya number|nayi number|new no|" +
    "nuevo numero|numero nuevo|cambie (?:de )?numero|nuevo celular|nuevo telefono|perdi mi (?:celular|telefono|movil)",
  "नया नंबर|नए नंबर|नया नम्बर|नंबर बदल|फोन खो|फोन टूट",
);
/** A grandchild or son announcing themselves. Counts as new_number only together with money. */
const ITS_ME = either(
  "it'?s me|its me|this is (?:your )?(?:grand ?son|grand ?daughter|son|daughter|nephew|niece|grandchild)|your (?:grand ?son|grand ?daughter|nephew|niece)|" +
    "(?:grandma|grandpa|granny|nana|nani|dadi|dada),? (?:it'?s |its )?(?:me|i am|im)|" +
    "(?:dadi|nani|dada|nana),? main (?:hoon|hun|hu)|(?:maa|mummy|mom|papa),? main (?:\\w+ )?bol (?:raha|rahi)|main (?:tera|teri|aapka|aapki) (?:pota|poti|nathi|beta|beti|bhanja|bhatija)|" +
    "abuel[ao],? soy (?:yo|tu)|soy tu (?:nieto|nieta|hijo|hija|sobrino|sobrina)|hola abuel[ao]",
  "(?:दादी|नानी|दादा|नाना),? ?मैं ?(?:हूं|हु|बोल)\\S*|(?:मम्मी|मां|पापा),? ?मैं ?बोल\\S*|मैं तेरा (?:पोता|पोती|नाती|बेटा|बेटी)|आपका (?:पोता|पोती|नाती)",
);
/** Accident, arrest or similar trouble. Internal, not a returned signal. */
const EMERGENCY = either(
  "accident\\w*|arrest\\w*|jail|bail|custody|emergency|hospitali[sz]\\w*|girftar\\w*|giraftar\\w*|zamanat|hadsa|" +
    "accidente\\w*|arrestad\\w*|detenid\\w*|fianza|carcel|emergencia|hospitaliz\\w*",
  "दुर्घटना|एक्सीडेंट|हादसा|गिरफ्तार\\S*|जेल|जमानत|इमरजेंसी|अस्पताल",
);
const GIFT_CARD_DEMAND = either(
  "(?:buy|purchase|send|pay|get|compra\\w*|envia\\w*)\\s+(?:\\w+\\s+){0,3}?(?:gift ?cards?|tarjetas? de regalo)|(?:western union|bitcoin|crypto)",
);

/* ---------- the guard ---------- */

const ORDER: TrickSignal[] = [
  "asks_code",
  "contains_code",
  "urgency",
  "threat",
  "money",
  "link",
  "prize",
  "bank",
  "authority",
  "new_number",
  "remote_app",
  "secrecy",
  "delivery",
];

function asksForCode(text: string): boolean {
  let t = text.replace(HOUSEHOLD_SECRET, " ");
  for (const n of NEGATIONS) t = t.replace(n, " ");
  return ASKS_RES.some((r) => r.test(t));
}

export function checkMessage(text: string): TrickResult {
  const t = normalise(typeof text === "string" ? text : "");
  if (!t) return { verdict: "safe", kind: null, signals: [] };

  const has = new Set<TrickSignal>();
  const asks = asksForCode(t);
  if (asks) has.add("asks_code");
  const codeWord = new RegExp(CODE).test(t.replace(HOUSEHOLD_SECRET, " "));
  if (codeWord && /(?<![\d])\d{4,8}(?![\d])/.test(t)) has.add("contains_code");
  if (URGENCY.test(t)) has.add("urgency");
  if (THREAT.test(t)) has.add("threat");
  if (MONEY.test(t) || MONEY_SYMBOL.test(t)) has.add("money");
  if (LINK.test(t)) has.add("link");
  if (PRIZE.test(t)) has.add("prize");
  if (BANK.test(t)) has.add("bank");
  if (AUTHORITY.test(t)) has.add("authority");
  const explicitNewNumber = NEW_NUMBER.test(t);
  const itsMe = ITS_ME.test(t);
  if (explicitNewNumber || (itsMe && has.has("money"))) has.add("new_number");
  if (REMOTE.test(t)) has.add("remote_app");
  if (SECRECY.test(t)) has.add("secrecy");
  if (DELIVERY.test(t)) has.add("delivery");

  const signals = ORDER.filter((s) => has.has(s));
  const done = (verdict: TrickVerdict, kind: TrickKind | null): TrickResult => ({ verdict, kind, signals });
  const money = has.has("money");
  const link = has.has("link");
  const urgency = has.has("urgency");
  const threat = has.has("threat");
  const emergency = EMERGENCY.test(t);

  // Rule 1: she is asked to share a code.
  if (asks) return done("trick", "asks_code");
  // Rule 2: remote-control apps.
  if (has.has("remote_app")) return done("trick", "remote_access");
  // Rule 7: a plain one-time-code message is never a trick.
  if (has.has("contains_code") && signals.every((s) => ["contains_code", "bank", "urgency", "money"].includes(s))) {
    return done("careful", null);
  }
  // Rule 6: police, customs, courts, tax and social security offices.
  if (has.has("authority") && (threat || money)) return done("trick", "impersonation");
  // Rule 5: a relative in trouble who needs money.
  if (money && (has.has("new_number") || itsMe || emergency)) return done("trick", "family_emergency");
  // Rule 4: a prize that costs something or sends her somewhere.
  if (has.has("prize") && (money || link)) return done("trick", "prize");
  // Rule 3: bank, KYC or a blocked account, plus pressure.
  if (has.has("bank") && (link || urgency || threat)) return done("trick", "bank_kyc");
  // Rule 11: payment demands.
  if ((money && link && (urgency || threat || has.has("delivery"))) || GIFT_CARD_DEMAND.test(t)) {
    return done("trick", "payment");
  }
  // Rule 11: a link that threatens and hurries.
  if (link && urgency && threat) return done("trick", "link");

  // Rule 8: one weak signal is worth a second look.
  if (link) return done("careful", "link");
  if (urgency || has.has("prize") || has.has("secrecy") || has.has("new_number")) return done("careful", "other");
  if (has.has("contains_code")) return done("careful", null);
  return done("safe", null);
}
