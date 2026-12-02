// Solo sitting: seven scripted candidates and you (Candidate 5). Original dialogue.
// Each beat jumps the game clock to `at` (seconds left), then plays its steps in order.
// Step kinds: {who, text} line · {you: [...options]} choice · {do: 'name', ...} event · {pause: ms}
export const YOU = 5;

export const CAST = {
  1: { face: 1, note: 'Took charge first.' },
  2: { face: 2, note: 'Trusts nobody.' },
  3: { face: 3, note: 'Watches the clock.' },
  4: { face: 4, note: 'In a hurry.' },
  5: { face: 5, note: 'You.' },
  6: { face: 6, note: 'Quiet. Listening.' },
  7: { face: 7, note: 'Says he has done this before.' },
  8: { face: 8, note: 'Reading glasses.' },
};

// Where each candidate sits on the group-room plate (stage px): body ellipse to shroud, hy = top of head.
export const SEATS = {
  1: { x: 1398, y: 630, rx: 118, ry: 200, hy: 468 },
  2: { x: 414, y: 505, rx: 92, ry: 122, hy: 404 },
  3: { x: 982, y: 625, rx: 128, ry: 200, hy: 455 },
  4: { x: 897, y: 505, rx: 78, ry: 116, hy: 410 },
  5: { x: 208, y: 610, rx: 138, ry: 205, hy: 440 },
  6: { x: 675, y: 500, rx: 82, ry: 116, hy: 404 },
  7: { x: 592, y: 620, rx: 130, ry: 195, hy: 458 },
  8: { x: 1195, y: 510, rx: 92, ry: 120, hy: 414 },
};

export const BEATS = [
  { at: 4800, steps: [
    { pause: 1800 },
    { who: 1, text: 'Nobody touch anything.' },
    { who: 2, text: "He said don't talk to him. He never said don't talk to each other." },
    { who: 1, text: "Then we talk. Numbers, not names. I'm One." },
    { who: 3, text: 'Three.' },
    { who: 4, text: "Four. And I'm not losing eighty minutes to a blank page." },
    { you: [
      { label: 'Say “Five.”', say: 'Five.' },
      { label: 'Say nothing', say: null, then: [{ who: 1, text: "Five's the quiet one. Fine." }] },
    ] },
  ] },
  { at: 4630, steps: [
    { who: 4, text: "Every exam starts with a name. I'll write mine and see what they do." },
    { who: 6, text: "Don't." },
    { who: 4, text: "It's a name, not an answer." },
    { do: 'scratch', seat: 4 },
    { do: 'dq', seat: 4, cause: 'spoiled' },
    { pause: 1400 },
    { who: 3, text: "He's watching. Somewhere." },
    { who: 1, text: 'So rule two is real. Nobody writes. Not one letter.' },
  ] },
  { at: 4290, steps: [
    { who: 1, text: 'Both sides. Edges. Anything at all?' },
    { who: 8, text: 'Blank.' },
    { who: 2, text: 'Blank.' },
    { who: 3, text: "The clock started when he said 'now'. Not when we sat down. Remember that." },
    { who: 1, text: 'Five. Look at yours. Properly.' },
    { do: 'nudgePaper', timeout: 45000 },
    { you: [
      { label: 'Say “Nothing on it.”', say: 'Nothing on it.' },
      { label: 'Say “It feels too clean.”', say: 'It feels too clean. Like it was made for this.', then: [{ who: 6, text: 'Everything in here was made for this.' }] },
    ] },
  ] },
  { at: 3790, steps: [
    { who: 7, text: "I've sat one of these before." },
    { who: 2, text: 'Of course you have.' },
    { who: 7, text: 'The question is in hidden ink. Warm the sheet with your breath. Whatever comes up, trace it.' },
    { who: 7, text: "That's your answer. On paper, where they want it." },
    { who: 6, text: "Or that's how you get rid of us one at a time." },
    { you: [
      { label: 'Ask why he hasn’t tried it', say: "If it works, why haven't you done it?", then: [{ who: 7, text: "I'd rather one of you went first." }, { who: 2, text: 'There it is.' }] },
      { label: 'Say nothing', say: null, then: [{ who: 7, text: "Suit yourselves. I'm only saying what worked." }] },
    ] },
  ] },
  { at: 3310, steps: [
    { who: 6, text: 'Wait. Listen to me. Before he walked out, he asked us something. He stood by the door and he asked...', cut: true },
    { do: 'vanish', seat: 6 },
    { pause: 1600 },
    { who: 3, text: 'Where is she?' },
    { who: 2, text: 'She left. People leave.' },
    { who: 8, text: "Her chair's still warm." },
    { who: 1, text: 'Asked us what? Did anyone hear the end of that?' },
    { you: [
      { label: 'Say “Something about questions.”', say: 'Something about questions, I think.', then: [{ who: 2, text: 'Everything in here is about questions.' }] },
      { label: 'Say “I didn’t catch it.”', say: "I didn't catch it.", then: [{ who: 1, text: 'Nobody did. That was the point.' }] },
    ] },
  ] },
  { at: 2840, steps: [
    { who: 8, text: "My eyes are going. I can't read anything smaller than a headline." },
    { who: 8, text: "Here. My reading glasses. One lens is strong. Five, you're closest." },
    { you: [
      { label: 'Take the glasses', say: 'Thank you.', then: [{ do: 'lens' }] },
      { label: 'Let One have them', say: 'One should look.', then: [
        { who: 1, text: 'Nothing. Nothing on mine. Here, Five. Try yours.' }, { do: 'lens' },
      ] },
    ] },
    { do: 'nudgePaper', timeout: 50000, lens: true },
  ] },
  { at: 2280, steps: [
    { who: 2, text: "Let's be honest. They want one of us. Not five." },
    { who: 2, text: 'Seven. Your ink trick. Do it now, or tell the guard you made it up.' },
    { who: 7, text: "I don't have to prove anything to you." },
    { who: 2, text: 'Then prove it to him.' },
    { who: 7, text: 'Fine. Excuse me, officer. How long have we actually...', cut: true },
    { do: 'dq', seat: 7, cause: 'spoke' },
    { pause: 1200 },
    { who: 3, text: 'He wanted that. Two wanted that.' },
    { who: 2, text: 'Five of us left. Better odds.' },
  ] },
  { at: 1560, steps: [
    { who: 2, text: "Five's been staring at that sheet for an hour. What did you find?" },
    { you: 'share' }, // filled at runtime: depends on whether you found the print
    { who: 2, text: 'Give it here.' },
    { you: [
      { label: 'Hold your paper down', say: 'No.', mark: 'hold', then: [{ who: 2, text: 'Fine.' }] },
      { label: 'Let him look', say: 'Look, then.', then: [{ who: 2, text: 'Blank. Like the rest of them.' }] },
    ], timeout: 9000 },
    { who: 2, text: "Three. Yours, then. You've been hiding it under your arm all day." },
    { who: 3, text: 'Let go of it...', cut: true },
    { do: 'tear', seat: 3 },
    { do: 'dq', seat: 3, cause: 'spoiled' },
    { pause: 1000 },
    { who: 2, text: 'Accident.' },
    { who: 8, text: 'No it was not.' },
  ] },
  { at: 840, steps: [
    { who: 1, text: 'Four of us.' },
    { who: 8, text: 'She was right, you know. Six. He did ask us something.' },
    { who: 1, text: 'He did ask us something. On his way out.' },
    { who: 2, text: 'So? Nobody answered him.' },
    { pause: 2400 },
    { do: 'hintLens' },
  ] },
  { at: 95, steps: [{ do: 'return' }] },
];

// What you can say when Two asks what you found (beat 8). Depends on the lens.
export function shareOptions(found) {
  if (found) return [
    { label: 'Say “Two words. ‘Question 1.’”', say: "Two words, in the corner. 'Question 1.'", then: [
      { who: 1, text: "Question one of what? There's no question." },
      { who: 8, text: 'Then maybe the question was never on the paper.' },
    ] },
    { label: 'Say “Nothing.”', say: 'Nothing.', then: [{ who: 2, text: "You're a bad liar, Five." }] },
  ];
  return [
    { label: 'Say “Nothing.”', say: 'Nothing.', then: [{ who: 2, text: 'Then stop staring at it.' }] },
    { label: 'Say nothing', say: null, then: [{ who: 2, text: 'Suit yourself.' }] },
  ];
}

export const DQ_LINES = {
  spoiled: n => `Candidate ${n}. You have spoiled your paper.`,
  spoke: n => `Candidate ${n}. Rule one. You are finished here.`,
  left: n => `Candidate ${n} has left the room.`,
  timeout: () => 'Time.',
  failed: () => "I'm afraid that was your answer.",
};
export const DQ_VOICE = { spoiled: 'dq-spoil', spoke: 'dq-spoke', timeout: 'time', failed: 'fail' };
export const RULE_OF = { spoiled: 'Rule two. Do not spoil your paper.', spoke: 'Rule one. Do not speak to the invigilator or the guard.', left: 'Rule three. Do not leave the room.', timeout: 'The clock reached zero.', failed: 'He asked. You answered.' };
export const LED_WORD = { spoiled: 'SPOILED', spoke: 'SPOKE', left: 'LEFT', timeout: '00:00', failed: 'ANSWERED' };
