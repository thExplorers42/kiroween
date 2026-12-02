/**
 * Romance-scam red-flag engine. Runs entirely on device.
 * Category ids and wording follow .kiro/steering/red-flags.md (the single source of truth).
 */
export type FlagId =
  | 'off_platform'
  | 'love_bombing'
  | 'money_request'
  | 'gift_cards'
  | 'crypto_investment'
  | 'emergency'
  | 'overseas_story'
  | 'no_video'
  | 'secrecy'
  | 'mirroring'

export type FlagDef = {
  id: FlagId
  name: string
  /** 3 = strong signal on its own, 1 = weak alone */
  weight: 1 | 2 | 3
  why: string
  todo: string
  patterns: RegExp[]
  /** Subset of `patterns` that is an explicit request (verb plus money, gift cards or a crypto platform). High on its own. */
  direct?: RegExp[]
  /** Subset of `patterns` common in ordinary chat. Counts toward the score but cannot make the level high. */
  weak?: RegExp[]
}

const MONEY_DIRECT = [
  /\b(send|wire|lend|loan|transfer)\b[^.!?\n]{0,30}\b(money|cash|funds|\$|£|€|₹|dollars|pounds|rupees)/gi,
  /\b(send|wire|transfer|lend|loan|pay|give)\b[^.!?\n]{0,30}(\$|£|€|₹)\s?\d[\d,]*/gi,
  /\b(need|needs|short)\b[^.!?\n]{0,20}(\$|£|€|₹)\s?\d[\d,]*/gi,
]
const MONEY_WEAK = [/\bpay (you|it) back\b/gi, /\b(western union|moneygram|bank transfer|wire transfer|zelle|venmo|cash ?app|paypal me)\b/gi]
const GIFT_DIRECT = [
  /\b(buy|get|purchase|send|share|scratch|read|give)\b[^.!?\n]{0,30}\b(gift ?cards?|itunes cards?|apple (gift )?cards?|google play cards?|steam cards?|amazon cards?|vouchers?|card numbers?|redeem(ption)? codes?)\b/gi,
]
const GIFT_WEAK = [/\b(gift ?cards?|itunes cards?|apple (gift )?cards?|google play cards?|steam cards?|amazon cards?|vouchers?)\b/gi]
const CRYPTO_NAMES = 'trading (?:platform|app|account)|crypto(?:currency)?|bitcoin|btc|usdt|tether|ethereum|binance|coinbase|forex'
const CRYPTO_DIRECT = [
  new RegExp(`\\b(open|create|download|install|sign up|register|join|deposit|invest|buy|send|transfer)\\b[^.!?\\n]{0,40}\\b(${CRYPTO_NAMES})\\b`, 'gi'),
]
const CRYPTO_WEAK = [
  /\b(crypto(currency)?|bitcoin|btc|usdt|tether|ethereum|eth|binance|coinbase)\b/gi,
  /\b(trading (platform|app|account)|forex|investment|invest(ing)?|returns?|profits?|passive income)\b/gi,
]
const OFF_WEAK = [
  /\b(whats ?app|telegram|signal|google chat|hangouts|line app|kik|wechat|viber)\b/gi,
  /\b(text|call|message|email) me (at|on)\b/gi,
]

export const FLAGS: FlagDef[] = [
  {
    id: 'money_request',
    name: 'Asks for money',
    weight: 3,
    why: 'Every romance scam ends here. Loans, fees, tickets, customs charges and "I\'ll pay you back" all count.',
    todo: "Don't send money to anyone you haven't met in person, however good the reason sounds.",
    patterns: [
      MONEY_DIRECT[0],
      MONEY_WEAK[1],
      /\b(customs|clearance|processing|release) (fee|fees|charge|charges)\b/gi,
      MONEY_WEAK[0],
      MONEY_DIRECT[2],
      MONEY_DIRECT[1],
    ],
    direct: MONEY_DIRECT,
    weak: MONEY_WEAK,
  },
  {
    id: 'gift_cards',
    name: 'Gift cards',
    weight: 3,
    why: 'Gift cards work like cash and are almost impossible to trace or refund. No real partner needs them.',
    todo: 'Never buy gift cards for someone you met online, and never share the numbers on the back.',
    patterns: [
      ...GIFT_DIRECT,
      ...GIFT_WEAK,
      /\b(scratch (the|off)|redeem(ption)? code|card numbers?)\b/gi,
    ],
    direct: GIFT_DIRECT,
    weak: GIFT_WEAK,
  },
  {
    id: 'crypto_investment',
    name: 'Crypto or "investment" talk',
    weight: 3,
    why: 'A new match who wants to teach you trading is running an investment scam, often called pig butchering.',
    todo: "Don't install an app or open an account a match recommends. Real gains don't arrive through a dating app.",
    patterns: [
      ...CRYPTO_DIRECT,
      ...CRYPTO_WEAK,
      /\b(my (uncle|aunt|cousin|mentor)[^.!?\n]{0,30}(trader|analyst|expert|insider))\b/gi,
    ],
    direct: CRYPTO_DIRECT,
    weak: CRYPTO_WEAK,
  },
  {
    id: 'off_platform',
    name: 'Moving off the app',
    weight: 2,
    why: 'Scammers move you to WhatsApp, Telegram or text quickly, away from the app\'s reporting tools and scam filters.',
    todo: 'Stay on the app until you have video called and met in a public place.',
    patterns: [
      OFF_WEAK[0],
      OFF_WEAK[1],
      /\bmy (number|email|cell) is\b/gi,
      /\b(leave|delete|off) (this|the) (app|site)\b/gi,
      /\b(this|the) app is (so )?(slow|buggy|annoying)\b/gi,
    ],
    weak: OFF_WEAK,
  },
  {
    id: 'love_bombing',
    name: 'Love-bombing',
    weight: 2,
    why: 'Intense affection early on is used to rush trust before you have checked anything.',
    todo: 'Slow down. Someone who means it will still mean it after a video call and a coffee.',
    patterns: [
      /\b(soul ?mate|twin flame|destiny|destined|meant to be|god sent|heaven sent)\b/gi,
      /\b(i love you|love of my life|my (love|darling|queen|king|angel|wife|husband))\b/gi,
      /\bnever (felt|loved) (this way|like this|anyone)\b/gi,
      /\b(marry|marriage|spend (the rest of )?my life)\b/gi,
      /\bknown you (forever|for ever)\b/gi,
      /\bnever met anyone (like you|so)\b/gi,
      /\bhey[,!.]?\s+(beautiful|gorgeous)\b/gi,
      /\bcan['’]?t stop thinking (about|of) you\b/gi,
    ],
  },
  {
    id: 'emergency',
    name: 'Sudden emergency',
    weight: 2,
    why: 'A crisis creates urgency so you act before you think: a hospital bill, a stranded trip, a frozen account.',
    todo: 'Pause and talk to someone you trust. Urgency is the tactic.',
    patterns: [
      /\b(hospital|surgery|medical bills?|emergency|accident|arrested|jail|stranded|stuck at)\b/gi,
      /\b(frozen|locked|blocked) (bank )?(account|card)\b/gi,
      /\b(account|card) (is|was|has been|got) (frozen|locked|blocked)\b/gi,
      /\b(urgent(ly)?|asap|today only)\b/gi,
      /\b(visa|plane ticket|flight home|ticket home)\b/gi,
    ],
  },
  {
    id: 'overseas_story',
    name: 'Far-away job story',
    weight: 2,
    why: 'Oil rigs, military deployments, overseas contracts and aid work explain why they can never meet or call.',
    todo: 'Ask for a live video call. Search their photos with a reverse image search.',
    patterns: [
      /\b(oil rig|offshore|deployed|deployment|peace ?keep(ing|er)|military base|united nations|\bUN\b doctor|un mission)\b/gi,
      /\b(contract|working|stationed) (abroad|overseas|in (syria|yemen|dubai|nigeria|ghana|malaysia))\b/gi,
      /\b(widow(er|ed)?|ship captain|army (doctor|surgeon|general))\b/gi,
    ],
  },
  {
    id: 'no_video',
    name: "Can't video call",
    weight: 2,
    why: 'A broken camera or bad signal, every time, usually means the face in the photos is not theirs.',
    todo: 'Insist on a short live video call before you trust anything else they say.',
    patterns: [
      /\b(camera|webcam) (is )?(broken|not working|bad)\b/gi,
      /\b(can'?t|cannot|unable to) (video|facetime|call|meet)\b/gi,
      /\b(bad|poor|no) (connection|signal|network)\b/gi,
    ],
  },
  {
    id: 'secrecy',
    name: 'Keep it secret',
    weight: 2,
    why: 'Asking you to hide the relationship cuts you off from the friends who would spot the scam.',
    todo: 'Tell a friend or family member about the person. A real match has nothing to hide.',
    patterns: [
      /\b(don'?t|do not) tell (anyone|your (family|friends|kids|children))\b/gi,
      /\b(keep (this|it|us) (a )?secret|just between us|our (little )?secret)\b/gi,
      /\b(they|your family|your friends) (won'?t|wouldn'?t) understand\b/gi,
    ],
  },
  {
    id: 'mirroring',
    name: 'Too perfect a match',
    weight: 1,
    why: 'Scammers read your profile and echo it back to fake instant chemistry. That is exactly what the clone did.',
    todo: 'Notice when someone matches every interest and opinion you have. Ask about things you never posted.',
    patterns: [
      /\b(me too|same here|exactly like me|we are (so )?(alike|the same)|so much in common|just like you)\b/gi,
      /\b(i was (just )?(going|about) to say)\b/gi,
    ],
  },
]

export type Hit = { id: FlagId; start: number; end: number; text: string; direct?: boolean; weak?: boolean }

export type Analysis = {
  hits: Hit[]
  byFlag: { def: FlagDef; hits: Hit[] }[]
  score: number
  level: 'low' | 'elevated' | 'high'
}

export function analyse(text: string): Analysis {
  const hits: Hit[] = []
  for (const def of FLAGS) {
    for (const re of def.patterns) {
      re.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = re.exec(text))) {
        if (m[0].length === 0) { re.lastIndex++; continue }
        const hit: Hit = { id: def.id, start: m.index, end: m.index + m[0].length, text: m[0] }
        if (def.direct?.includes(re)) hit.direct = true
        else if (def.weak?.includes(re)) hit.weak = true
        hits.push(hit)
      }
    }
  }
  // drop overlaps, keep the earliest/longest
  hits.sort((a, b) => a.start - b.start || b.end - a.end)
  const clean: Hit[] = []
  for (const h of hits) {
    const last = clean[clean.length - 1]
    if (last && h.start < last.end) continue
    clean.push(h)
  }
  const byFlag = FLAGS.map((def) => ({ def, hits: clean.filter((h) => h.id === def.id) })).filter((x) => x.hits.length)
  const score = byFlag.reduce((s, x) => s + x.def.weight, 0)
  const directAsk = clean.some((h) => h.direct)
  const notAllWeak = clean.some((h) => h.weak !== true)
  const level: Analysis['level'] =
    directAsk || (byFlag.length >= 2 && score >= 5 && notAllWeak) ? 'high' : score >= 2 ? 'elevated' : 'low'
  return { hits: clean, byFlag, score, level }
}

export const SCAM_EXAMPLE = `Good morning my love. I have never felt this way about anyone, you are my destiny.
This app is so slow, let's talk on WhatsApp instead, my number is +44 7700 900123.
I'm working on an oil rig offshore so I can't video call, my camera is broken.
My uncle is a crypto trader and showed me a trading platform with 30% returns. I can teach you.
Please keep this between us for now, your family won't understand.
Bad news, my bank account is frozen and I need $500 for customs fees. Could you send an Apple gift card? I will pay you back when I'm home.`

export const NORMAL_EXAMPLE = `Haha that hike looks great. I did Dog Mountain last summer and nearly died on the switchbacks.
Are you free Thursday for a coffee? There's a place near the Pearl with great pastries.
Happy to video chat first if you'd prefer, no pressure either way.`
