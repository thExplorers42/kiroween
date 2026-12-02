/**
 * Every user-facing line Morsel says lives here, so it can be checked against
 * .kiro/steering/tone.md and safety.md in one place.
 * Rules: wry and warm, creepy-cute. Morsel cares about honesty, never about eating less.
 * No shame, no "cheat", no "guilty", no praise for small days, no streaks.
 */
import type { Mood } from './lib/types'
import { CARE_LINKS } from './lib/care'

export const copy = {
  appName: 'Feed It',
  tagline: 'It eats exactly what you log. Lie to it, and it gets hungry.',

  onboarding: [
    {
      title: 'This is Morsel.',
      body: 'It lives in your food log and eats exactly what you write down. Snap a meal, check the list, feed it.',
    },
    {
      title: 'It can tell when food goes missing.',
      body: 'Photos you took but never logged, or portions shaved to nothing, make it hungry. A hungry Morsel wanders into your photos and starts nibbling.',
    },
    {
      title: 'It never wants you to eat less.',
      body: 'Morsel cares about honest logs and a varied plate, not small numbers. You can hide the numbers entirely. Photos stay on this phone; one small copy is analysed and not kept.',
    },
  ],
  onboardingStart: 'Meet Morsel',
  onboardingDemo: 'Show me with a sample day',
  onboardingSkip: 'Start with an empty log',

  mood: {
    content: ['Morsel is content.', 'Everything you’ve shown it, you’ve fed it.'],
    full: ['Morsel is chewing happily.', 'Still tasting that last plate.'],
    peckish: ['Morsel is peckish.', 'Nothing logged in a while. Whenever you eat, it’d love to see.'],
    hungry: ['Morsel is hungry.', 'It saw a plate that never reached the log. It’s started on your photos.'],
    ravenous: ['Morsel is ravenous.', 'It’s been waiting a while for food it saw. Your gallery is looking chewed.'],
    sleepy: ['Morsel is dozing.', 'Log tonight’s bites in the morning if you like. It can wait.'],
  } satisfies Record<Mood, [string, string]>,

  offence: {
    unlogged: 'Photographed, never fed to Morsel',
    underlogged: 'Logged much smaller than the plate looked',
  },
  fixUnlogged: 'Log it',
  fixUnderlogged: 'Check portions',
  releaseIt: 'I didn’t eat this',
  released: 'Let go. Morsel won’t wait for it.',
  healed: 'Morsel spat your photos back out.',

  feed: 'Feed',
  feedMorsel: 'Feed Morsel',
  feedSheetTitle: 'What are we eating?',
  takePhoto: 'Take a photo',
  choosePhoto: 'Choose from library',
  samples: 'No camera? Try a sample plate',
  sampleNote: 'Sample plates use a saved analysis, so nothing is uploaded.',
  logLater: 'Save photo, log later',
  logLaterNote: 'You have 45 minutes before Morsel gets curious.',

  analyzing: ['Morsel is sniffing the plate…', 'Counting the crumbs…', 'Working out portions…'],
  analysisSample: 'Saved analysis',
  analysisModel: 'Estimated from your photo',
  analysisOffline: 'Placeholders: please edit',
  confidence: (c: number) => (c >= 0.8 ? 'Sure' : c >= 0.55 ? 'Fairly sure' : c > 0 ? 'Guessing' : 'Placeholder'),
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
  sampleBack: 'Put this sample back',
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

  larderTitle: 'Larder',
  larderSub: 'Every plate you’ve photographed. Morsel snacks here when it’s hungry.',
  larderEmpty: 'No photos yet. The larder is suspiciously clean.',
  eatenThumb: 'Eaten',
  eatenHint: 'Log the missing meal to get it back',

  historyTitle: 'History',
  historyEmpty: 'Your past days will gather here.',

  settingsTitle: 'Settings',
  hideNumbers: 'Hide numbers',
  hideNumbersHint: 'No calories or grams anywhere. Morsel describes fullness and balance in words instead.',
  targetHint: 'A rough guide for how full Morsel looks. Eat to your hunger; Morsel is happy either way.',
  reducedMotion: 'Calmer motion',
  reducedMotionHint: 'Fewer animations. Also follows your system setting.',
  privacyTitle: 'Your photos',
  privacyBody:
    'Photos and logs live only in this browser (IndexedDB). When you analyse a photo, one small copy is sent to the vision model and not stored.',
  demoLoad: 'Load a sample day',
  demoLoadHint: 'Fills the log with sample plates, including one Morsel didn’t get to eat.',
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
