/**
 * Every user-facing line Morsel says lives here, so it can be checked against
 * .kiro/steering/tone.md and safety.md in one place.
 * Rules: wry and warm, creepy-cute. Morsel cares about honesty, never about eating less.
 * No shame, no "cheat", no "guilty", no praise for small days, no streaks.
 */
import type { Mood } from './lib/types'
import type { CravingKind } from './lib/feast'
import { CARE_LINKS } from './lib/care'

export const copy = {
  appName: 'Feed It',
  tagline: 'It eats exactly what you log. Feed it before midnight.',


  mood: {
    content: ['Morsel is content.', 'Everything you showed it, it ate.'],
    full: ['Morsel is chewing.', 'Still working on that last plate.'],
    peckish: ['Morsel is prowling.', 'Show it whatever you eat next.'],
    hungry: ['Morsel is hungry.', 'It saw a plate that never reached the log. It’s started on your photos.'],
    ravenous: ['Morsel is ravenous.', 'It’s been waiting a while for food it saw. Your gallery is looking chewed.'],
    sleepy: ['Morsel is dozing.', 'One eye open. Snap whenever you eat.'],
  } satisfies Record<Mood, [string, string]>,

  offence: {
    unlogged: 'Photographed, never fed to Morsel',
    underlogged: 'Logged much smaller than the plate looked',
  },
  fixUnlogged: 'Log it',
  fixUnderlogged: 'Check portions',
  releaseIt: 'I didn’t eat this',
  released: 'Let go. Morsel won’t wait for it.',
  healed: 'Ptoo. Morsel spat your photos back out.',

  feed: 'Feed',
  feedMorsel: 'Feed Morsel',
  logLater: 'Save photo, log later',
  logLaterNote: 'You have 45 minutes before Morsel gets curious.',

  analyzing: ['Morsel is sniffing the plate…', 'Counting the crumbs…', 'Working out portions…'],
  analysisSample: '',
  analysisModel: 'Estimated from your photo',
  analysisOffline: 'Fill these in',
  confidence: (c: number) => (c >= 0.8 ? 'Sure' : c >= 0.55 ? 'Fairly sure' : c > 0 ? 'Guessing' : 'Your call'),
  remembered: 'Remembered',
  rememberedHint: 'You corrected this before, so Morsel used your version.',
  rememberedNameOnly: 'Name remembered',
  rememberedNameOnlyHint: 'Your name for this was remembered. This plate looked bigger than last time, so Morsel kept its own portion estimate. Adjust it if needed.',
  addItem: 'Add an item',
  removeItem: 'Remove',
  itemsTitle: 'On the plate',
  noFood: 'Morsel couldn’t find food in that one. Add items by hand, or try another photo.',
  underlogHint:
    'Morsel saw more on that plate than these numbers. If you ate less of it, choose the portion you actually ate, or remove what you left. Morsel takes your word, and the Larder remembers you said it. Numbers typed this far below what it saw make it hungry.',
  declaredTag: 'Ate less',
  declaredHint: 'You told Morsel you ate less than the photo showed.',
  sampleBack: 'Put this plate back',
  restoreEstimate: 'Use Morsel’s estimate',

  todayEmptyTitle: 'Nothing on today’s page yet.',
  todayEmptyBody: 'Whenever you next eat, snap it. Every plate counts, big or small.',
  firstRunTitle: 'Morsel is new here.',
  firstRunBody: 'It hasn’t seen a plate yet. When you next eat, snap it, or try a sample plate first.',
  todayMeals: 'Fed today',
  wantsNext: 'Morsel would enjoy',
  balanceTitle: 'What Morsel is made of today',
  balanceAxes: { veg: 'Plants', protein: 'Protein', fibre: 'Fibre', variety: 'Variety' },
  targetLabel: 'Daily fuel',

  larderTitle: 'Your photos',
  larderSub: 'Every plate you’ve snapped. Morsel snacks here when it’s hungry.',
  larderEmpty: 'No photos yet. Suspiciously clean.',
  eatenThumb: 'Eaten',
  eatenHint: 'Log the missing meal to get it back',

  historyTitle: 'The cellar',
  historySub: 'One jar a day. Every plate fed seals it.',
  historyEmpty: 'No jars yet. Feed Morsel a plate and it starts the first one.',

  settingsTitle: 'Settings',
  hideNumbers: 'Hide numbers',
  hideNumbersHint: 'No calories or grams anywhere. Morsel describes fullness and balance in words instead.',
  targetHint: 'A rough guide for how full Morsel looks. Eat to your hunger; Morsel is happy either way.',
  reducedMotion: 'Calmer motion',
  reducedMotionHint: 'Fewer animations. Also follows your system setting.',
  privacyTitle: 'Your photos',
  privacyBody:
    'Your photos and log stay on this device. When Morsel looks at a meal, one small copy is sent off to be estimated and isn’t kept.',
  demoLoad: 'Fill in a few days',
  demoLoadHint: 'Adds a few days of example plates, including one Morsel never got.',
  wipe: 'Erase everything',
  wipeConfirm: 'Erase all photos and logs from this device? This can’t be undone.',
  careTitle: 'How Morsel looks after you',
  careBody:
    'Morsel only gets hungry about honesty, never about eating less. If your logs look very low for several days, it will gently check in.',
  carePreview: 'Preview the check-in',

  care: {
    title: 'Morsel noticed your plates have been small lately.',
    body: 'Maybe that’s just how the week went. If eating has felt hard, or food has been taking up a lot of headspace, talking to someone can help.',
    links: CARE_LINKS,
    hide: 'Thanks, hide this for a week',
    numbersOff: 'Hide numbers for me',
  },

  // ---- before midnight: cravings, jars, the morning-after reveal, lights out ----
  craving: {
    plants: 'something green',
    protein: 'some protein',
    fibre: 'something with fibre',
    new: 'a food it hasn’t tasted lately',
  } satisfies Record<CravingKind, string>,
  cravingLead: 'Morsel is craving',
  cravingFedLead: 'Craving fed:',
  cravingFedToast: 'That’s what it was craving. Crumbs everywhere.',

  feast: {
    eyebrow: 'While you slept',
    eyebrowAway: 'While you were away',
    title: (weekday: string) => `Morsel jarred your ${weekday}.`,
    sealed: (n: number) => (n === 1 ? 'One plate, fed. The wax is set.' : `${n} plates, every one fed. The wax is set.`),
    open: (when: string) => `The lid won’t close. It’s still waiting for the ${when} plate.`,
    openMany: (n: number) => `The lid won’t close. It’s still waiting for ${n} plates.`,
    tasted: {
      veg: 'Plenty of green in there.',
      protein: 'A sturdy jar, heavy on protein.',
      fibre: 'Thick with fibre.',
      variety: 'A bit of everything.',
      none: 'Morsel kept what it was shown.',
    },
    cravingWas: 'It got the craving it asked for.',
    today: 'Today it’s craving',
    go: 'Open today',
    feedLate: (when: string) => `Feed it the ${when} plate`,
  },

  jar: {
    sealed: 'sealed',
    open: 'lid open, waiting for a plate',
    empty: 'empty',
    craving: 'craving fed',
  },

  lightsOut: {
    unlogged: (when: string) => `I can smell ${when} plate.`,
    bubble: 'Crunchy. They all come back once that plate is sorted.',
    underlogged: 'That plate looked bigger to me.',
    sub: 'I’m nibbling your photos meanwhile. Log what you really ate and I’ll spit them back out.',
    feed: (when: string) => `Feed it ${when} plate`,
    check: 'Check the portions',
  },

  // Morsel's speech bubble on the camera screen (Home.tsx speech()).
  say: {
    feeding: 'Mmmph. Crunch.',
    firstRun: 'Show me a plate. I eat exactly what you log.',
    missed: (when: string, bitten: boolean) => (bitten ? `I can smell ${when} plate. So I’m nibbling your photos.` : `I can smell ${when} plate.`),
    underlogged: 'That plate looked bigger to me. I’m nibbling your photos.',
    waiting: 'Is that for me? Log it whenever you’re ready.',
    yesterdayFed: 'Yesterday’s in the jar.',
    yesterdayOpen: 'Yesterday’s jar won’t close. A plate is still on the line.',
    full: 'Still chewing.',
    sleepy: 'One eye open. Snap whenever you eat.',
    peckish: 'Prowling. I’ll be here when you eat.',
    content: 'All fed. I’ll be here when you eat.',
  },

  midnight: (h: number, m: number) => (h > 0 ? `Midnight in ${h}h ${m}m` : `Midnight in ${m}m`),

  // The record Morsel keeps. A habit of showing the plate, never a diet score.
  recordTitle: 'The record',
  recordHabit: 'The habit is showing Morsel the plate.',
  record: {
    waiting: 'A plate is on the line. Morsel is waiting, not hungry yet.',
    blank: 'That plate never reached the log. The notes kept the hour.',
    shaved: 'The count and the photo disagree. The notes kept both.',
    when: (when: string) => `Plates usually arrive ${when}.`,
    whenAnd: (a: string, b: string) => `Plates usually arrive ${a} and ${b}.`,
    showedUp: (time: string) => `This plate showed up at ${time}.`,
    variety: (list: string) => `Today had ${list}.`,
    varietyOne: (kind: string) => `One kind of food today: ${kind}. Morsel tasted it.`,
    tasted: 'Morsel tasted what you showed it today.',
    starts: 'The record starts with this plate.',
    cameBack: 'You came back.',
    cameBackSince: (day: string) => `You came back. A plate every day since ${day}.`,
    cameBackBlank: 'You came back. Yesterday’s page stayed blank.',
  },

  installTitle: 'On your home screen',
  installAsk: 'Pin Morsel to your home screen. It works offline.',
  installIos: 'On iPhone: Share, then Add to Home Screen.',
  installYes: 'Install',
  installNo: 'Not now',
  installDone: 'Feed It is on this home screen.',

  whisperTitle: 'A whisper',
  whisperAsk: 'Morsel can whisper when a plate is left out.',
  whisperOnly: 'Only that. Never about how much you ate.',
  whisperYes: 'Let it whisper',
  whisperNo: 'Not now',
  whisperOn: 'Morsel can whisper while Feed It is open.',
  whisperBlocked: 'Whispers are blocked in the browser. Morsel won’t ask again.',
  whisperNone: 'This browser doesn’t whisper. The notes stay on the page.',
  whisperBody:
    'While Feed It is open, one whisper: a plate still out by evening, one still waiting near midnight, or a blank day after you had been showing plates. A small honest plate never counts. A closed phone would need Web Push: your own VAPID keys, a place to store subscriptions, and a sender. This app has none of that, and no keys.',

  alive: {
    say: {
      kind: 'A plate is a plate. I ate it.',
      kindBack: 'You came back. A plate is a plate.',
      pleased: 'Honest plate. I ate the lot.',
      wary: 'The photo and the numbers don’t match.',
      proud: 'Every plate is in. The wax can set.',
      glad: 'You came back. I kept the perch warm.',
    },
    nextPlate: (when: string) => `The ${when} plate is still on the line.`,
    nextBreakfast: 'Breakfast is the next sitting.',
    nextLunch: 'Lunch is the next sitting.',
    nextSnack: 'A snack is the next sitting, if one is coming.',
    nextDinner: 'Dinner is the next sitting.',
    nextWant: (thing: string) => `Still wants ${thing} before midnight.`,
    andWants: (thing: string) => `Still wants ${thing}.`,
    nextWax: 'Today’s plates are fed. The wax sets at midnight.',
    nextNight: 'The jar seals at midnight. Snap if you eat.',
    insight: (food: string, time: string, day: string) => `${food} showed up at ${time}, ${day}.`,
    insightGap: 'The page was blank before this one.',
  },

  notices: {
    eveningTitle: 'A plate is still on the line',
    eveningBody: 'Evening, and Morsel never got it. The notes kept the hour.',
    midnightTitle: 'Midnight is close',
    midnightBody: 'A plate is still waiting. After midnight the jar keeps the gap.',
    returnTitle: 'Yesterday’s page is blank',
    returnBody: 'The days you showed a plate are still in the notes.',
  },

  errors: {
    photoRead: 'That photo wouldn’t open. Try another one?',
    storage: 'This browser won’t let Morsel store photos (private mode?). Logs may not survive a refresh.',
  },
}

export function moodLine(m: Mood, unlogged = 0, underlogged = 0): [string, string] {
  const [title, sub] = copy.mood[m]
  if (m !== 'hungry' && m !== 'ravenous') return [title, sub]
  const parts: string[] = []
  if (unlogged) parts.push(unlogged === 1 ? 'a plate you photographed never reached the log' : `${unlogged} plates you photographed never reached the log`)
  if (underlogged) parts.push(underlogged === 1 ? 'one was logged much smaller than it looked' : `${underlogged} were logged much smaller than they looked`)
  const lead = parts.join(', and ')
  const tail = m === 'ravenous' ? 'Your gallery is looking chewed.' : 'It’s started on your photos.'
  return [title, `${lead.charAt(0).toUpperCase()}${lead.slice(1)}. ${tail}`]
}
