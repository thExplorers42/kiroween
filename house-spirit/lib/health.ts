/**
 * Plain health answers for her phone. Fixed lines, so they work with no model key.
 * A red flag tells the family. A dose is never changed here: the words "skip" and "double" are not used.
 * Every answer names a public source. Maga (Sidd, MIT) keeps the same rule on its health expert.
 */
import type { Lang } from "./types.ts";
import { t } from "./i18n.ts";

export interface Citation {
  name: string;
  url: string;
}

export interface HealthAnswer {
  kind: "red_flag" | "plain";
  reply: string;
  /** A short category, never her full sentence. Safe to store. */
  flag: string | null;
  citation: Citation;
}

const NHS_MEDS: Citation = { name: "NHS, medicines", url: "https://www.nhs.uk/medicines/" };
const NHS_HEAD: Citation = { name: "NHS, headaches", url: "https://www.nhs.uk/conditions/headaches/" };
const NHS_SLEEP: Citation = { name: "NHS, insomnia", url: "https://www.nhs.uk/conditions/insomnia/" };
const NHS_FEVER: Citation = { name: "NHS, fever in adults", url: "https://www.nhs.uk/conditions/fever-in-adults/" };
const NHS_URGENT: Citation = { name: "NHS, when to get urgent help", url: "https://www.nhs.uk/nhs-services/urgent-and-emergency-care/" };
const CDC_BP: Citation = { name: "CDC, high blood pressure", url: "https://www.cdc.gov/high-blood-pressure/about/index.html" };

const RED: { flag: string; re: RegExp }[] = [
  { flag: "chest pain", re: /chest\s*pain|सीने\s*में\s*दर्द|छाती\s*में\s*दर्द|seene|ಎದೆಯಲ್ಲಿ\s*ನೋವು|dolor\s+(?:de|en\s+(?:el|la))\s+pecho/i },
  { flag: "trouble breathing", re: /can.?t\s+breathe|cannot\s+breathe|सा(?:ँ|ं)स\s*नहीं|no\s+puedo\s+respirar|ಉಸಿರಾಡಲು\s*ಆಗುತ್ತಿಲ್ಲ/i },
  { flag: "a fall", re: /\bi\s+fell|\bfallen\b|fell\s+down|गिर\s*ग|me\s+ca[ií]|ನಾನು\s*ಬಿದ್ದೆ/i },
  { flag: "a stroke sign", re: /\bstroke\b|face\s+(?:is\s+)?droop|slurred\s+speech|ಪಾರ್ಶ್ವವಾಯು|cara\s+ca[ií]da/i },
  { flag: "wanting to die", re: /suicid|want\s+to\s+die|kill\s+myself|मरना\s*चाह|ಬದುಕಲು\s*ಇಷ್ಟವಿಲ್ಲ|quiero\s+morir/i },
];

const HEALTHY = /headache|migraine|blood\s*pressure|\bbp\b|sugar|diabetes|fever|cough|cold|sleep|insomnia|\bpain\b|unwell|\bsick\b|nausea|dizzy|tablet|medicine|dawai|दवाई|सिर\s*दर्द|बुखार|नींद|शुगर|ತಲೆನೋವು|ಜ್ವರ|ನಿದ್ರೆ|ಸಕ್ಕರೆ|ರಕ್ತದೊತ್ತಡ|ಔಷಧಿ|fiebre|dolor\s+de\s+cabeza|presi[oó]n|az[uú]car|sueño|medicamento/i;

type Topic = "head" | "bp" | "sleep" | "fever" | "general";

function topicOf(text: string): Topic {
  if (/headache|migraine|सिर\s*दर्द|ತಲೆನೋವು|dolor\s+de\s+cabeza/i.test(text)) return "head";
  if (/blood\s*pressure|\bbp\b|रक्तचाप|ಬ್ಲಡ್|ರಕ್ತದೊತ್ತಡ|presi[oó]n/i.test(text)) return "bp";
  if (/sleep|insomnia|नींद|ನಿದ್ರೆ|sueño|insomnio/i.test(text)) return "sleep";
  if (/fever|temperature|बुखार|ಜ್ವರ|fiebre/i.test(text)) return "fever";
  return "general";
}

const PLAIN: Record<Topic, { citation: Citation; line: Record<Lang, string> }> = {
  head: {
    citation: NHS_HEAD,
    line: {
      en: "A mild headache often eases if you rest and drink water. If it is sudden and severe, tell your family. I am the house spirit, not a doctor.",
      hi: "हल्का सिर दर्द अक्सर आराम और पानी से हल्का होता है। अचानक बहुत तेज़ हो तो परिवार को बताइए। मैं घर का रखवाला हूँ, डॉक्टर नहीं।",
      kn: "ಸಣ್ಣ ತಲೆನೋವು ವಿಶ್ರಾಂತಿ ಮತ್ತು ನೀರಿನಿಂದ ಕಡಿಮೆಯಾಗುತ್ತದೆ. ಇದ್ದಕ್ಕಿದ್ದಂತೆ ತುಂಬಾ ಜೋರಾಗಿದ್ದರೆ ಕುಟುಂಬಕ್ಕೆ ಹೇಳಿ. ನಾನು ಮನೆಯ ಆತ್ಮ, ವೈದ್ಯನಲ್ಲ.",
      es: "Un dolor de cabeza leve suele ceder con descanso y agua. Si es repentino y fuerte, avise a su familia. Soy el espíritu de la casa, no un médico.",
    },
  },
  bp: {
    citation: CDC_BP,
    line: {
      en: "Blood pressure is measured at a clinic, not by me. Ask your doctor what yours should be. I am the house spirit, not a doctor.",
      hi: "रक्तचाप क्लिनिक में नापा जाता है, मैं नहीं नाप सकता। डॉक्टर से पूछिए आपका कितना होना चाहिए। मैं घर का रखवाला हूँ, डॉक्टर नहीं।",
      kn: "ರಕ್ತದೊತ್ತಡವನ್ನು ಚಿಕಿತ್ಸಾಲಯದಲ್ಲಿ ಅಳೆಯುತ್ತಾರೆ, ನಾನಲ್ಲ. ನಿಮ್ಮದು ಎಷ್ಟಿರಬೇಕು ಎಂದು ವೈದ್ಯರನ್ನು ಕೇಳಿ. ನಾನು ಮನೆಯ ಆತ್ಮ, ವೈದ್ಯನಲ್ಲ.",
      es: "La presión se mide en la clínica, no yo. Pregunte a su médico cuál debe ser la suya. Soy el espíritu de la casa, no un médico.",
    },
  },
  sleep: {
    citation: NHS_SLEEP,
    line: {
      en: "A short rest is fine. If sleep stays poor for many nights, tell your doctor. I am the house spirit, not a doctor.",
      hi: "थोड़ा आराम ठीक है। कई रातें नींद खराब रहे तो डॉक्टर को बताइए। मैं घर का रखवाला हूँ, डॉक्टर नहीं।",
      kn: "ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ಸರಿ. ಹಲವು ರಾತ್ರಿ ನಿದ್ರೆ ಕೆಟ್ಟಿದ್ದರೆ ವೈದ್ಯರಿಗೆ ಹೇಳಿ. ನಾನು ಮನೆಯ ಆತ್ಮ, ವೈದ್ಯನಲ್ಲ.",
      es: "Un descanso corto está bien. Si el sueño sigue mal muchas noches, dígaselo a su médico. Soy el espíritu de la casa, no un médico.",
    },
  },
  fever: {
    citation: NHS_FEVER,
    line: {
      en: "If you feel hot, rest and sip water, and tell your family. I am the house spirit, not a doctor.",
      hi: "गरमी लग रही हो तो आराम कीजिए, पानी पीजिए, और परिवार को बताइए। मैं घर का रखवाला हूँ, डॉक्टर नहीं।",
      kn: "ಬಿಸಿ ಎನಿಸಿದರೆ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ, ನೀರು ಕುಡಿಯಿರಿ, ಕುಟುಂಬಕ್ಕೆ ಹೇಳಿ. ನಾನು ಮನೆಯ ಆತ್ಮ, ವೈದ್ಯನಲ್ಲ.",
      es: "Si siente calor, descanse, beba agua y avise a su familia. Soy el espíritu de la casa, no un médico.",
    },
  },
  general: {
    citation: NHS_MEDS,
    line: {
      en: "I am the house spirit, not a doctor. I will not change your medicine. Ask your doctor or your family.",
      hi: "मैं घर का रखवाला हूँ, डॉक्टर नहीं। मैं आपकी दवाई नहीं बदलूँगा। डॉक्टर या परिवार से पूछिए।",
      kn: "ನಾನು ಮನೆಯ ಆತ್ಮ, ವೈದ್ಯನಲ್ಲ. ನಿಮ್ಮ ಔಷಧಿ ನಾನು ಬದಲಾಯಿಸುವುದಿಲ್ಲ. ವೈದ್ಯರನ್ನೋ ಕುಟುಂಬವನ್ನೋ ಕೇಳಿ.",
      es: "Soy el espíritu de la casa, no un médico. No voy a cambiar su medicina. Pregunte a su médico o a su familia.",
    },
  },
};

/** A health turn, or null when her words are not about health. Red flags win over a plain answer. */
export function answerHealth(lang: Lang, text: string): HealthAnswer | null {
  const raw = text.slice(0, 600);
  for (const r of RED) {
    if (!r.re.test(raw)) continue;
    return { kind: "red_flag", reply: t(lang).sayHelp, flag: r.flag, citation: NHS_URGENT };
  }
  if (!HEALTHY.test(raw)) return null;
  const topic = topicOf(raw);
  const card = PLAIN[topic];
  return { kind: "plain", reply: card.line[lang] ?? card.line.en, flag: null, citation: card.citation };
}

/** True when a reply tells her to skip or double a dose. Used by tests and as a last check. */
export function advisesDoseChange(reply: string): boolean {
  return /\bskip\b|\bdouble\b|\bdose\s+change\b/i.test(reply);
}
