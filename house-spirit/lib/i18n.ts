/**
 * Every string she sees or hears on her phone, in English, Hindi and Spanish.
 * The Dict type makes a missing key a type error; the Kiro hook i18n-parity checks it too.
 * Spoken lines are short: one idea per sentence, no jargon, her name early. Screen lines are plain; the Halloween
 * voice (tricks, treats, the lantern) stays in the spirit's mouth and never replaces the instruction.
 */
import type { TrickKind } from "./guard";
import type { Lang, Relation } from "./types";

type T1 = (a: string) => string;
type T2 = (a: string, b: string) => string;

export interface Dict {
  /* screen: home */
  greetMorning: T1;
  greetAfternoon: T1;
  greetEvening: T1;
  greetNight: T1;
  familySees: T1;
  tapToTalk: string;
  listening: string;
  thinking: string;
  speaking: string;
  you: string;
  spirit: string;
  callPerson: T1;
  isThisTrick: string;
  myMedicines: string;
  playBhajans: string;
  wayTo: T1;
  treatsWaiting: (n: number) => string;
  typeToMe: string;
  typePlaceholder: string;
  send: string;
  close: string;
  offline: string;
  language: string;
  /* screen: medicine */
  medTime: string;
  didYouTake: string;
  yesTook: string;
  later: string;
  laterHint: string;
  today: string;
  taken: string;
  takeNow: string;
  notYet: string;
  allDone: string;
  noMeds: string;
  /* screen: trick check */
  trickHelp: string;
  trickPlaceholder: string;
  paste: string;
  pasteFailed: string;
  readItToMe: string;
  check: string;
  checking: string;
  verdictTrick: string;
  verdictCareful: string;
  verdictSafe: string;
  whatToDo: string;
  trickDo: string;
  carefulDo: string;
  safeDo: string;
  reason: Record<TrickKind, string>;
  carefulCode: string;
  carefulLink: string;
  carefulOther: string;
  familyTold: T1;
  ok: string;
  checkAnother: string;
  maskLabel: string;
  /** The one big tap after a trick is unmasked. */
  wontShare: string;
  /** Family asked her about a ride. Both the name and the place are spoken. */
  rideAsk: T2;
  /* screen: confirmations and requests */
  confirmCall: T1;
  confirmMusic: T1;
  confirmWay: T1;
  yes: string;
  no: string;
  noNumber: T1;
  knockAsk: T1;
  iAmFine: string;
  callMeAsk: T1;
  callNow: string;
  remindFrom: T1;
  treatFrom: T2;
  play: string;
  next: string;
  /* screen: microphone and reminders */
  micDenied: string;
  micFix: string;
  noMic: string;
  remindersTitle: string;
  remindersHint: string;
  remindersOn: string;
  remindersDenied: T1;
  remindersIos: string;
  notNow: string;
  /* spoken */
  sayHello: T1;
  sayRemind: T2;
  sayTook: T1;
  sayTookLate: T1;
  sayNothingDue: T2;
  sayNothingDueAll: string;
  sayLater: string;
  sayTrick: T1;
  sayCareful: string;
  saySafe: string;
  sayFamilyTold: T1;
  sayCalling: T1;
  sayOpening: T1;
  sayDeclined: string;
  sayHelp: string;
  sayCouldNotHear: string;
  sayKnock: T1;
  sayKnockThanks: string;
  sayCallMe: T1;
  sayTreat: T2;
  sayTreatText: string;
  sayTreatsDone: string;
  sayWhoAmI: string;
  sayDoseSafe: string;
  sayNoPlace: string;
  sayNoPerson: string;
  fallback: string[];
  /** Relation with "your" ("your son", "आपके बेटे"). */
  relation: Record<Relation, string>;
}

const en: Dict = {
  greetMorning: (n) => `Good morning, ${n}`,
  greetAfternoon: (n) => `Good afternoon, ${n}`,
  greetEvening: (n) => `Good evening, ${n}`,
  greetNight: (n) => `Good night, ${n}`,
  familySees: (n) => `${n} can see your day`,
  tapToTalk: "Tap the house and talk",
  listening: "Listening… tap when you finish",
  thinking: "Thinking…",
  speaking: "Speaking… tap to stop",
  you: "You",
  spirit: "House spirit",
  callPerson: (n) => `Call ${n}`,
  isThisTrick: "Is this a trick?",
  myMedicines: "My medicines",
  playBhajans: "Play bhajans",
  wayTo: (n) => `The way to ${n}`,
  treatsWaiting: (n) => (n === 1 ? "1 treat from your family" : `${n} treats from your family`),
  typeToMe: "Type to me instead",
  typePlaceholder: "Write here",
  send: "Send",
  close: "Close",
  offline: "No internet. I will keep trying.",
  language: "Language",
  medTime: "Medicine time",
  didYouTake: "Did you take it?",
  yesTook: "Yes, I took it",
  later: "Later",
  laterHint: "I will ask again in 15 minutes.",
  today: "Today",
  taken: "Taken",
  takeNow: "Take now",
  notYet: "Later today",
  allDone: "All of today's medicines are taken.",
  noMeds: "No medicines yet. Your family can add them.",
  trickHelp: "Copy the message that worries you, then paste it here. Or read it out to me.",
  trickPlaceholder: "Paste or type the message here",
  paste: "Paste",
  pasteFailed: "I could not paste. Press and hold in the box, then choose Paste.",
  readItToMe: "Read it to me",
  check: "Check it",
  checking: "Looking behind the mask…",
  verdictTrick: "This is a trick.",
  verdictCareful: "Be careful.",
  verdictSafe: "This looks safe.",
  whatToDo: "What to do",
  trickDo: "Do not reply. Do not share any code. Do not tap the link. You can delete it.",
  carefulDo: "Do not share any code or money. Ask your family before you do anything.",
  safeDo: "If anyone asks you for a code or money, ask me again.",
  reason: {
    asks_code: "It asks for your code (OTP or PIN). Your bank never asks for it.",
    bank_kyc: "It pretends to be your bank and says your account will be blocked.",
    prize: "It says you won a prize. Real prizes never ask you to pay or share a code.",
    family_emergency: "It pretends to be family in trouble and asks for money.",
    remote_access: "It asks you to install an app that lets a stranger control your phone.",
    payment: "It asks you to pay or send money in a hurry.",
    impersonation: "It pretends to be the police or the government and threatens you.",
    link: "It wants you to tap a strange link.",
    other: "It has the signs of a scam.",
  },
  carefulCode: "This message has a secret code in it. Never tell that code to anyone who calls or writes.",
  carefulLink: "It has a link. Only tap it if you were expecting this message.",
  carefulOther: "Something in it looks pushy. Take your time.",
  familyTold: (n) => `I have told ${n}.`,
  ok: "OK",
  checkAnother: "Check another message",
  maskLabel: "The trickster's mask",
  wontShare: "I will not share it",
  rideAsk: (n, p) => `${n} asks about a ride to ${p}. Shall I open the map?`,
  confirmCall: (n) => `Call ${n} now?`,
  confirmMusic: (q) => `Play “${q}” on YouTube?`,
  confirmWay: (p) => `Show the way to ${p}?`,
  yes: "Yes",
  no: "No",
  noNumber: (n) => `I do not have a number for ${n}. Your family can add it.`,
  knockAsk: (n) => `${n} is asking: are you all right?`,
  iAmFine: "I am fine",
  callMeAsk: (n) => `${n} asks you to call`,
  callNow: "Call now",
  remindFrom: (n) => `${n} says: time for your medicine`,
  treatFrom: (rel, n) => `A treat from ${rel} ${n}`,
  play: "Play",
  next: "Next",
  micDenied: "I cannot hear you. The microphone is off for me.",
  micFix: "To turn it on, tap the small lock next to the web address and allow Microphone. Or type to me below.",
  noMic: "This phone cannot record here. Type to me below.",
  remindersTitle: "Turn on reminders",
  remindersHint: "So I can remind you at medicine time, even when I am closed.",
  remindersOn: "Reminders are on.",
  remindersDenied: (n) => `Reminders are off, so I will remind you when you open me. ${n} can see this.`,
  remindersIos: "On iPhone, first tap Share, then Add to Home Screen, and open me from there.",
  notNow: "Not now",
  sayHello: (n) => `Hello ${n}. I am your house spirit. Tap me and tell me what you need.`,
  sayRemind: (n, med) => `${n}, it is time for your ${med}. When you have taken it, tap Yes.`,
  sayTook: (med) => `Thank you. I have written down ${med}.`,
  sayTookLate: (med) => `Better late than never. ${med} is written down.`,
  sayNothingDue: (med, time) => `Nothing is due now. Your next one is ${med} at ${time}.`,
  sayNothingDueAll: "Nothing is due now. You have taken everything for today.",
  sayLater: "All right. I will ask again in fifteen minutes.",
  sayTrick: (reason) => `Wait. This is a trick. ${reason} Do not reply, and do not share any code.`,
  sayCareful: "Be careful with this one. Do not share any code or money.",
  saySafe: "This one looks safe to me.",
  sayFamilyTold: (n) => `I have told ${n}.`,
  sayCalling: (n) => `Calling ${n}.`,
  sayOpening: (what) => `Opening ${what}.`,
  sayDeclined: "All right, I will not.",
  sayHelp: "I am telling your family right now. If you are hurt, call emergency services.",
  sayCouldNotHear: "I could not hear that. Tap me and try again.",
  sayKnock: (n) => `${n} is asking if you are all right. Tap I am fine.`,
  sayKnockThanks: "Thank you. I will tell the family.",
  sayCallMe: (n) => `${n} would like you to call. Tap Call now.`,
  sayTreat: (rel, n) => `A treat for you, from ${rel} ${n}.`,
  sayTreatText: "They wrote:",
  sayTreatsDone: "That was the last one.",
  sayDoseSafe: "Please do not take two together, and do not leave one out on your own. Ask your doctor or your family first. Source: NHS, medicines.",
  sayWhoAmI: "I am your house spirit. I speak in a warm voice, like your family, and I am not a person.",
  sayNoPlace: "Which place? Your family can add places for me.",
  sayNoPerson: "Who should I call? Your family can add people for me.",
  fallback: [
    "I am listening. Tell me more, if you like.",
    "I am here all day, keeping the tricksters away.",
    "You can ask me to call your family, check a message, or tell you about your medicines.",
  ],
  relation: {
    daughter: "your daughter",
    son: "your son",
    granddaughter: "your granddaughter",
    grandson: "your grandson",
    niece: "your niece",
    nephew: "your nephew",
    friend: "your friend",
    family: "your family",
  },
};

const hi: Dict = {
  greetMorning: (n) => `सुप्रभात, ${n}`,
  greetAfternoon: (n) => `नमस्ते, ${n}`,
  greetEvening: (n) => `शुभ संध्या, ${n}`,
  greetNight: (n) => `शुभ रात्रि, ${n}`,
  familySees: (n) => `${n} आपका दिन देख सकते हैं`,
  tapToTalk: "घर को छूइए और बोलिए",
  listening: "सुन रहा हूँ… बोलकर फिर छूइए",
  thinking: "सोच रहा हूँ…",
  speaking: "बोल रहा हूँ… रोकने के लिए छूइए",
  you: "आप",
  spirit: "घर का रखवाला",
  callPerson: (n) => `${n} को फ़ोन`,
  isThisTrick: "कहीं धोखा तो नहीं?",
  myMedicines: "मेरी दवाइयाँ",
  playBhajans: "भजन लगाइए",
  wayTo: (n) => `${n} का रास्ता`,
  treatsWaiting: (n) => `परिवार से ${n} तोहफ़ा`,
  typeToMe: "लिखकर बताइए",
  typePlaceholder: "यहाँ लिखिए",
  send: "भेजिए",
  close: "बंद करें",
  offline: "इंटरनेट नहीं है। मैं कोशिश करता रहूँगा।",
  language: "भाषा",
  medTime: "दवाई का समय",
  didYouTake: "दवाई ले ली?",
  yesTook: "हाँ, ले ली",
  later: "बाद में",
  laterHint: "मैं 15 मिनट बाद फिर पूछूँगा।",
  today: "आज",
  taken: "ले ली",
  takeNow: "अभी लीजिए",
  notYet: "आज बाद में",
  allDone: "आज की सारी दवाइयाँ ले ली हैं।",
  noMeds: "अभी कोई दवाई नहीं जोड़ी गई। परिवार जोड़ सकता है।",
  trickHelp: "जो मैसेज आपको परेशान कर रहा है, उसे कॉपी करके यहाँ चिपकाइए। या मुझे पढ़कर सुनाइए।",
  trickPlaceholder: "मैसेज यहाँ चिपकाइए या लिखिए",
  paste: "चिपकाइए",
  pasteFailed: "चिपका नहीं पाया। डिब्बे को दबाकर रखिए, फिर Paste चुनिए।",
  readItToMe: "पढ़कर सुनाइए",
  check: "जाँचिए",
  checking: "नक़ाब के पीछे देख रहा हूँ…",
  verdictTrick: "यह धोखा है।",
  verdictCareful: "सावधान रहिए।",
  verdictSafe: "यह ठीक लगता है।",
  whatToDo: "क्या करें",
  trickDo: "जवाब मत दीजिए। कोई कोड मत बताइए। लिंक मत छूइए। इसे मिटा दीजिए।",
  carefulDo: "कोई कोड या पैसा मत दीजिए। कुछ भी करने से पहले परिवार से पूछिए।",
  safeDo: "अगर कोई कोड या पैसा माँगे, तो मुझसे फिर पूछिए।",
  reason: {
    asks_code: "यह आपका कोड (OTP या PIN) माँग रहा है। बैंक कभी नहीं माँगता।",
    bank_kyc: "यह बैंक बनकर कह रहा है कि आपका खाता बंद हो जाएगा।",
    prize: "यह कहता है कि आपने इनाम जीता है। असली इनाम के लिए पैसा या कोड नहीं देना पड़ता।",
    family_emergency: "यह परिवार का कोई बनकर मुसीबत बताता है और पैसा माँगता है।",
    remote_access: "यह ऐसा ऐप डलवाना चाहता है जिससे कोई अजनबी आपका फ़ोन चला सके।",
    payment: "यह जल्दी में पैसा भेजने को कह रहा है।",
    impersonation: "यह पुलिस या सरकार बनकर डरा रहा है।",
    link: "यह आपसे एक अनजान लिंक छुआना चाहता है।",
    other: "इसमें धोखे के निशान हैं।",
  },
  carefulCode: "इस मैसेज में एक गुप्त कोड है। फ़ोन या मैसेज पर यह कोड किसी को मत बताइए।",
  carefulLink: "इसमें एक लिंक है। तभी छूइए जब आपको इस मैसेज का इंतज़ार था।",
  carefulOther: "इसमें कुछ जल्दबाज़ी लग रही है। आराम से सोचिए।",
  familyTold: (n) => `मैंने ${n} को बता दिया है।`,
  ok: "ठीक है",
  checkAnother: "दूसरा मैसेज जाँचिए",
  maskLabel: "धोखेबाज़ का नक़ाब",
  wontShare: "मैं कोई कोड नहीं बताऊँगा",
  rideAsk: (n, p) => `${n} पूछ रहे हैं: ${p} तक सवारी। नक्शा खोलूँ?`,
  confirmCall: (n) => `${n} को अभी फ़ोन करूँ?`,
  confirmMusic: (q) => `YouTube पर “${q}” लगाऊँ?`,
  confirmWay: (p) => `${p} का रास्ता दिखाऊँ?`,
  yes: "हाँ",
  no: "नहीं",
  noNumber: (n) => `मेरे पास ${n} का नंबर नहीं है। परिवार जोड़ सकता है।`,
  knockAsk: (n) => `${n} पूछ रहे हैं: आप ठीक हैं?`,
  iAmFine: "मैं ठीक हूँ",
  callMeAsk: (n) => `${n} चाहते हैं कि आप फ़ोन करें`,
  callNow: "अभी फ़ोन करें",
  remindFrom: (n) => `${n} कह रहे हैं: दवाई का समय है`,
  treatFrom: (rel, n) => `${rel} ${n} की तरफ़ से तोहफ़ा`,
  play: "सुनिए",
  next: "अगला",
  micDenied: "मैं आपको सुन नहीं पा रहा। मेरे लिए माइक बंद है।",
  micFix: "चालू करने के लिए वेब पते के पास छोटे ताले को छूइए और Microphone की अनुमति दीजिए। या नीचे लिखकर बताइए।",
  noMic: "यह फ़ोन यहाँ रिकॉर्ड नहीं कर सकता। नीचे लिखकर बताइए।",
  remindersTitle: "याद दिलाना चालू करें",
  remindersHint: "ताकि दवाई के समय मैं याद दिला सकूँ, तब भी जब मैं बंद हूँ।",
  remindersOn: "याद दिलाना चालू है।",
  remindersDenied: (n) => `याद दिलाना बंद है, इसलिए जब आप मुझे खोलें तब याद दिलाऊँगा। ${n} यह देख सकते हैं।`,
  remindersIos: "iPhone पर पहले Share दबाइए, फिर Add to Home Screen, और वहीं से मुझे खोलिए।",
  notNow: "अभी नहीं",
  sayHello: (n) => `नमस्ते ${n}। मैं आपके घर का रखवाला हूँ। मुझे छूइए और बताइए क्या चाहिए।`,
  sayRemind: (n, med) => `${n}, ${med} लेने का समय हो गया है। ले लें तो हाँ दबाइए।`,
  sayTook: (med) => `धन्यवाद। ${med} लिख लिया है।`,
  sayTookLate: (med) => `देर से ही सही। ${med} लिख लिया है।`,
  sayNothingDue: (med, time) => `अभी कोई दवाई बाकी नहीं है। अगली ${med} है, ${time} बजे।`,
  sayNothingDueAll: "अभी कोई दवाई बाकी नहीं है। आज की सारी हो गईं।",
  sayLater: "ठीक है। पंद्रह मिनट बाद फिर पूछूँगा।",
  sayTrick: (reason) => `रुकिए। यह धोखा है। ${reason} जवाब मत दीजिए, और कोई कोड मत बताइए।`,
  sayCareful: "इसमें सावधान रहिए। कोई कोड या पैसा मत दीजिए।",
  saySafe: "यह मुझे ठीक लगता है।",
  sayFamilyTold: (n) => `मैंने ${n} को बता दिया है।`,
  sayCalling: (n) => `${n} को फ़ोन लगा रहा हूँ।`,
  sayOpening: (what) => `${what} खोल रहा हूँ।`,
  sayDeclined: "ठीक है, नहीं करता।",
  sayHelp: "मैं अभी आपके परिवार को बता रहा हूँ। अगर चोट लगी है, तो 112 पर फ़ोन कीजिए।",
  sayCouldNotHear: "मैं ठीक से सुन नहीं पाया। मुझे छूकर फिर से कहिए।",
  sayKnock: (n) => `${n} पूछ रहे हैं कि आप ठीक हैं। मैं ठीक हूँ दबाइए।`,
  sayKnockThanks: "धन्यवाद। मैं परिवार को बता दूँगा।",
  sayCallMe: (n) => `${n} चाहते हैं कि आप उन्हें फ़ोन करें। अभी फ़ोन करें दबाइए।`,
  sayTreat: (rel, n) => `आपके लिए तोहफ़ा, ${rel} ${n} की तरफ़ से।`,
  sayTreatText: "उन्होंने लिखा है:",
  sayTreatsDone: "बस, यही आख़िरी था।",
  sayDoseSafe: "दो गोलियाँ एक साथ मत लीजिए, और अपने आप कोई खुराक मत छोड़िए। पहले डॉक्टर या परिवार से पूछिए। स्रोत: NHS, medicines.",
  sayWhoAmI: "मैं आपके घर का रखवाला हूँ। मैं परिवार जैसी गर्म आवाज़ में बोलता हूँ, और मैं कोई व्यक्ति नहीं हूँ।",
  sayNoPlace: "कौन सी जगह? परिवार मेरे लिए जगहें जोड़ सकता है।",
  sayNoPerson: "किसे फ़ोन करूँ? परिवार मेरे लिए लोग जोड़ सकता है।",
  fallback: [
    "मैं सुन रहा हूँ। और बताइए।",
    "मैं दिन भर यहीं हूँ, धोखेबाज़ों को दूर रखता हूँ।",
    "आप कह सकते हैं: बेटे को फ़ोन करो, यह मैसेज जाँचो, या मेरी दवाई कब है?",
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
  greetMorning: (n) => `Buenos días, ${n}`,
  greetAfternoon: (n) => `Buenas tardes, ${n}`,
  greetEvening: (n) => `Buenas tardes, ${n}`,
  greetNight: (n) => `Buenas noches, ${n}`,
  familySees: (n) => `${n} puede ver su día`,
  tapToTalk: "Toque la casa y hable",
  listening: "Escuchando… toque al terminar",
  thinking: "Pensando…",
  speaking: "Hablando… toque para parar",
  you: "Usted",
  spirit: "Espíritu de la casa",
  callPerson: (n) => `Llamar a ${n}`,
  isThisTrick: "¿Es un engaño?",
  myMedicines: "Mis medicinas",
  playBhajans: "Poner bhajans",
  wayTo: (n) => `El camino a ${n}`,
  treatsWaiting: (n) => (n === 1 ? "1 regalito de su familia" : `${n} regalitos de su familia`),
  typeToMe: "Escríbame",
  typePlaceholder: "Escriba aquí",
  send: "Enviar",
  close: "Cerrar",
  offline: "Sin internet. Sigo intentando.",
  language: "Idioma",
  medTime: "Hora de la medicina",
  didYouTake: "¿Ya la tomó?",
  yesTook: "Sí, ya la tomé",
  later: "Más tarde",
  laterHint: "Le pregunto otra vez en 15 minutos.",
  today: "Hoy",
  taken: "Tomada",
  takeNow: "Tomar ahora",
  notYet: "Más tarde hoy",
  allDone: "Ya tomó todas las medicinas de hoy.",
  noMeds: "Todavía no hay medicinas. Su familia puede agregarlas.",
  trickHelp: "Copie el mensaje que le preocupa y péguelo aquí. O léamelo en voz alta.",
  trickPlaceholder: "Pegue o escriba el mensaje aquí",
  paste: "Pegar",
  pasteFailed: "No pude pegar. Mantenga el dedo en el cuadro y elija Pegar.",
  readItToMe: "Léamelo",
  check: "Revisar",
  checking: "Mirando detrás de la máscara…",
  verdictTrick: "Esto es un engaño.",
  verdictCareful: "Tenga cuidado.",
  verdictSafe: "Esto parece seguro.",
  whatToDo: "Qué hacer",
  trickDo: "No conteste. No comparta ningún código. No toque el enlace. Puede borrarlo.",
  carefulDo: "No comparta ningún código ni dinero. Pregunte a su familia antes de hacer algo.",
  safeDo: "Si alguien le pide un código o dinero, pregúnteme otra vez.",
  reason: {
    asks_code: "Le pide su código (OTP o PIN). Su banco nunca se lo pide.",
    bank_kyc: "Se hace pasar por su banco y dice que bloquearán su cuenta.",
    prize: "Dice que ganó un premio. Los premios de verdad no piden pagos ni códigos.",
    family_emergency: "Se hace pasar por un familiar en apuros y pide dinero.",
    remote_access: "Le pide instalar una app para que un extraño controle su teléfono.",
    payment: "Le pide pagar o enviar dinero con prisa.",
    impersonation: "Se hace pasar por la policía o el gobierno y le amenaza.",
    link: "Quiere que toque un enlace extraño.",
    other: "Tiene las señales de una estafa.",
  },
  carefulCode: "Este mensaje trae un código secreto. Nunca se lo diga a nadie que llame o escriba.",
  carefulLink: "Trae un enlace. Tóquelo solo si esperaba este mensaje.",
  carefulOther: "Algo en él suena apurado. Tómese su tiempo.",
  familyTold: (n) => `Ya le avisé a ${n}.`,
  ok: "Entendido",
  checkAnother: "Revisar otro mensaje",
  maskLabel: "La máscara del tramposo",
  wontShare: "No voy a compartir nada",
  rideAsk: (n, p) => `${n} pregunta por un viaje a ${p}. ¿Abro el mapa?`,
  confirmCall: (n) => `¿Llamo a ${n} ahora?`,
  confirmMusic: (q) => `¿Pongo “${q}” en YouTube?`,
  confirmWay: (p) => `¿Le muestro el camino a ${p}?`,
  yes: "Sí",
  no: "No",
  noNumber: (n) => `No tengo el número de ${n}. Su familia puede agregarlo.`,
  knockAsk: (n) => `${n} pregunta: ¿está bien?`,
  iAmFine: "Estoy bien",
  callMeAsk: (n) => `${n} le pide que llame`,
  callNow: "Llamar ahora",
  remindFrom: (n) => `${n} dice: hora de la medicina`,
  treatFrom: (rel, n) => `Un regalito de ${rel} ${n}`,
  play: "Escuchar",
  next: "Siguiente",
  micDenied: "No puedo oírle. El micrófono está apagado para mí.",
  micFix: "Para encenderlo, toque el candadito junto a la dirección web y permita el Micrófono. O escríbame abajo.",
  noMic: "Este teléfono no puede grabar aquí. Escríbame abajo.",
  remindersTitle: "Activar recordatorios",
  remindersHint: "Así le recuerdo sus medicinas, aunque esté cerrado.",
  remindersOn: "Los recordatorios están activos.",
  remindersDenied: (n) => `Los recordatorios están apagados; le recordaré cuando me abra. ${n} puede verlo.`,
  remindersIos: "En iPhone, toque Compartir, luego Agregar a inicio, y ábrame desde ahí.",
  notNow: "Ahora no",
  sayHello: (n) => `Hola, ${n}. Soy el espíritu de la casa. Tóqueme y dígame qué necesita.`,
  sayRemind: (n, med) => `${n}, es hora de su ${med}. Cuando la tome, toque Sí.`,
  sayTook: (med) => `Gracias. Ya anoté ${med}.`,
  sayTookLate: (med) => `Más vale tarde que nunca. Ya anoté ${med}.`,
  sayNothingDue: (med, time) => `Ahora no toca nada. La siguiente es ${med} a las ${time}.`,
  sayNothingDueAll: "Ahora no toca nada. Ya tomó todo lo de hoy.",
  sayLater: "Muy bien. Le pregunto otra vez en quince minutos.",
  sayTrick: (reason) => `Espere. Esto es un engaño. ${reason} No conteste y no comparta ningún código.`,
  sayCareful: "Tenga cuidado con este. No comparta ningún código ni dinero.",
  saySafe: "Este me parece seguro.",
  sayFamilyTold: (n) => `Ya le avisé a ${n}.`,
  sayCalling: (n) => `Llamando a ${n}.`,
  sayOpening: (what) => `Abriendo ${what}.`,
  sayDeclined: "Muy bien, no lo hago.",
  sayHelp: "Estoy avisando a su familia ahora mismo. Si se lastimó, llame a emergencias.",
  sayCouldNotHear: "No le oí bien. Tóqueme y dígalo otra vez.",
  sayKnock: (n) => `${n} pregunta si está bien. Toque Estoy bien.`,
  sayKnockThanks: "Gracias. Le aviso a la familia.",
  sayCallMe: (n) => `${n} quiere que le llame. Toque Llamar ahora.`,
  sayTreat: (rel, n) => `Un regalito para usted, de ${rel} ${n}.`,
  sayTreatText: "Le escribió:",
  sayTreatsDone: "Ese era el último.",
  sayDoseSafe: "Por favor no tome dos juntas, y no deje ninguna por su cuenta. Pregunte primero a su médico o a su familia. Fuente: NHS, medicines.",
  sayWhoAmI: "Soy el espíritu de la casa. Hablo con una voz cálida, como su familia, y no soy una persona.",
  sayNoPlace: "¿Qué lugar? Su familia puede agregarme lugares.",
  sayNoPerson: "¿A quién llamo? Su familia puede agregarme personas.",
  fallback: [
    "Le escucho. Cuénteme más, si quiere.",
    "Aquí estoy todo el día, alejando a los tramposos.",
    "Puede pedirme llamar a su familia, revisar un mensaje o saber de sus medicinas.",
  ],
  relation: {
    daughter: "su hija",
    son: "su hijo",
    granddaughter: "su nieta",
    grandson: "su nieto",
    niece: "su sobrina",
    nephew: "su sobrino",
    friend: "su amigo",
    family: "su familia",
  },
};

const kn: Dict = {
  greetMorning: (n) => `ಶುಭೋದಯ, ${n}`,
  greetAfternoon: (n) => `ನಮಸ್ಕಾರ, ${n}`,
  greetEvening: (n) => `ಶುಭ ಸಂಜೆ, ${n}`,
  greetNight: (n) => `ಶುಭ ರಾತ್ರಿ, ${n}`,
  familySees: (n) => `${n} ನಿಮ್ಮ ದಿನವನ್ನು ನೋಡಬಹುದು`,
  tapToTalk: "ಮನೆಯನ್ನು ಮುಟ್ಟಿ ಮಾತನಾಡಿ",
  listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ… ಮುಗಿದ ಮೇಲೆ ಮುಟ್ಟಿ",
  thinking: "ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…",
  speaking: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಮುಟ್ಟಿ",
  you: "ನೀವು",
  spirit: "ಮನೆಯ ಆತ್ಮ",
  callPerson: (n) => `${n} ಗೆ ಕರೆ`,
  isThisTrick: "ಇದು ಮೋಸವೇ?",
  myMedicines: "ನನ್ನ ಔಷಧಿಗಳು",
  playBhajans: "ಭಜನೆ ಹಾಕಿ",
  wayTo: (n) => `${n} ಗೆ ದಾರಿ`,
  treatsWaiting: (n) => (n === 1 ? "ಕುಟುಂಬದಿಂದ 1 ತಿಂಡಿ" : `ಕುಟುಂಬದಿಂದ ${n} ತಿಂಡಿಗಳು`),
  typeToMe: "ಬದಲಿಗೆ ಬರೆದು ಹೇಳಿ",
  typePlaceholder: "ಇಲ್ಲಿ ಬರೆಯಿರಿ",
  send: "ಕಳುಹಿಸಿ",
  close: "ಮುಚ್ಚಿ",
  offline: "ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ನಾನು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತೇನೆ.",
  language: "ಭಾಷೆ",
  medTime: "ಔಷಧಿ ಸಮಯ",
  didYouTake: "ತೆಗೆದುಕೊಂಡಿರಾ?",
  yesTook: "ಹೌದು, ತೆಗೆದುಕೊಂಡೆ",
  later: "ಆಮೇಲೆ",
  laterHint: "15 ನಿಮಿಷದಲ್ಲಿ ಮತ್ತೆ ಕೇಳುತ್ತೇನೆ.",
  today: "ಇಂದು",
  taken: "ತೆಗೆದುಕೊಂಡಿದ್ದೀರಿ",
  takeNow: "ಈಗ ತೆಗೆದುಕೊಳ್ಳಿ",
  notYet: "ಇಂದು ಆಮೇಲೆ",
  allDone: "ಇಂದಿನ ಔಷಧಿಗಳೆಲ್ಲ ಆಯಿತು.",
  noMeds: "ಇನ್ನೂ ಔಷಧಿ ಇಲ್ಲ. ಕುಟುಂಬ ಸೇರಿಸಬಹುದು.",
  trickHelp: "ಚಿಂತೆ ತಂದ ಸಂದೇಶವನ್ನು ಇಲ್ಲಿ ಅಂಟಿಸಿ. ಅಥವಾ ಓದಿ ಹೇಳಿ.",
  trickPlaceholder: "ಸಂದೇಶವನ್ನು ಇಲ್ಲಿ ಅಂಟಿಸಿ ಅಥವಾ ಬರೆಯಿರಿ",
  paste: "ಅಂಟಿಸಿ",
  pasteFailed: "ಅಂಟಿಸಲಾಗಲಿಲ್ಲ. ಚೌಕದಲ್ಲಿ ಒತ್ತಿ ಹಿಡಿದು ಅಂಟಿಸಿ ಆಯ್ಕೆ ಮಾಡಿ.",
  readItToMe: "ಓದಿ ಹೇಳಿ",
  check: "ನೋಡಿ",
  checking: "ಮುಖವಾಡದ ಹಿಂದೆ ನೋಡುತ್ತಿದ್ದೇನೆ…",
  verdictTrick: "ಇದು ಮೋಸ.",
  verdictCareful: "ಎಚ್ಚರ.",
  verdictSafe: "ಇದು ಸುರಕ್ಷಿತವೆಂದು ತೋರುತ್ತದೆ.",
  whatToDo: "ಏನು ಮಾಡಬೇಕು",
  trickDo: "ಉತ್ತರಿಸಬೇಡಿ. ಯಾವ ಕೋಡ್ ಹಂಚಬೇಡಿ. ಲಿಂಕ್ ಒತ್ತಬೇಡಿ. ಅಳಿಸಬಹುದು.",
  carefulDo: "ಕೋಡ್ ಅಥವಾ ಹಣ ಹಂಚಬೇಡಿ. ಏನಾದರೂ ಮಾಡುವ ಮುನ್ನ ಕುಟುಂಬವನ್ನು ಕೇಳಿ.",
  safeDo: "ಯಾರಾದರೂ ಕೋಡ್ ಅಥವಾ ಹಣ ಕೇಳಿದರೆ ಮತ್ತೆ ನನ್ನನ್ನು ಕೇಳಿ.",
  reason: {
    asks_code: "ಇದು ನಿಮ್ಮ ಕೋಡ್ (OTP ಅಥವಾ PIN) ಕೇಳುತ್ತದೆ. ಬ್ಯಾಂಕ್ ಅದನ್ನು ಕೇಳುವುದಿಲ್ಲ.",
    bank_kyc: "ಇದು ಬ್ಯಾಂಕ್ ಆಗಿ ನಟಿಸಿ ಖಾತೆ ಮುಚ್ಚುತ್ತದೆ ಎನ್ನುತ್ತದೆ.",
    prize: "ನೀವು ಬಹುಮಾನ ಗೆದ್ದಿದ್ದೀರಿ ಎನ್ನುತ್ತದೆ. ನಿಜವಾದ ಬಹುಮಾನ ಹಣ ಅಥವಾ ಕೋಡ್ ಕೇಳುವುದಿಲ್ಲ.",
    family_emergency: "ಕುಟುಂಬ ತೊಂದರೆಯಲ್ಲಿದೆ ಎಂದು ನಟಿಸಿ ಹಣ ಕೇಳುತ್ತದೆ.",
    remote_access: "ಅಪರಿಚಿತರಿಗೆ ಫೋನ್ ನಿಯಂತ್ರಣ ಕೊಡುವ ಆ್ಯಪ್ ಹಾಕಲು ಹೇಳುತ್ತದೆ.",
    payment: "ಬೇಗ ಹಣ ಕಳುಹಿಸಲು ಹೇಳುತ್ತದೆ.",
    impersonation: "ಪೊಲೀಸ್ ಅಥವಾ ಸರ್ಕಾರ ಆಗಿ ನಟಿಸಿ ಹೆದರಿಸುತ್ತದೆ.",
    link: "ವಿಚಿತ್ರ ಲಿಂಕ್ ಒತ್ತಲು ಹೇಳುತ್ತದೆ.",
    other: "ಇದರಲ್ಲಿ ಮೋಸದ ಗುರುತುಗಳಿವೆ.",
  },
  carefulCode: "ಈ ಸಂದೇಶದಲ್ಲಿ ರಹಸ್ಯ ಕೋಡ್ ಇದೆ. ಕರೆ ಮಾಡಿದವರಿಗೆ ಅಥವಾ ಬರೆದವರಿಗೆ ಅದನ್ನು ಹೇಳಬೇಡಿ.",
  carefulLink: "ಇದರಲ್ಲಿ ಲಿಂಕ್ ಇದೆ. ಈ ಸಂದೇಶವನ್ನು ನೀವು ನಿರೀಕ್ಷಿಸಿದ್ದರೆ ಮಾತ್ರ ಒತ್ತಿ.",
  carefulOther: "ಇದರಲ್ಲಿ ಒತ್ತಾಯ ಇದೆ. ತೊಂದರೆ ಇಲ್ಲದೆ ಯೋಚಿಸಿ.",
  familyTold: (n) => `${n} ಗೆ ಹೇಳಿದ್ದೇನೆ.`,
  ok: "ಸರಿ",
  checkAnother: "ಇನ್ನೊಂದು ಸಂದೇಶ ನೋಡಿ",
  maskLabel: "ಮೋಸಗಾರನ ಮುಖವಾಡ",
  wontShare: "ನಾನು ಯಾವ ಕೋಡ್ ಹಂಚಿಕೊಳ್ಳುವುದಿಲ್ಲ",
  rideAsk: (n, p) => `${n} ಕೇಳುತ್ತಾರೆ: ${p} ಗೆ ಸವಾರಿ. ನಕ್ಷೆ ತೆರೆಯಲೇ?`,
  confirmCall: (n) => `${n} ಗೆ ಈಗ ಕರೆ ಮಾಡಲೇ?`,
  confirmMusic: (q) => `YouTube ನಲ್ಲಿ “${q}” ಹಾಕಲೇ?`,
  confirmWay: (p) => `${p} ಗೆ ದಾರಿ ತೋರಿಸಲೇ?`,
  yes: "ಹೌದು",
  no: "ಬೇಡ",
  noNumber: (n) => `${n} ಗೆ ನನ್ನ ಬಳಿ ಸಂಖ್ಯೆ ಇಲ್ಲ. ಕುಟುಂಬ ಸೇರಿಸಬಹುದು.`,
  knockAsk: (n) => `${n} ಕೇಳುತ್ತಿದ್ದಾರೆ: ನೀವು ಚೆನ್ನಾಗಿದ್ದೀರಾ?`,
  iAmFine: "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ",
  callMeAsk: (n) => `${n} ನಿಮ್ಮನ್ನು ಕರೆ ಮಾಡಲು ಕೇಳುತ್ತಾರೆ`,
  callNow: "ಈಗ ಕರೆ ಮಾಡಿ",
  remindFrom: (n) => `${n} ಹೇಳುತ್ತಾರೆ: ಔಷಧಿ ಸಮಯ`,
  treatFrom: (rel, n) => `${rel} ${n} ರಿಂದ ತಿಂಡಿ`,
  play: "ಕೇಳಿ",
  next: "ಮುಂದೆ",
  micDenied: "ನಿಮ್ಮ ಮಾತು ಕೇಳಿಸುತ್ತಿಲ್ಲ. ಮೈಕ್ರೊಫೋನ್ ನನಗೆ ಮುಚ್ಚಿದೆ.",
  micFix: "ತೆರೆಯಲು ವಿಳಾಸದ ಬಳಿ ಇರುವ ಸಣ್ಣ ಬೀಗ ಒತ್ತಿ ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿಸಿ. ಅಥವಾ ಕೆಳಗೆ ಬರೆಯಿರಿ.",
  noMic: "ಈ ಫೋನ್ ಇಲ್ಲಿ ಧ್ವನಿ ತೆಗೆಯಲಾರದು. ಕೆಳಗೆ ಬರೆಯಿರಿ.",
  remindersTitle: "ಜ್ಞಾಪನೆ ಆನ್ ಮಾಡಿ",
  remindersHint: "ಔಷಧಿ ಸಮಯಕ್ಕೆ ನಾನು ಮುಚ್ಚಿದ್ದರೂ ನೆನಪಿಸಲು.",
  remindersOn: "ಜ್ಞಾಪನೆ ಆನ್ ಆಗಿದೆ.",
  remindersDenied: (n) => `ಜ್ಞಾಪನೆ ಆಫ್ ಆಗಿದೆ, ಆದ್ದರಿಂದ ನೀವು ತೆರೆದಾಗ ನೆನಪಿಸುತ್ತೇನೆ. ${n} ಇದನ್ನು ನೋಡಬಹುದು.`,
  remindersIos: "iPhone ನಲ್ಲಿ ಮೊದಲು Share ಒತ್ತಿ, ನಂತರ Add to Home Screen, ಅಲ್ಲಿಂದ ನನ್ನನ್ನು ತೆರೆಯಿರಿ.",
  notNow: "ಈಗ ಬೇಡ",
  sayHello: (n) => `ನಮಸ್ಕಾರ ${n}. ನಾನು ನಿಮ್ಮ ಮನೆಯ ಆತ್ಮ. ನನ್ನನ್ನು ಮುಟ್ಟಿ ಏನು ಬೇಕು ಹೇಳಿ.`,
  sayRemind: (n, med) => `${n}, ${med} ಸಮಯ. ತೆಗೆದುಕೊಂಡ ಮೇಲೆ ಹೌದು ಒತ್ತಿ.`,
  sayTook: (med) => `ಧನ್ಯವಾದ. ${med} ಬರೆದಿಟ್ಟಿದ್ದೇನೆ.`,
  sayTookLate: (med) => `ತಡವಾಗಿಯೂ ಸರಿ. ${med} ಬರೆದಿಟ್ಟಿದ್ದೇನೆ.`,
  sayNothingDue: (med, time) => `ಈಗ ಏನೂ ಇಲ್ಲ. ಮುಂದಿನದು ${med}, ${time} ಕ್ಕೆ.`,
  sayNothingDueAll: "ಈಗ ಏನೂ ಇಲ್ಲ. ಇಂದಿನದೆಲ್ಲ ತೆಗೆದುಕೊಂಡಿದ್ದೀರಿ.",
  sayLater: "ಸರಿ. ಹದಿನೈದು ನಿಮಿಷದಲ್ಲಿ ಮತ್ತೆ ಕೇಳುತ್ತೇನೆ.",
  sayTrick: (reason) => `ನಿಲ್ಲಿ. ಇದು ಮೋಸ. ${reason} ಉತ್ತರಿಸಬೇಡಿ, ಕೋಡ್ ಹಂಚಬೇಡಿ.`,
  sayCareful: "ಇದರ ಬಗ್ಗೆ ಎಚ್ಚರ. ಕೋಡ್ ಅಥವಾ ಹಣ ಹಂಚಬೇಡಿ.",
  saySafe: "ಇದು ನನಗೆ ಸುರಕ್ಷಿತವೆಂದು ತೋರುತ್ತದೆ.",
  sayFamilyTold: (n) => `${n} ಗೆ ಹೇಳಿದ್ದೇನೆ.`,
  sayCalling: (n) => `${n} ಗೆ ಕರೆ.`,
  sayOpening: (what) => `${what} ತೆರೆಯುತ್ತಿದ್ದೇನೆ.`,
  sayDeclined: "ಸರಿ, ನಾನು ಮಾಡುವುದಿಲ್ಲ.",
  sayHelp: "ನಾನು ಈಗ ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಹೇಳುತ್ತಿದ್ದೇನೆ. ನೋವಾಗಿದ್ದರೆ ತುರ್ತು ಸೇವೆಗೆ ಕರೆ ಮಾಡಿ.",
  sayCouldNotHear: "ಅದು ಕೇಳಿಸಲಿಲ್ಲ. ನನ್ನನ್ನು ಮುಟ್ಟಿ ಮತ್ತೆ ಹೇಳಿ.",
  sayKnock: (n) => `${n} ನೀವು ಚೆನ್ನಾಗಿದ್ದೀರಾ ಎಂದು ಕೇಳುತ್ತಿದ್ದಾರೆ. ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ ಒತ್ತಿ.`,
  sayKnockThanks: "ಧನ್ಯವಾದ. ಕುಟುಂಬಕ್ಕೆ ಹೇಳುತ್ತೇನೆ.",
  sayCallMe: (n) => `${n} ನೀವು ಕರೆ ಮಾಡಬೇಕು ಎಂದು ಬಯಸುತ್ತಾರೆ. ಈಗ ಕರೆ ಒತ್ತಿ.`,
  sayTreat: (rel, n) => `ನಿಮಗೆ ತಿಂಡಿ, ${rel} ${n} ರಿಂದ.`,
  sayTreatText: "ಅವರು ಬರೆದಿದ್ದು:",
  sayTreatsDone: "ಅದು ಕೊನೆಯದು.",
  sayDoseSafe: "ಎರಡನ್ನು ಒಟ್ಟಿಗೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ, ಒಂದನ್ನು ತಾವೇ ಬಿಡಬೇಡಿ. ಮೊದಲು ವೈದ್ಯರನ್ನೋ ಕುಟುಂಬವನ್ನೋ ಕೇಳಿ. ಮೂಲ: NHS, medicines.",
  sayWhoAmI: "ನಾನು ನಿಮ್ಮ ಮನೆಯ ಆತ್ಮ. ಕುಟುಂಬದಂತೆ ಬೆಚ್ಚಗಿನ ಧ್ವನಿಯಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ, ಮತ್ತು ನಾನು ವ್ಯಕ್ತಿಯಲ್ಲ.",
  sayNoPlace: "ಯಾವ ಸ್ಥಳ? ಕುಟುಂಬ ನನಗೆ ಸ್ಥಳಗಳನ್ನು ಸೇರಿಸಬಹುದು.",
  sayNoPerson: "ಯಾರಿಗೆ ಕರೆ ಮಾಡಲಿ? ಕುಟುಂಬ ಜನರನ್ನು ಸೇರಿಸಬಹುದು.",
  fallback: [
    "ಕೇಳುತ್ತಿದ್ದೇನೆ. ಇನ್ನಷ್ಟು ಹೇಳಿ, ಬೇಕಾದರೆ.",
    "ನಾನು ಇಂದು ಇಲ್ಲೇ ಇದ್ದೇನೆ, ಮೋಸಗಾರರನ್ನು ದೂರ ಇಡುತ್ತೇನೆ.",
    "ಕುಟುಂಬಕ್ಕೆ ಕರೆ, ಸಂದೇಶ ಪರೀಕ್ಷೆ, ಅಥವಾ ಔಷಧಿ ಬಗ್ಗೆ ಕೇಳಬಹುದು.",
  ],
  relation: {
    daughter: "ನಿಮ್ಮ ಮಗಳು",
    son: "ನಿಮ್ಮ ಮಗ",
    granddaughter: "ನಿಮ್ಮ ಮೊಮ್ಮಗಳು",
    grandson: "ನಿಮ್ಮ ಮೊಮ್ಮಗ",
    niece: "ನಿಮ್ಮ ಸೋದರಸಂಬಂಧಿ",
    nephew: "ನಿಮ್ಮ ಸೋದರಳಿಯ",
    friend: "ನಿಮ್ಮ ಸ್ನೇಹಿತ",
    family: "ನಿಮ್ಮ ಕುಟುಂಬ",
  },
};

export const DICTS: Record<Lang, Dict> = { en, hi, kn, es };

export function t(lang: Lang): Dict {
  return DICTS[lang] ?? en;
}

/** Keyword match for "I took it" in each language, used offline and as a check on the model. */
const TOOK: Record<Lang, RegExp> = {
  en: /\b(i\s*(have|'ve)?\s*(took|taken|had)|took it|done|finished|swallowed)\b/i,
  hi: /(ले\s*ली|ले\s*लिया|खा\s*ली|खा\s*लिया|ली\s*है|le\s*li|le\s*liya|kha\s*li|kha\s*liya|dawa\s*li)/i,
  kn: /ತೆಗೆದುಕೊಂಡೆ|ತಿಂದೆ|tegedukonde/i,
  es: /(tom[eé]|ya\s*la\s*tom|ya\s*lo\s*tom|me\s*la\s*tom|hecho)/i,
};

/** Red-flag words: a call for help, a fall, chest pain, breathlessness, dizziness. "Help me call Ravi" is not one. */
const HELP: RegExp =
  /\b(?:i\s+need\s+help|need\s+help|please\s+help|help\s+me\s+please|help\s*!|i\s+fell|i\s+have\s+fallen|i've\s+fallen|fell\s+down|chest\s+pain|can.?t\s+breathe|cannot\s+breathe|ambulance|dizzy)\b|मदद\s*चाहिए|बचाओ|गिर\s*गई|गिर\s*गया|सीने\s*में\s*दर्द|छाती\s*में\s*दर्द|चक्कर|सा(?:ँ|ं)स\s*नहीं|madad\s*chahiye|bachao|gir\s*gay[ia]|seene\s*m[ei]n?\s*dard|chakkar|ಸಹಾಯ\s*ಬೇಕು|ಎದೆಯಲ್ಲಿ\s*ನೋವು|ಉಸಿರಾಡಲು\s*ಆಗುತ್ತಿಲ್ಲ|ನಾನು\s*ಬಿದ್ದೆ|necesito\s+ayuda|auxilio|me\s+ca[ií]|dolor\s+(?:de|en\s+el)\s+pecho|no\s+puedo\s+respirar|ambulancia|maread[oa]/i;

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
  kn: tok("ಇಲ್ಲ|ಅಲ್ಲ|illa|alla"),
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
 * NOTE for native review: the Hindi lines are drafts. Check register and word order.
 * Each language list is matched together with the English list. A negation always wins.
 */
const FINE_EN = /\bi\s*(?:'m|\s+am)\s+(?:fine|ok|okay|alright|all\s+right|good)\b|\ball\s+good\b|\byes\b.*\bfine\b/;
const FINE: Record<Lang, RegExp> = {
  en: FINE_EN,
  hi: /ठीक\s*(?:हूँ|हूं|हैं)|(?:theek|thik)\s*(?:hoon|hun|hu|hain)/,
  kn: /ಚೆನ್ನಾಗಿದ್ದೇನೆ|ಆರಾಮಾಗಿದ್ದೇನೆ|chennagiddene/,
  es: /estoy\s+bien|todo\s+bien|muy\s+bien|s[ií],?\s*estoy/,
};
const NOT_FINE: Record<Lang, RegExp> = {
  en: /(?:\bnot|n't|\bnever)\s+(?:\w+\s+){0,2}?(?:fine|ok|okay|alright|all\s+right|good|well)\b/,
  hi: /ठीक\s*(?:नहीं|नही)|(?:नहीं|नही)\s+(?:\S+\s+)?ठीक|(?:theek|thik)\s*nahi|nahi\s+(?:\w+\s+)?(?:theek|thik)/,
  kn: /ಚೆನ್ನಾಗಿಲ್ಲ|chennagilla/,
  es: /\bno\s+(?:\S+\s+){0,2}?bien|\bmal\b/,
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
