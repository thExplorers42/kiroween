/**
 * User-facing health copy for Night Watch, kept in one place so the
 * health-copy hook and steering can check it. Rules: no diagnosis claims,
 * say "possible breathing pause", point to a doctor.
 */
export const COPY = {
  tagline: 'Record the night. Bring the tape to your doctor.',
  pitch:
    'Night Watch listens while you sleep and keeps a log of snoring and long silences in your breathing, with short clips you can play back. In the morning you get the tape, and a one-page summary to show a doctor.',
  wellness: 'This is a wellness tool, not a medical device. Everything stays on this phone.',
  beforeMic: 'Night Watch listens through the microphone. Sound is analysed on this phone and only short clips of events are kept here.',
  /** Required wording for every possible pause entry (health-copy steering). */
  pauseLine: (sec: number) => `Possible breathing pause, ${sec} s. This could also be you turning over or a quiet room.`,
  /** Required signposting block on every report and printed summary, even with zero pauses. */
  reportSignpost:
    'This is not a diagnosis. Loud snoring, pauses in breathing, gasping or choking at night, and feeling sleepy in the day are common signs of obstructive sleep apnea. Only a sleep study can diagnose it. If this sounds like you or your partner, talk to a doctor and bring this summary.',
  emergency: 'If you have chest pain, fainting or trouble breathing, call your local emergency number now.',
  savedHere: 'Saved on this phone only.',
  notStudy:
    'It listens to sound only. It does not measure breathing effort, airflow or blood oxygen. It cannot tell two sleepers apart, and it may miss quiet breathing.',
  notMedical: 'Night Watch is a wellness tool, not a medical device. It cannot diagnose sleep apnea or any other condition.',
  privacy: 'Audio is analysed on this phone. Only short event clips are kept, in this browser, until you delete them. Nothing is uploaded.',
  pauseExplain: (sec: number) =>
    `Breathing sounds stopped for ${sec} seconds, then a loud breath or snort. This can be a pause in breathing. It can also be you turning over or a quiet stretch the microphone could not hear.`,
  snoreExplain: 'Loud, low, buzzy breathing sound in rhythm with your breaths.',
  soundExplain: 'A sound that does not fit breathing: movement, talking, the room.',
  perHourNote: 'Possible pauses per hour is a count from sound only. It is not an apnea-hypopnea index (AHI), which needs a sleep study.',
  signposting: {
    title: 'When to talk to a doctor',
    body: [
      'Loud snoring with pauses in breathing, waking up gasping or choking, and feeling very sleepy in the day are common signs of obstructive sleep apnea.',
      'Sleep apnea is common and most people who have it do not know. In one large US study, an estimated 93% of women and 82% of men with moderate to severe sleep apnea had never been diagnosed.',
      'Only a sleep study, at home or in a sleep lab, can diagnose it. Treatment works and helps sleep, blood pressure and daytime alertness. If this tape or the signs below sound like you, book an appointment and bring the printed summary.',
      'If you are so sleepy that you nod off while driving, do not drive, and see a doctor soon.',
    ],
    source: 'Young T, et al. Estimation of the clinically diagnosed proportion of sleep apnea syndrome in middle-aged men and women. Sleep. 1997;20(9):705-706.',
  },
  signs: [
    { id: 'loud', text: 'I snore loudly, or I have been told I do' },
    { id: 'observed', text: 'Someone has seen me stop breathing or choke in my sleep' },
    { id: 'gasp', text: 'I wake up gasping or choking' },
    { id: 'sleepy', text: 'I feel tired or sleepy during the day, even after a full night' },
    { id: 'headache', text: 'I often wake with a headache or a dry mouth' },
    { id: 'night', text: 'I wake up often at night, or get up to pee several times' },
    { id: 'bp', text: 'I have high blood pressure, or I am treated for it' },
  ],
  signsNote: 'This is a list of common signs to discuss with a doctor. It is not a score and it does not mean you have sleep apnea.',
  stopBang: {
    name: 'STOP-Bang',
    blurb:
      'STOP-Bang is an 8-question screening questionnaire for obstructive sleep apnea, widely used by doctors. It is owned by University Health Network, Toronto, so we link to the official version instead of copying it. Take it there, then type your score here to add it to your doctor summary.',
    url: 'https://www.stopbang.ca/osa/screening.php',
    credit: 'STOP-Bang questionnaire. Property of University Health Network. Chung F et al. Anesthesiology 2008;108:812-21. www.stopbang.ca',
    result: (n: number) => `Your STOP-Bang score is ${n} out of 8.`,
    band: (n: number) => `On the questionnaire's scale this is in the ${n >= 5 ? 'high' : n >= 3 ? 'intermediate' : 'low'} range.`,
  },
} as const;
