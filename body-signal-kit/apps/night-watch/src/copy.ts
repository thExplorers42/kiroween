/**
 * User-facing words for Night Watch, kept in one place so the copy hook can check them.
 * Rules (.kiro/steering/product.md): short, plain, no disclaimers. Say what it helps you
 * notice ("possible breathing pause", "worth showing your doctor"), never that it names a condition.
 */
export const COPY = {
  headline: 'Record tonight. Play it back tomorrow.',
  lede: 'Night Watch marks snoring and long pauses in breathing, with clips to play and a page for your doctor.',
  privacy: 'Stays on your phone',
  privacyLine: 'Sound is analysed on this phone. Only short clips around each moment are kept, here.',

  micWhy: 'Your browser will ask to use the microphone. Night Watch listens on this phone and keeps only short clips around snoring and pauses.',

  pauseTitle: (sec: number) => `${sec} seconds of quiet, then a gasp.`,
  pauseLine: (sec: number) => `Possible breathing pause, ${sec} s.`,
  doctorTitle: 'Worth showing your doctor',
  doctorBody: 'One page with the night, every possible breathing pause and its time. Print it or save it as a PDF.',

  signs: [
    { id: 'loud', text: 'Loud snoring most nights' },
    { id: 'seen', text: 'Someone has seen me stop breathing or gasp in my sleep' },
    { id: 'tired', text: 'Tired or sleepy during the day' },
    { id: 'morning', text: 'Wake with a headache or a dry mouth' },
    { id: 'bp', text: 'High blood pressure' },
  ],

  stopBang: {
    name: 'STOP-Bang',
    blurb: 'Eight yes-or-no questions doctors use alongside a sleep recording. Take it on the official site, then add your score.',
    url: 'https://www.stopbang.ca/osa/screening.php',
    credit: 'STOP-Bang questionnaire. Property of University Health Network. Chung F et al. Anesthesiology 2008;108:812-21. www.stopbang.ca',
  },
} as const;
