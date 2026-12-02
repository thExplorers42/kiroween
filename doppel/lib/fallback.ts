// Deterministic drafts "in your voice" when no model is reachable.
// Skeleton reply per intent, restyled with the person's own numbers and phrases.

import type { StyleProfile, TwinBrief } from "./types.ts";
import { lexicalScore } from "./retrieve.ts";

type Intent = "open" | "thanks" | "sad" | "news" | "invite" | "greeting" | "yesno" | "question" | "generic";

// Optional short lead-in that does not change the question ("ok so", "hey,", "be honest,").
const LEADIN = "(?:(?:ok|okay|so|hey|yo|ooh|wait|quick question|be honest|honestly|tell me|ngl|but|and|also)[,:]?\\s+){0,3}";
const SECOND_PERSON = /\b(you|your|yours|you're|you've|you'd|you'll|u|ur)\b/;

// A personal or open-ended question addressed to the person ("describe your perfect sunday").
function isOpenQuestion(t: string): boolean {
  if (new RegExp(`^${LEADIN}(describe|rate|tell me about)\\b`).test(t)) return true;
  if (!SECOND_PERSON.test(t)) return false;
  return (
    new RegExp(`^${LEADIN}(what|which|who|where|when|how)\\b`).test(t) ||
    new RegExp(`^${LEADIN}your\\s+\\S+`).test(t) ||
    /^if you (could|had|were)\b/.test(t) ||
    /,\s*(what|which|who|where)\??$/.test(t)
  );
}

function proposesJointPlan(t: string): boolean {
  return (
    /\b(wanna|want to|down to|down for|let's|lets|come over|join us|hang out|are (you|u) around|you free|free (tonight|tomorrow|later|this))\b/.test(t) ||
    /\b(we|us|our)\b/.test(t)
  );
}

// Lowest lexicalScore(incoming, example.text) at which an example counts as an answer to an open question.
// Calibrated on Mara's seed corpus: question words ("what", "did", "time") alone push unrelated examples up to
// 0.43 against FRIEND_QUESTIONS and SOLO_ROUNDS, while real topical overlap scores 0.51 to 0.82. 0.45 is the
// same bar as context reuse, leaves a 0.02 margin over the noise, and reuses nothing unrelated for Mara.
const OPEN_REUSE_MIN = 0.45;

function classify(raw: string): Intent {
  const t = raw.toLowerCase().trim();
  const q = t.includes("?");
  if (/\b(thanks|thank you|thx|ty|tysm|appreciate it|appreciate you)\b/.test(t)) return "thanks";
  if (isOpenQuestion(t) && !proposesJointPlan(t)) return "open";
  if (
    /\b(sad|miss (you|u|him|her|them)|tired|exhausted|stressed|anxious|upset|crying|cried|rough|bad day|awful|terrible|sick|broke up|breakup|lonely|depressed|died|passed away|lost my|hurts|hate my|worst)\b/.test(
      t,
    )
  )
    return "sad";
  if (
    /\b(wanna|want to|down to|down for|free (tonight|tomorrow|later|this|on)|dinner|drinks|lunch|coffee|brunch|come over|join us|hang out|hangout|plans|are (you|u) around|this weekend|tonight|movie night|party)\b/.test(
      t,
    ) &&
    (q || /\b(let's|lets|wanna|come)\b/.test(t))
  )
    return "invite";
  if (/\b(guess what|got the job|engaged|promoted|promotion|passed|we did it|finally|news|i got|got in|accepted|won)\b/.test(t) || /!{2,}/.test(t))
    return "news";
  if (/^(hi+|hey+|hello|yo+|sup|hiya|good morning|morning|gm|heyy+)\b/.test(t) && t.split(/\s+/).length <= 5)
    return "greeting";
  if (q && /^(are|is|do|does|did|can|could|will|would|have|has|should|shall|were|was|u|you|r u|ru)\b/.test(t))
    return "yesno";
  if (q) return "question";
  return "generic";
}

// Clauses, kept in order until the reply is near the person's usual length.
const BANK: Record<Intent, string[][]> = {
  open: [
    ["Honestly", "it depends on the day"],
    ["Hmm hard one", "give me a sec"],
    ["Ok I don't know", "ask me again later"],
    ["Honestly I'd have to think", "too many options"],
    ["Ooh good one", "let me think"],
    ["Hmm", "I'd say it changes a lot"],
    ["Not sure honestly", "I need a minute"],
    ["Wait", "that's a hard one"],
  ],
  yesno: [
    ["Yes", "I think so"],
    ["Yeah for sure", "why?"],
    ["Hmm maybe", "let me check and get back to you"],
    ["Honestly no", "not this time"],
    ["I don't know yet", "I'll tell you later"],
    ["Probably yes", "I'm {adv} sure"],
  ],
  invite: [
    ["Yes I'm in", "what time?"],
    ["Ooh I'd love to", "where are we going?"],
    ["I'm {adv} down", "send me the details"],
    ["Can't tonight", "I'm so tired", "another day?"],
    ["Maybe", "let me see how I feel later"],
    ["Going to try to make it", "I'll text you"],
  ],
  sad: [
    ["Oh no", "I'm so sorry", "do you want to talk?"],
    ["That's {adv} awful", "I'm here for you"],
    ["Sending you so much love", "call me if you want"],
    ["Ugh I'm sorry", "want me to come over?"],
    ["That sucks", "you don't deserve that"],
  ],
  news: [
    ["Wait what", "that's {adv} amazing"],
    ["No way", "congrats!!"],
    ["Omg", "I'm so happy for you"],
    ["Stop that's huge", "tell me everything"],
    ["Yay", "you deserve it so much"],
  ],
  thanks: [
    ["Of course", "any time"],
    ["No worries at all"],
    ["Happy to help", "seriously"],
    ["Always", "you'd do the same for me"],
  ],
  greeting: [
    ["Hey", "how are you?"],
    ["Hiii", "what's up?"],
    ["Hey you", "what are you up to?"],
    ["Hello", "how's your day going?"],
  ],
  question: [
    ["Good question", "I'm not sure"],
    ["Honestly I don't know", "what do you think?"],
    ["Let me think about it", "I'll tell you later"],
    ["Hmm", "depends on the day"],
  ],
  generic: [
    ["Okay", "sounds good"],
    ["Wait really?"],
    ["Haha that's {adv} funny"],
    ["Yeah I get that"],
    ["Fair enough", "we'll see"],
    ["Oh nice", "tell me more"],
  ],
};

export type Topic =
  | "rating" | "names" | "skill" | "texting" | "laugh" | "cry" | "ruined" | "avoiding" | "habit"
  | "mind" | "opinion" | "gift" | "music" | "film" | "food" | "sleep" | "work" | "place" | "plans"
  | "recent" | "catchall";

// First match wins, most specific first ("rate my pasta" is a rating, not food).
const TOPIC_RULES: [Topic, RegExp][] = [
  ["rating", /\brate\b|out of (10|ten)|,\s*honestly\??$/],
  ["names", /\bname (a|an|your|my|the)\b|\bwould you (name|call)\b/],
  ["skill", /\b(good at|talent|skill|party trick|superpower)\b/],
  ["texting", /\b(texted|messaged|text first|last person|group chat)\b/],
  ["laugh", /\b(laugh|laughed|funniest|funny|giggle)\b/],
  ["cry", /\b(cry|cried|crying|tears)\b/],
  ["ruined", /\b(ruin|ruined|ruins|spoiled|bad day|worst part of)\b/],
  ["avoiding", /\b(avoid|avoiding|putting off|procrastinat\w*)\b/],
  ["habit", /\b(toxic trait|annoying|habit|red flag|guilty of)\b/],
  ["mind", /\b(change|changed) (your|my) mind\b/],
  ["opinion", /\b(hot take|hottest take|hill|die on|unpopular|overrated|underrated)\b/],
  ["gift", /\b(gift|present|useless|throw away|own|bought|owned|souvenir)\b/],
  ["music", /\b(song|songs|karaoke|music|album|band|playlist|sing|singing|gig|concert)\b/],
  ["film", /\b(film|films|movie|movies|show|shows|series|telly|binge|watch|watching)\b/],
  ["food", /\b(eat|ate|meal|dinner|lunch|breakfast|brunch|food|cook|cooking|snack|takeaway|coffee|tea|drink|pizza|pasta|hungry|fridge)\b/],
  ["sleep", /\b(bed|bedtime|sleep|slept|asleep|wake up|woke up|nap|up late|go to bed)\b/],
  ["work", /\b(job|jobs|work|career|boss|office|colleague|colleagues|employed)\b/],
  ["place", /\b(live|travel|holiday|trip|flight|plane|ticket|country|city|abroad|move to|visit)\b|where would/],
  ["plans", /\b(weekend|sunday|saturday|tonight|tomorrow|day off|plans|perfect day)\b|doing later/],
  ["recent", /\b(this week|this month|lately|recently|yesterday|today|best thing that happened)\b/],
];

export function topicOf(q: string): Topic {
  const t = q.toLowerCase();
  for (const [topic, re] of TOPIC_RULES) if (re.test(t)) return topic;
  return "catchall";
}

// Open questions get a concrete answer first (the first clause), then a bit of colour.
// Same shape as BANK so assemble() and restyle() work unchanged.
const OPEN_TOPICS: Record<Topic, string[][]> = {
  food: [
    ["Cheese on toast", "again, no regrets"],
    ["Chicken nuggets and chips", "I'm 25, not 5, allegedly"],
    ["Pasta with the jar sauce", "chef's kiss"],
    ["A jacket potato", "the size of my head"],
    ["Bacon sandwich", "brown sauce, obviously"],
    ["Cereal at 9pm", "dinner of champions"],
    ["Leftover curry", "it's better the second day"],
  ],
  film: [
    ["Shrek 2", "I won't be taking questions"],
    ["Paddington 2", "it's just perfect"],
    ["Mamma Mia", "I know every word"],
    ["The Lord of the Rings extended editions", "yes, all of them"],
    ["Toy Story", "gets me every time"],
    ["Love Actually", "in July, don't judge me"],
    ["Bake Off", "technically not a film but it's what I put on"],
  ],
  music: [
    ["Mr Brightside", "obviously"],
    ["Dancing Queen", "I won't be taking criticism"],
    ["Wonderwall", "badly and very loudly"],
    ["Bohemian Rhapsody", "all the parts, I'll do the high bit"],
    ["Sweet Caroline", "the bah bah bahs are mandatory"],
    ["Don't Stop Believin'", "everyone joins in, it's the law"],
    ["Livin' on a Prayer", "I get a bit emotional at the key change"],
  ],
  place: [
    ["Somewhere by the sea", "with a chippy nearby"],
    ["Lisbon", "pastries and little trams"],
    ["Iceland", "the country, not the shop"],
    ["Japan", "for the vending machines alone"],
    ["Scotland", "a cabin and no signal"],
    ["Portugal", "for the pastries, mostly"],
    ["Greece", "I just want it to be warm"],
  ],
  plans: [
    ["Lie in till 11", "full English, back to bed"],
    ["Pub roast", "then a nap on the sofa"],
    ["Sofa, blanket, a film I've seen ten times"],
    ["Long walk, big lunch", "asleep by 9"],
    ["Takeaway and a documentary about bees"],
    ["Nothing", "and I'm protecting it fiercely"],
    ["Washing, then pasta and bad telly"],
  ],
  avoiding: [
    ["The washing up", "it's got its own ecosystem now"],
    ["Replying to the group chat", "there's 94 messages about a bin"],
    ["Booking the dentist", "since March"],
    ["My inbox", "it's getting aggressive"],
    ["Hoovering", "the crumbs and I have an understanding"],
    ["Ringing the bank", "I'd rather eat a lemon"],
    ["Folding the laundry", "it's more of a pile now"],
  ],
  habit: [
    ["Saying I'm five minutes away", "while still in my socks"],
    ["Leaving my tea till it's cold", "then making another"],
    ["Replying in my head", "and thinking I've sent it"],
    ["Opening the fridge", "like something new will be in there"],
    ["Setting seven alarms", "and ignoring six of them"],
    ["Starting a new hobby", "buying all the kit, quitting by Thursday"],
    ["Leaving emails till they get a bit threatening"],
  ],
  texting: [
    ["My mum", "asking if I'd eaten"],
    ["The group chat", "something about a bin"],
    ["My best mate", "a photo of a dog that looks like a bread roll"],
    ["My sister", "about whose turn it is to call nan"],
    ["My housemate", "to say we're out of milk"],
    ["The pizza place", "to be fair that counts"],
  ],
  sleep: [
    ["Half one", "I said just one more episode"],
    ["Like 2am", "scrolling about nothing"],
    ["About midnight", "which is early for me"],
    ["Gone 1", "mostly looking at my phone in the dark"],
    ["Quarter to 12", "very proud of myself"],
    ["Embarrassingly early", "I was out by 10"],
  ],
  work: [
    ["Paper round", "lasted a month"],
    ["Working in a chippy", "smelled of vinegar for a year"],
    ["Stacking shelves at the supermarket", "the 5am starts"],
    ["Waiting tables at a pub", "dropped a whole tray on day two"],
    ["Cinema usher", "so much popcorn"],
    ["Call centre", "never again"],
  ],
  gift: [
    ["A fondue set", "never used it, can't get rid of it"],
    ["A novelty mug", "it says World's Okayest Cousin"],
    ["A bread maker", "used it twice"],
    ["Socks with cheese on them", "from my nan"],
    ["A singing fish on a plaque", "it's still on the wall"],
    ["A foot spa", "I don't know who thought I needed it"],
    ["A motivational desk calendar", "it's on March and it's October"],
  ],
  laugh: [
    ["A video of a dog failing to get on a sofa", "I had to pause it"],
    ["My nan's voicemail", "she described her whole shopping trip to the beep"],
    ["A toddler narrating a pigeon on the bus", "he was so serious"],
    ["A seagull stealing a whole pasty", "from a man mid-bite"],
    ["My housemate walking into the glass door", "she's fine, we've all agreed"],
    ["A meme about bin day", "it's too real"],
  ],
  cry: [
    ["An advert with a dog waiting for its owner", "I was on the bus"],
    ["The end of Toy Story 3", "again"],
    ["My mate's wedding speech", "I'm not made of stone"],
    ["Peeling onions", "does that count"],
    ["A clip of a dad lifting his kid onto his shoulders", "that's it, I'm done"],
    ["A supermarket Christmas advert", "in October, yes I know"],
  ],
  ruined: [
    ["The bus going past as I got to the stop", "watched it go"],
    ["Dropping toast butter side down", "on a clean floor"],
    ["No milk for my tea", "and it was 7am"],
    ["Stepping in a puddle", "with a hole in my shoe"],
    ["Phone at 1%", "on the way home"],
    ["Someone eating my labelled yoghurt", "it had a label"],
    ["The wifi dropping mid-episode", "at the good bit"],
  ],
  opinion: [
    ["Pineapple on pizza is fine", "come at me"],
    ["Crisps beat chocolate", "I'll die on that"],
    ["Soup isn't a meal", "it's a warm drink with ideas"],
    ["Cold pizza beats hot pizza", "fight me"],
    ["Christmas starting in October", "I'm into it"],
    ["Tea bags out first", "leaving them in is a crime"],
  ],
  mind: [
    ["Olives", "turns out I like them now"],
    ["Running", "I hate it less, which isn't the same as liking it"],
    ["Mornings", "7am walks aren't terrible"],
    ["Mushrooms", "who knew"],
    ["Podcasts", "I'm now one of those people"],
    ["Sparkling water", "fine, it's good"],
  ],
  names: [
    ["Boaty McBoatface", "obviously, the people have spoken"],
    ["Ship Happens", "no notes"],
    ["Knot Working", "I'd be so proud"],
    ["Floaty McFloatface", "the sequel"],
    ["Nugget", "works for boats and pets"],
    ["The Soggy Biscuit", "it's accurate"],
  ],
  skill: [
    ["Parallel parking", "first go, every time, it's unnerving"],
    ["Guessing how a film ends in the first ten minutes", "very annoying to watch with"],
    ["Packing a suitcase", "I can fit a week in a rucksack"],
    ["Remembering every song lyric from 2008", "can't remember my PIN"],
    ["Wrapping presents", "crisp corners and all"],
    ["Making a proper cup of tea", "it's a gift"],
  ],
  rating: [
    ["Easy 8", "I'd say 9 but I don't want it going to your head"],
    ["A 7", "and that's me being nice"],
    ["Honestly a 9", "suits you"],
    ["8 out of 10", "bold choice, I respect it"],
    ["Seven and a half", "the half is for effort"],
    ["10, no notes", "stop fishing"],
  ],
  recent: [
    ["Found a fiver in a coat", "peak week"],
    ["The bus turned up early", "I didn't know what to do with myself"],
    ["Got the last doughnut", "no regrets"],
    ["Sat in the sun for ten minutes", "felt like a holiday"],
    ["A parcel turned up", "that I'd forgotten I ordered"],
    ["Left work early", "and nobody noticed"],
  ],
  catchall: [
    ["Probably the obvious one", "I'm not complicated"],
    ["The first thing you'd guess", "I'm predictable"],
    ["The usual", "no plot twist here"],
    ["Whatever's easiest", "I'm lazy like that"],
    ["Option one", "I'm not here to surprise anyone"],
    ["Whatever you'd pick", "we have the same taste"],
  ],
};

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INTERJECTIONS = new Set(
  "ok okay okk k kk wait omg yeah yea ya yes no nah oh ah aw aww ugh hmm honestly ngl tbh literally so well also yo hey sure bro dude babe girl damn wow ooh oop lowkey fr idk".split(
    " ",
  ),
);
const YES_NO = new Set("yeah yea ya yes no nah".split(" "));
const ADVERBS = /^(?:\w+ly|lowkey|highkey|deadass|fr|so|super|kinda)$/;

function has(p: StyleProfile, term: string): boolean {
  return p.shorthand.some((s) => s.term === term);
}

function words(s: string): number {
  return (s.match(/[\p{L}\p{N}']+/gu) ?? []).length;
}

function assemble(clauses: string[], target: number): string {
  let out = "";
  let n = 0;
  for (const c of clauses) {
    if (out && n >= target * 0.85) break;
    if (out) out += /[?!.]$/.test(out) ? " " : ". ";
    out += c;
    n += words(c);
  }
  return /[?!.]$/.test(out) ? out : out + ".";
}

function restyle(text: string, p: StyleProfile, intent: Intent, rng: () => number, concrete = false): string {
  let s = text;

  // intensifier slot
  const adv = p.signatureWords.find((w) => ADVERBS.test(w.term))?.term ?? "so";
  s = s.replace(/\{adv\}/g, adv);

  // shorthand swaps
  const yesWord = ["yeah", "yea", "ya", "yep", "yup"].find((w) => has(p, w));
  const swaps: [RegExp, string, boolean][] = [
    [/\bI don't know\b/gi, "idk", has(p, "idk")],
    [/\bgoing to\b/gi, "gonna", has(p, "gonna")],
    [/\bwant to\b/gi, "wanna", has(p, "wanna")],
    [/\bright now\b/gi, "rn", has(p, "rn")],
    [/\bplease\b/gi, has(p, "plz") ? "plz" : "pls", has(p, "pls") || has(p, "plz")],
    [/\bthanks\b/gi, "thx", has(p, "thx")],
    [/\bbecause\b/gi, has(p, "cuz") ? "cuz" : "bc", has(p, "bc") || has(p, "cuz")],
    [/\bkind of\b/gi, "kinda", has(p, "kinda")],
    [/\babout\b/gi, "abt", has(p, "abt")],
    [/\bsomething\b/gi, "smth", has(p, "smth")],
    [/\bOmg\b/g, "omg", has(p, "omg")],
    [/\b(your|you're)\b/gi, "ur", has(p, "ur")],
    [/\byou\b/gi, "u", has(p, "u")],
    [/\bOkay\b/gi, has(p, "k") && !has(p, "ok") ? "k" : "ok", has(p, "ok") || has(p, "k")],
    [/\b(Yeah|Yes)\b/g, yesWord ? yesWord[0].toUpperCase() + yesWord.slice(1) : "$1", !!yesWord],
    [/\b(Honestly) no\b/g, "Nah", has(p, "nah")],
  ];
  for (const [re, to, on] of swaps) if (on) s = s.replace(re, to);

  // laugh
  const laugh = p.laughs[0]?.term;
  const laughRate = Math.min(0.85, p.laughs.reduce((a, l) => a + l.count, 0) / Math.max(1, p.sampleCount));
  if (laugh) s = s.replace(/\bhaha\b/gi, laugh);
  else s = s.replace(/\bhaha\s*/gi, "");
  if (laugh && intent !== "sad" && !s.toLowerCase().includes(laugh) && rng() < laughRate * 0.8) {
    s = rng() < 0.5 ? `${laugh} ${s}` : s.replace(/[.]?$/, "") + ` ${laugh}`;
  }

  // opener
  // A concrete answer never opens with a yes/no word ("no bacon sandwich" reads as a refusal).
  const openers = p.openers
    .map((o) => o.term)
    .filter((o) => (INTERJECTIONS.has(o) || p.laughs.some((l) => l.term === o)) && !(concrete && YES_NO.has(o)));
  if (openers.length && intent !== "sad" && rng() < 0.3) {
    const o = openers[Math.floor(rng() * Math.min(3, openers.length))];
    if (!s.toLowerCase().startsWith(o)) s = `${o} ${s[0].toLowerCase()}${s.slice(1)}`;
  }

  // signature phrase, occasionally, as a closing clause
  const phrase = p.signaturePhrases.find((x) => x.count >= 3)?.term;
  if (phrase && (intent === "generic" || intent === "news") && rng() < 0.15 && !s.toLowerCase().includes(phrase)) {
    s = s.replace(/[.]?$/, "") + `, ${phrase}`;
  }

  // stretched letters
  if (p.stretchRate > 0.02 && rng() < Math.min(0.6, p.stretchRate * 7)) {
    s = s.replace(/\b(so|no|yes|omg|love|yay|oh|ugh|ok|hi|hey|wait|stop|okay)\b/i, (w) => w + w[w.length - 1].repeat(2));
  }

  // punctuation
  if (p.exclaimRate < 0.08) s = s.replace(/!+/g, "");
  else if (p.exclaimRate > 0.4 && intent !== "sad" && !s.includes("!")) s = s.replace(/[.]?$/, "!");
  if (p.questionRate < 0.05) s = s.replace(/\?+/g, "");
  if (p.periodEndRate < 0.3) s = s.replace(/\.(\s+)/g, (_m, sp: string) => (rng() < 0.5 ? "\n" : sp.length ? " " : ""));
  if (rng() >= p.periodEndRate) s = s.replace(/\.\s*$/, "");
  if (p.ellipsisRate > 0.25 && rng() < p.ellipsisRate) s = s.replace(/[.]?$/, "...");

  // emoji
  if (p.topEmoji.length && rng() < p.emojiRate) {
    const e = p.topEmoji[Math.floor(rng() * Math.min(3, p.topEmoji.length))].term;
    s = s.trimEnd() + " " + e;
  }

  // casing
  if (p.lowercaseRate > 0.6) s = s.toLowerCase();
  else if (p.lowercaseIRate > 0.6) s = s.replace(/\bI\b/g, "i");

  return s
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\s+([,?!])/g, "$1")
    .trim();
}

/** Reply intents that read as a dodge when the message is a game question someone must answer. */
const NOT_AN_ANSWER: Intent[] = ["generic", "question", "greeting", "news", "thanks"];

/**
 * `kind: "answer"` is the game: a friend asked a question and the twin must answer it, so anything that is not
 * a yes/no, invite or sad message is treated as an open question and gets a concrete answer.
 */
export function fallbackDrafts(brief: TwinBrief, incoming: string, n: number, kind: "reply" | "answer" = "reply"): string[] {
  const p = brief.profile;
  const raw = classify(incoming);
  const intent: Intent = kind === "answer" && NOT_AN_ANSWER.includes(raw) ? "open" : raw;
  const rng = mulberry32(fnv(incoming.trim().toLowerCase() + "\u0000" + brief.name));
  const target = Math.max(2, Math.min(25, p.avgWords || 7));
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (t: string) => {
    const key = t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (!t || seen.has(key) || out.length >= n) return;
    seen.add(key);
    out.push(t);
  };

  // "Something you actually said": a past reply whose context is close to this message.
  const reuse = brief.examples
    .filter((e) => e.context && e.text.length <= 240)
    .map((e) => ({ e, s: lexicalScore(incoming, e.context!) }))
    .filter((x) => x.s >= 0.45)
    .sort((a, b) => b.s - a.s);
  if (reuse.length) push(reuse[0].e.text.trim());

  // Open question: the closest thing the person already said about it, verbatim.
  if (intent === "open") {
    const own = brief.examples
      .filter((e) => e.text.length <= 240)
      .map((e) => ({ e, s: lexicalScore(incoming, e.text) }))
      .filter((x) => x.s >= OPEN_REUSE_MIN)
      .sort((a, b) => b.s - a.s || (a.e.text < b.e.text ? -1 : a.e.text > b.e.text ? 1 : 0));
    if (own.length) push(own[0].e.text.trim());
  }

  // Open questions: a concrete topic answer first, hedges only after.
  const banks =
    intent === "open" ? [OPEN_TOPICS[topicOf(incoming)], BANK.open] : [BANK[intent], ...(intent === "generic" ? [] : [BANK.generic])];
  const start = Math.floor(rng() * banks[0].length);
  let tries = 0;
  for (const bank of banks) {
    for (let i = 0; i < bank.length && out.length < n; i++) {
      const sk = bank[(start + i) % bank.length];
      push(restyle(assemble(sk, target), p, intent, rng, intent === "open" && bank === banks[0]));
      tries++;
    }
  }
  // Pathological n: vary the restyle until distinct.
  while (out.length < n && tries < 200) {
    const bank = banks[tries % banks.length];
    const sk = bank[Math.floor(rng() * bank.length)];
    push(restyle(assemble(sk, target + (tries % 7)), p, intent, rng, intent === "open" && bank === banks[0]));
    tries++;
  }
  return out;
}

export function fallbackVoiceNotes(profile: StyleProfile, name: string): string {
  const p = profile;
  if (!p.sampleCount) return "Not enough writing yet to describe a voice.";
  const who = name.trim() || "They";
  const s: string[] = [];

  const casing =
    p.lowercaseRate > 0.7
      ? "writes almost entirely in lowercase"
      : p.lowercaseRate > 0.35
        ? "mixes lowercase with normal capitals"
        : "uses normal capitalisation";
  const period =
    p.periodEndRate < 0.15
      ? "rarely ends with a full stop"
      : p.periodEndRate > 0.5
        ? "usually ends with a full stop"
        : "sometimes ends with a full stop";
  s.push(`${who} ${casing} and ${period}.`);

  const avg = Math.round(p.avgWords);
  const len =
    p.avgWords < 9
      ? `Short bursts, about ${avg} words`
      : p.avgWords < 20
        ? `Medium-length messages, about ${avg} words`
        : `Long messages, about ${avg} words`;
  const extras: string[] = [];
  if (p.exclaimRate > 0.3) extras.push("lots of exclamation marks");
  if (p.questionRate > 0.35) extras.push("asks a lot of questions");
  if (p.ellipsisRate > 0.2) extras.push("trails off with ...");
  if (p.stretchRate > 0.02) extras.push("stretches words");
  s.push(`${len}${extras.length ? ", " + extras.join(", ") : ""}.`);

  const bits: string[] = [];
  if (p.laughs[0]) bits.push(`laughs with '${p.laughs[0].term}'`);
  const lean = [
    ...p.topEmoji.slice(0, 2).map((e) => e.term),
    ...p.signatureWords.slice(0, 2).map((w) => `'${w.term}'`),
  ];
  if (lean.length) bits.push(`leans on ${lean.slice(0, -1).join(", ")}${lean.length > 1 ? " and " : ""}${lean[lean.length - 1]}`);
  const sh = p.shorthand.filter((x) => x.count >= 2 && !["ok", "yeah", "okay"].includes(x.term)).slice(0, 3);
  if (sh.length) bits.push(`shorthand like ${sh.map((x) => `'${x.term}'`).join(", ")}`);
  if (bits.length) {
    const t = bits.join(", ");
    s.push(t[0].toUpperCase() + t.slice(1) + ".");
  }
  return s.join(" ");
}
