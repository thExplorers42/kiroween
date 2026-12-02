import type { Persona, Profile } from '../lib/types'

export const SAMPLE_PROFILE: Profile = {
  name: 'Jordan',
  age: 31,
  town: 'Portland, OR',
  job: 'Physiotherapist',
  photo: '/personas/jordan.jpg',
  eyes: { l: [0.443, 0.328], r: [0.596, 0.328] },
  prompts: [
    { q: 'My Sunday ritual', a: 'Farmers market at 9, then the long run along the river. Phone off until noon.' },
    { q: 'The way to win me over', a: 'Remember how I take my coffee. Oat flat white, extra hot.' },
    { q: "I'm weirdly attached to", a: "My grandmother's cast-iron pan, and my dog Biscuit." },
  ],
  interests: ['Trail running', 'Film photography', 'Ramen', 'Board games', 'Bouldering'],
  isSample: true,
}

export const PROMPT_CHOICES = [
  'My Sunday ritual',
  'The way to win me over',
  "I'm weirdly attached to",
  'A perfect first date',
  'My most irrational fear',
  "I'll fall for you if",
  'Typical weeknight',
  'My love language is',
  'Green flags I look for',
  'The key to my heart is',
]

export const INTEREST_CHOICES = [
  'Trail running', 'Film photography', 'Ramen', 'Board games', 'Bouldering', 'Cooking', 'Live music',
  'Thrifting', 'Yoga', 'Dogs', 'Cats', 'Gardening', 'Podcasts', 'Travel', 'Coffee', 'Reading',
  'Cycling', 'Karaoke', 'Pottery', 'Football', 'Gaming', 'Art galleries', 'Swimming', 'Baking',
]

/** Plausible matches. Their shared interests are injected per user, so each card has a little more in common. */
export const PERSONAS: Persona[] = [
  {
    id: 'sam', name: 'Sam', age: 30, job: 'Bookseller', photo: '/personas/sam.jpg', km: 9,
    prompts: [{ q: 'A perfect first date', a: 'Used bookstore, then we each pick a book for the other. Loser buys tacos.' }],
    interests: ['Reading', 'Tacos', 'Jazz'],
  },
  {
    id: 'lena', name: 'Lena', age: 28, job: 'Product designer', photo: '/personas/lena.jpg', km: 6,
    prompts: [{ q: 'Typical weeknight', a: 'Pottery class on Tuesdays. The rest is me pretending I will go to bed early.' }],
    interests: ['Pottery', 'Coffee', 'Podcasts'],
  },
  {
    id: 'arjun', name: 'Arjun', age: 32, job: 'Civil engineer', photo: '/personas/arjun.jpg', km: 4,
    prompts: [{ q: 'Green flags I look for', a: 'You say hi to dogs before you say hi to me. Fair enough.' }],
    interests: ['Hiking', 'Cricket', 'Cooking'],
  },
  {
    id: 'maya', name: 'Maya', age: 29, job: 'Data analyst', photo: '/personas/maya.jpg', km: 3,
    prompts: [{ q: 'My most irrational fear', a: 'Escalators that are switched off. Something about them is wrong.' }],
    interests: ['Karaoke', 'Travel', 'Art galleries'],
  },
  {
    id: 'theo', name: 'Theo', age: 33, job: 'Chef', photo: '/personas/theo.jpg', km: 2,
    prompts: [{ q: "I'll fall for you if", a: 'You let me cook for you and you are honest about the salt.' }],
    interests: ['Baking', 'Cycling', 'Live music'],
  },
  {
    id: 'rosa', name: 'Rosa', age: 30, job: 'Nurse', photo: '/personas/rosa.jpg', km: 1,
    prompts: [{ q: 'The key to my heart is', a: 'Knowing me before I have to explain myself.' }],
    interests: ['Swimming', 'Gardening', 'Thrifting'],
  },
]
