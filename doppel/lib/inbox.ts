// Practice inbox for twins people build themselves. Mara's demo twin uses INBOX_THREADS
// from seed.ts (her sister, her landlord); these are everyday messages anyone gets.
export type InboxThread = { from: string; avatar: string; messages: string[]; yourReply?: string };

export const GENERIC_INBOX: InboxThread[] = [
  { from: "Sam", avatar: "S", messages: ["are you still up for saturday?", "thinking food first then whatever"] },
  { from: "Work group", avatar: "W", messages: ["can someone cover my shift thursday evening", "i'll swap any day next week"] },
  { from: "Alex", avatar: "A", messages: ["so me and jordan broke up", "i'm fine. i think. i don't know"] },
  { from: "Mum", avatar: "M", messages: ["Did you eat today?", "Call me when you can, nothing urgent"] },
  { from: "Priya", avatar: "P", messages: ["I GOT THE JOB", "starting in two weeks i can't believe it"] },
  { from: "Chris", avatar: "C", messages: ["hey stranger", "been ages. how are you actually doing?"] },
];
