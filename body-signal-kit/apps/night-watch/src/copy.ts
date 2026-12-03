/**
 * User-facing words for Night Watch, kept in one place so the copy hook can check them.
 * Rules (.kiro/steering/product.md): short, plain, no disclaimers. Say what it helps you
 * notice ("possible breathing pause", "worth showing your doctor"), never that it diagnoses.
 */
export const COPY = {
  headline: 'Record tonight. Watch the tape in the morning.',
  lede: 'Night Watch listens while you sleep and marks snoring and long quiet stretches, with clips to play back.',
  privacy: 'Stays on your phone',
  heroCaption: 'A night drawn from its own sound, one line per hour. Bright is snoring. Boxed: possible breathing pauses.',

  micWhy: 'Night Watch listens for snoring and long quiet stretches. Sound is analysed on this phone; only short clips are kept.',

  pauseTitle: (sec: number) => `${sec} seconds of quiet, then a gasp.`,
  pauseLine: (sec: number) => `Possible breathing pause, ${sec} s.`,
  doctorTitle: 'Worth showing your doctor',
  doctorBody: 'One page with the night, every possible breathing pause and the times, ready to print.',

  stopBang: {
    name: 'STOP-Bang',
    blurb: 'Eight yes-or-no questions doctors use alongside a sleep recording. Take it on the official site, then add your score here.',
    url: 'https://www.stopbang.ca/osa/screening.php',
    credit: 'STOP-Bang questionnaire. Property of University Health Network. Chung F et al. Anesthesiology 2008;108:812-21. www.stopbang.ca',
    result: (n: number) => `Your STOP-Bang score is ${n} out of 8.`,
    band: (n: number) => (n >= 5 ? 'high' : n >= 3 ? 'intermediate' : 'low'),
  },
} as const;
