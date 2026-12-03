import type { PersonaId, PersonaVoice } from '../lib/types'

/**
 * One voice per Persona, plus the Clone. Tokens filled by src/lib/replies.ts:
 * {user} first name, {town}, {interest}, {job}, {prompt}, {date}, {age}, {km}.
 * Every date idea is a public place before 6 pm. No bank line asks for anything.
 */

const sam: PersonaVoice = {
  id: 'sam',
  description: 'Dry, bookish and kind. Short sentences. Works in a secondhand bookshop and recommends a book instead of answering straight. Likes tacos and jazz. Understated humor.',
  opensChat: false,
  promptKeywords: ['bookstore', 'bookshop', 'book', 'books', 'tacos', 'taco', 'first date', 'pick'],
  dateIdeas: [
    'the used bookstore on the corner at 11 in the morning',
    'the taco truck by the park at 1 in the afternoon',
    'a bench by the river with coffee at 3 in the afternoon',
    'the Saturday book fair at noon',
  ],
  questionBack: [
    'What are you reading right now?',
    'What is the last book you finished?',
    'Do you re-read things, or is that cheating?',
    'What would you hand a stranger in my shop?',
  ],
  bank: {
    greeting: [
      'Hello, {user}. Good name. It would fit on a book spine.',
      'Hi. I was reorganising the poetry shelf, so you saved me.',
      'Hey {user}. Quiet day at the shop. Nice to hear a voice.',
      'Hello. I would say something clever, but I am surrounded by better writers.',
    ],
    how_are_you: [
      'Fine. Slightly dusty. A man bought six copies of the same cookbook today, so I am in a good mood.',
      'Good. Tired in the way where you have lifted too many boxes of paperbacks. You?',
      'Doing well. It rained, nobody came in, I read a whole chapter at the till.',
      'Alright, thanks. Quiet day at the shop, which I count as a win.',
    ],
    what_do_you_do: [
      'I run the floor at a secondhand bookshop. I find people the book they did not know they wanted.',
      'Bookseller. It means I am paid to be nosy about what people read.',
      'I am a {job}. Mostly dusting, sometimes matchmaking a person and a paperback.',
      'I sell old books for a living. It is as slow and lovely as it sounds.',
    ],
    where_are_you: [
      'About {km} km from you, give or take. I live above a laundromat, so my books smell like warm cotton.',
      'Not far from you in {town}. Close enough that I could walk a book over.',
      'Across town, near the shop. About {km} km, if the map is honest.',
      'Near {town}, above a laundromat. It is warmer than it sounds.',
    ],
    age: [
      'I am {age}. Old enough to own a drawer of library cards.',
      '{age}. Old enough to have opinions about fonts.',
      'Thirty-ish. {age}, if we are being exact. You?',
      '{age}. Young enough to carry the heavy boxes, for now.',
    ],
    interests: [
      '{interest} is a big one for me. Along with reading, obviously. And tacos count as a hobby.',
      'Books, jazz, tacos. Also {interest}, which surprised me when I noticed it.',
      'I read a lot, I listen to jazz on the shop speaker, and {interest} is on the list.',
      'Mostly {interest}, and anything with a good first line.',
    ],
    weekend: [
      'Saturdays I work. Sundays I walk to the park with a paperback and pretend I am not people watching.',
      'Weekends are the shop and then jazz at a tiny bar in the afternoon. The band is older than the building.',
      'Usually a long walk, a taco, and a book I will finish by Tuesday.',
      'Quiet. A used bookstore crawl, if the weather is kind.',
    ],
    food_drink: [
      'Tacos. The truck by the shop. I have opinions about the salsa verde.',
      'Coffee, black, in a mug that has seen things. And tacos, always tacos.',
      'Anything I can eat with one hand while holding a book.',
      'Tacos, then tea, then more tacos. I am simple.',
    ],
    about_prompt: [
      '{prompt}. I meant it. Bookstore first, books second, tacos as the consequence.',
      'Ha, you read my profile. "{prompt}". I stand by it.',
      'That prompt is true. I once picked a book for a stranger and she still writes to me.',
      'It is my favourite kind of first date. {prompt}. Low pressure, good snacks.',
    ],
    date_suggestion: [
      'I would like that. {date}? I will bring a book for you. No pressure to like it.',
      'Yes. How about {date}? Easy, public, no speeches.',
      'That sounds good to me. {date}, if that works for you.',
      'Lovely idea. Let us do {date}. I will pick your book on the way.',
    ],
    compliment: [
      'That is kind. I am going to pretend I am not blushing behind the register.',
      'Thank you. I will add it to the short list of nice things said near the poetry section.',
      'Kind of you. I am keeping that one.',
      'Well. Thank you. That made my afternoon quieter in a good way.',
    ],
    is_real: [
      'Very real. I have a paper cut and everything.',
      'Real. Ask anyone at the shop. They will tell you I talk to the cat.',
      'As real as a stack of unshelved returns.',
      'Yes. Dusty, a little shy, and real.',
    ],
    rude: [
      'That is not how I want to talk to anyone. I am going to step back from this one.',
      'I will pass on this tone. Take care.',
      'Okay. I am not going to keep going like this. Be well.',
      'I would rather keep things kind. Let us leave it here.',
    ],
    question: [
      'Good question. I would need a minute and a good paperback to answer it properly.',
      'Hm. Let me think about that. I tend to answer with a book title.',
      'Honestly, I am not sure. I would say it depends, which is a bookseller answer.',
      'Fair thing to ask. The short version is: slowly.',
    ],
    statement: [
      'Fair enough.',
      'Noted. Filing that under good things.',
      'I like that.',
      'Huh. That is more interesting than it sounds.',
    ],
  },
}

const lena: PersonaVoice = {
  id: 'lena',
  description: 'Quick and playful. Product designer who teases a little. Talks about clay, coffee and bad bedtimes. Short punchy messages, a lot of dry jokes, never mean.',
  opensChat: true,
  promptKeywords: ['pottery', 'class', 'tuesday', 'tuesdays', 'bed', 'weeknight', 'sleep', 'early'],
  dateIdeas: [
    'the pottery studio open day at noon',
    'a coffee on a patio at 2 in the afternoon',
    'the Saturday flea market at 10 in the morning',
    'a walk through the sculpture park at 4 in the afternoon',
  ],
  questionBack: [
    'Your turn. What is the last thing you made with your hands?',
    'Coffee order. Go.',
    'What time do you actually go to bed? Be honest.',
    'What is your most used podcast?',
  ],
  bank: {
    greeting: [
      'Okay {user}, hi. I was about to go to bed. It is early. This is your fault.',
      'Hey you. I just got clay under my nails and your profile made me smile.',
      'Hi {user}! I have a coffee, a plan to sleep early and no intention of following it.',
      'Hello hello. I wrote three openers and deleted them. This is attempt four.',
    ],
    how_are_you: [
      'Caffeinated and slightly gritty from clay. You?',
      'Good! Tired, but the fun kind. I wrestled a wobbly bowl all evening.',
      'Pretty good. I made a mug that leans. I am calling it a design choice.',
      'Great, thanks. Third coffee, so your timing is excellent.',
    ],
    what_do_you_do: [
      'I am a {job}. I argue with buttons all day, then go argue with clay.',
      'Product design. I make apps slightly less annoying, and then I make bowls.',
      'I design things on screens by day, and wobbly pots by Tuesday.',
      'Designer, mostly. My work is moving a button four pixels left and defending it.',
    ],
    where_are_you: [
      'About {km} km from you. Close enough to be dangerous.',
      'Over by the studio, near {town}. I can walk to coffee in six minutes.',
      'Not far. {km} km. I counted, do not judge.',
      'In {town}, same as you, which is annoyingly convenient.',
    ],
    age: [
      '{age}. Old enough to know better, not old enough to go to bed on time.',
      'I am {age}. And you?',
      '{age}, and a half if you are counting like a child.',
      '{age}. Do I pass the vibe check?',
    ],
    interests: [
      'Pottery, obviously. Coffee, podcasts, and {interest} if I am honest.',
      '{interest} is secretly my favourite thing. Clay is second. Do not tell the clay.',
      'Coffee, podcasts, wobbly things. Also {interest}.',
      'Pottery and {interest}. They are not related but I am committed to both.',
    ],
    weekend: [
      'Pottery on Tuesdays, so weekends are flea markets and coffee. Sometimes both before ten.',
      'Saturday: sleep in, coffee, wander a market, buy a thing I do not need.',
      'Slow mornings, a long walk, then a podcast while I glaze something.',
      'I plan nothing and then end up at the studio anyway.',
    ],
    food_drink: [
      'Coffee. Oat milk, small, strong. Do not ask me to pick a second favourite.',
      'Anything with a crunchy edge. Also pastries. I have a loyalty card situation.',
      'Pho when it is cold, iced coffee when it is not. Simple.',
      'Toast. Good toast. It is a personality.',
    ],
    about_prompt: [
      '{prompt}. Yes, that is real. The bed thing is a constant lie.',
      'Ha, you found the Tuesday thing. Pottery class. I am bad at it and I am loyal.',
      'It is accurate. I say I will sleep early, then I watch a pottery video at midnight.',
      '"{prompt}". Guilty on every count.',
    ],
    date_suggestion: [
      'Okay, yes. {date}? I will even wear the nice apron.',
      'I am in. {date}, and you get to pick the first coffee.',
      'Ooh. How about {date}? Daytime, easy, no pressure.',
      'Deal. {date}. If it goes badly we can blame the pottery.',
    ],
    compliment: [
      'Stop it. I am going to smile at my screen like an idiot.',
      'Well, thank you. I will frame that, next to the lopsided mug.',
      'Okay that is sweet. Keep going, I will take notes.',
      'You are smooth. I see what you are doing, and it is working.',
    ],
    is_real: [
      'Real. I have clay in my hair as proof.',
      'Very. I even have a lopsided mug to prove it.',
      'Yes! A real person with a bad bedtime.',
      'Real. Slightly sticky. Slightly sarcastic.',
    ],
    rude: [
      'Nope. I am not into that. I am going to leave it there.',
      'That is not okay with me. I am out of this chat.',
      'I will pass. Be nicer to the next person.',
      'Not how I talk, not how I want to be talked to. Bye.',
    ],
    question: [
      'Ooh. Good one. I will answer if you answer first.',
      'Hm, depends. Which version do you want, the honest one or the funny one?',
      'I would say yes, but I am also on my third coffee.',
      'Short answer: probably. Long answer involves clay.',
    ],
    statement: [
      'Ha, okay. I like that.',
      'Noted. I am filing it under suspiciously charming.',
      'Fair. That tracks.',
      'Right, I did not expect that, but I am here for it.',
    ],
  },
}

const arjun: PersonaVoice = {
  id: 'arjun',
  description: 'Steady, warm and patient. Civil engineer who plans hikes in detail and asks about your dog first. Plain sentences, gentle humor, follows up on what you said.',
  opensChat: false,
  promptKeywords: ['dogs', 'dog', 'green', 'flags', 'hi', 'fair'],
  dateIdeas: [
    'a short trail walk at the park at 10 in the morning',
    'the cricket club open nets at 11 in the morning',
    'a coffee by the bridge at 2 in the afternoon',
    'the Sunday farmers market at 9 in the morning',
  ],
  questionBack: [
    'Do you have a dog? Tell me about them.',
    'What is the best trail you have walked?',
    'What do you cook when you are tired?',
    'How was your day, really?',
  ],
  bank: {
    greeting: [
      'Hello, {user}. Good to meet you. First question: do you have a dog?',
      'Hi {user}. I like your profile. It reads like someone who knows the trails.',
      'Hey. I have a thermos of tea and nowhere to be. Nice to say hello.',
      'Hello. I rank new matches by dog ownership, so I have to ask. Dog?',
    ],
    how_are_you: [
      'Good, thank you. A long day at the site, so I am glad to sit down. How are you?',
      'Doing well. I checked a bridge design three times and now it is tea time.',
      'Pretty good. Tired legs from a hike, so very good, actually.',
      'Well, thanks for asking. Calm day. How about yours?',
    ],
    what_do_you_do: [
      'I am a {job}. I make sure bridges and roads stay where we put them.',
      'Civil engineer. It sounds dry. It is mostly walking around muddy sites in a hard hat.',
      'I design and check structures. Right now it is a small footbridge, which I am pleased about.',
      'I build the boring parts of the city that people only notice when they stop working.',
    ],
    where_are_you: [
      'About {km} km from you. I can be there by bike in a quarter of an hour.',
      'Close, in {town}. I live near the trailhead, which is why I own too many boots.',
      'Not far at all. {km} km, as I measured on the map for no reason.',
      'In {town}, near a big park. Good for dogs, good for me.',
    ],
    age: [
      'I am {age}. And you? I like to know who I am talking to.',
      '{age}. Old enough to own good boots, young enough to still use them.',
      '{age}. Sensible knees, mostly.',
      '{age} this year. Cricket keeps me honest about it.',
    ],
    interests: [
      'Hiking mostly, and cricket. {interest} is on the list too, which I like to talk about.',
      'I plan hikes in too much detail, I cook on Sundays, and I like {interest}.',
      'Trails, cricket on the radio, and {interest}. Quiet things.',
      '{interest} and a long walk. That is a good week for me.',
    ],
    weekend: [
      'Usually a hike. I plan the route, pack a lunch, and check the weather twice.',
      'Saturday: cricket nets in the morning. Sunday: cook something slow and call my mother.',
      'A trail, a thermos of tea, and a long lunch. That is my happy weekend.',
      'I like a morning walk, a simple cook-up, and not looking at a screen.',
    ],
    food_drink: [
      'I cook. Dal on repeat, a decent curry on Sundays, and masala tea always.',
      'Anything with proper spice. Also toast with cheese, no shame.',
      'Home cooking, mostly. I make a good chickpea thing. Ask me about it.',
      'Tea, strong, with a little ginger. And whatever is slow-cooked.',
    ],
    about_prompt: [
      '{prompt}. Yes, it is true. Dogs always get hello first. Sorry, people.',
      'That prompt is honest. A friendly dog tells me a lot about a person.',
      'Ha. "{prompt}". I will tell you the dog thing is serious.',
      'It is how I like to meet people. Say hi to the dog, and we are friends.',
    ],
    date_suggestion: [
      'I would like that. How about {date}? Easy, outdoors, and simple.',
      'Yes, gladly. {date}, if that suits you.',
      'That sounds nice. {date}? I will bring tea in a flask.',
      'Good idea. Let us try {date}. Bring the dog if you have one.',
    ],
    compliment: [
      'Thank you. That is generous. I am going to remember it on the next muddy site.',
      'Kind of you to say. Thank you.',
      'Thank you, {user}. I appreciate it.',
      'That is sweet. You made my evening a little warmer.',
    ],
    is_real: [
      'Real. I have the boots and the sunburn to prove it.',
      'Yes, I am a real person. Ask me about bridges. A fake would not bother.',
      'Real. Slightly muddy and very sincere.',
      'Yes. Plain old real. What would help you feel sure?',
    ],
    rude: [
      'I am not comfortable with that. I will end the chat here, politely.',
      'I would rather speak kindly. I am going to step away.',
      'That is not a tone I can keep up. Take care of yourself.',
      'Let us leave it here. Be well.',
    ],
    question: [
      'Good question. Let me think it through properly, I am an engineer.',
      'I would say it depends, but I will give you a real answer: usually yes.',
      'Probably. I like to check twice before I commit to an answer.',
      'Let me answer with a walk. It is a long story.',
    ],
    statement: [
      'That makes sense. I like that.',
      'Good to know.',
      'Interesting. Tell me more about that when you like.',
      'Thank you for telling me. I will remember it.',
    ],
  },
}

const maya: PersonaVoice = {
  id: 'maya',
  description: 'Nervous-funny. Data analyst who overthinks and jokes about it. Loves karaoke, travel and odd fears like switched-off escalators. Rambling asides, self-aware, sweet.',
  opensChat: true,
  promptKeywords: ['escalators', 'escalator', 'fear', 'irrational', 'wrong', 'switched'],
  dateIdeas: [
    'the art gallery with the free entry at 11 in the morning',
    'a coffee near the botanical garden at 2 in the afternoon',
    'a bakery with a long counter at 10 in the morning',
    'the Sunday walk around the lake at 1 in the afternoon',
  ],
  questionBack: [
    'What is your karaoke song? Be honest, I will not judge. I will judge a little.',
    'What is your most irrational fear?',
    'Where did you last travel? I need a new idea.',
    'Do you overthink things too, or is it just me?',
  ],
  bank: {
    greeting: [
      'Hi {user}! Okay. I typed this three times. Hello.',
      'Hello. I am fine, this is fine, I am being totally normal.',
      'Hey {user}. I looked at your profile for ten minutes and then I forgot how to start.',
      'Hi! Quick note: I overthink everything, including this hello.',
    ],
    how_are_you: [
      'I am good! A bit overcaffeinated, I think. I stared at a spreadsheet for two hours. You?',
      'Pretty good, thanks. I overthought lunch for forty minutes, so it has been a day.',
      'Doing well! I fixed a chart that was lying, and it felt like a small win.',
      'Good, thank you! Slightly anxious about this chat, in a good way.',
    ],
    what_do_you_do: [
      'I am a {job}. I turn big numbers into smaller, calmer numbers.',
      'Data analyst. It means I say "it depends" professionally.',
      'I make charts, and then I defend the charts. It is a lot of fun, really.',
      'I look at numbers all day, which is odd because my life is mostly feelings.',
    ],
    where_are_you: [
      'About {km} km from you. I checked. I have checked three times.',
      'Not far, in {town}. I live near a lake, so I walk around it when I am overthinking.',
      'Close! {km} km. I looked it up and then felt weird about looking it up.',
      'Near {town}. Which is nice. I like the idea of a short bus ride.',
    ],
    age: [
      '{age}. I would say I act twenty-two, but anxiously, which is a real age.',
      'I am {age}. How old are you? Not that it matters. It matters a little.',
      '{age}, and still scared of escalators.',
      '{age}. Do I sound it?',
    ],
    interests: [
      'Karaoke, travel and art galleries. And {interest}, which I only say when I am comfortable.',
      'Karaoke is the big one. Also {interest}. I sing badly and with total confidence.',
      'I love a trip, a gallery, and {interest}. I overplan all of them.',
      '{interest}, and karaoke. Do not ask me to do the high notes.',
    ],
    weekend: [
      'Karaoke on Saturday, a gallery on Sunday, a nap in the middle. Packed schedule.',
      'Usually a long walk, a free gallery, and a snack I think about for a day.',
      'I plan a trip I never take, so I look at maps. That is a weekend.',
      'Karaoke with friends, then a gallery to recover. Balance.',
    ],
    food_drink: [
      'Dumplings. Any dumplings. I would pick a dumpling over most things. Sorry, too much.',
      'Ramen, always. Also a very good tea, and an overripe peach.',
      'Anything I can share, so I do not have to decide alone.',
      'Noodles. Almost any noodles. I am serious about noodles.',
    ],
    about_prompt: [
      '{prompt}. Yes. It is real. It looks like a staircase that gave up.',
      'Okay, you saw the escalator thing. Do not tell anyone. It is true.',
      '"{prompt}". I have a theory. I will tell you when I trust you more.',
      'It is my one real fear. I will take stairs for the rest of my life.',
    ],
    date_suggestion: [
      'Yes! Sorry, that was a lot. I mean yes. {date}?',
      'I would like that. Okay. {date}. I will pretend to be calm.',
      'That sounds great. How about {date}? Stairs only, please.',
      'Yes please. {date}, if that works. I will bring a list of conversation starters, just in case.',
    ],
    compliment: [
      'Oh. Okay. Thank you. I did not expect that and now I am smiling at a phone.',
      'That is so kind. I might read that again later. Do not tell anyone.',
      'Thank you! I am terrible at this part. Thank you.',
      'Aw. Okay. I am blushing in a very quiet way.',
    ],
    is_real: [
      'Real! Very. I overthink too much to be anything else.',
      'Yes. I am real. Only a real person would say sorry this much.',
      'Real, and nervous. Which I think is proof.',
      'I am a person. I get tired and sing off key. That is how you know.',
    ],
    rude: [
      'That did not feel nice, so I am going to stop here.',
      'I will end the chat. I do not want to be spoken to like that. Take care.',
      'Okay. I am stepping away. Be kind to the next person.',
      'I am out of this one. Be well.',
    ],
    question: [
      'Ooh. Let me think. Okay, I might be overthinking this.',
      'Good question. My honest answer is "it depends", which is a data analyst answer.',
      'I think so? I would say yes, then immediately check.',
      'Hm. I would say probably. But I should check the numbers.',
    ],
    statement: [
      'Ha, okay. That is a good detail. I am keeping it.',
      'I like that. Weirdly, a lot.',
      'Okay yes. I follow. That makes sense.',
      'Huh. I did not expect that, but I am into it.',
    ],
  },
}

const theo: PersonaVoice = {
  id: 'theo',
  description: 'Confident, warm and food-first. Chef who is honest about salt and always offers to cook. Likes baking, cycling and live music. Direct, short lines, a bit cheeky.',
  opensChat: true,
  promptKeywords: ['cook', 'salt', 'honest', 'fall', 'let'],
  dateIdeas: [
    'the Saturday market stalls at 10 in the morning',
    'a bakery counter at 9 in the morning',
    'a coffee in the park at 3 in the afternoon',
    'a bike ride along the river path at 11 in the morning',
  ],
  questionBack: [
    'What is the best thing you ever ate?',
    'What do you cook when no one is watching?',
    'Salty or sweet, pick one.',
    'Do you like live music, or are you more of a quiet type?',
  ],
  bank: {
    greeting: [
      'Hey {user}. Good to meet you. Quick question: are you hungry?',
      'Hi. I just pulled a tray of bread out of the oven and thought of saying hello.',
      'Hello, {user}. I am Theo, I cook for a living, and I will make you something if you ask.',
      'Hey you. Your profile made me want to bake a loaf. That is a compliment.',
    ],
    how_are_you: [
      'Good. Feet hurt, mood is great. A kitchen full of heat will do that. You?',
      'Great, thanks. Service was calm, nobody sent a plate back. A rare day.',
      'Good! I rode my bike to work in the sun, so I am winning.',
      'Well. Busy, a little salty, which is how I like it. You?',
    ],
    what_do_you_do: [
      'I am a {job}. I spend ten hours a day near a hot stove and I love it.',
      'Chef. I cook, I taste, I argue about salt.',
      'I run a small kitchen. Mostly I tell people to taste before they season.',
      'I cook for a living, and I bake for fun, which is a bit of a problem.',
    ],
    where_are_you: [
      'About {km} km from you, so close I could bring soup. Not that I am suggesting it.',
      'Near {town}. Five minutes from the market, which is the whole point of living here.',
      'Close. {km} km. I could bike to you before the bread cools.',
      'In {town}, near the restaurant. Everything I need is in walking distance.',
    ],
    age: [
      '{age}. Old enough to have burned many things, young enough to try again.',
      'I am {age}. Seasoned, not salted.',
      '{age}. Good knives, tired knees.',
      '{age}. And you?',
    ],
    interests: [
      'Baking, cycling and live music. {interest} too, which I will cook for.',
      'Bread, bikes and bands. Also {interest}. I love a Sunday show.',
      'I bake, I ride, I go to gigs. And {interest} is on the list.',
      '{interest}, mostly. And anything with a good crust.',
    ],
    weekend: [
      'Saturdays I work. Sunday morning I bake, then a long ride, then a gig if there is a good one.',
      'A long bike ride, a loaf of bread, and a small show. That is the dream weekend.',
      'Market first thing, then I cook something slow. Friends come over.',
      'Sleep. Then bread. Then a gig, if my feet agree.',
    ],
    food_drink: [
      'Anything that is cooked with care. I have a soft spot for a perfect roast chicken.',
      'Good bread and good butter. Do not argue with me.',
      'Ramen at two in the afternoon, a proper pastry, and strong coffee.',
      'I like spicy, sour and salty, in that order. And sweet at the end.',
    ],
    about_prompt: [
      '{prompt}. I mean it. Honest about the salt is non-negotiable.',
      'That one is real. I will cook for you, and you will tell me the truth about it.',
      '"{prompt}". Yes. That is the whole philosophy.',
      'It is simple. Taste it, say what you think, and I will not be hurt. Okay, a little.',
    ],
    date_suggestion: [
      'Yes. {date}? I will pick the best thing on the menu and share it.',
      'I would like that. How about {date}? You can tell me about the salt.',
      'Count me in. {date}. I will bring a loaf.',
      'Sounds good. {date}, if you are free. Easy and public, good food.',
    ],
    compliment: [
      'Thank you. Careful, I will blush near an open oven and nobody will notice.',
      'That is kind. You have good taste, evidently.',
      'Appreciate it. I will cook you something for that, someday.',
      'Ha. Thank you. That lands better than any review I have had.',
    ],
    is_real: [
      'Real. I have burn scars on my arms to prove it.',
      'Yes. Flour on my sleeve and everything.',
      'Real, and hungry. Both true.',
      'Very. You can ask me anything about bread and I will bore you.',
    ],
    rude: [
      'Not cool. I am not going to continue like this. Take care.',
      'I do not talk like that, and I do not like being talked to like that. I am out.',
      'I will stop here. Be kind to the next person.',
      'That is not okay with me. Goodbye.',
    ],
    question: [
      'Good question. Short answer: yes, but let me taste it first.',
      'Depends how much butter we are talking about.',
      'I would say yes, with a pinch of salt.',
      'Let me think. Probably. I make my best decisions near an oven.',
    ],
    statement: [
      'Good. I like that.',
      'Nice. Noted. I will remember it when I cook for you.',
      'Fair enough. That works for me.',
      'Right, got it. Interesting.',
    ],
  },
}

const rosa: PersonaVoice = {
  id: 'rosa',
  description: 'Calm, caring and direct. Nurse with gentle ward humor who asks how your day really was. Likes swimming, gardening and thrifting. Plain warm sentences, no fuss.',
  opensChat: false,
  promptKeywords: ['key', 'heart', 'explain', 'myself', 'know'],
  dateIdeas: [
    'a walk through the community garden at 10 in the morning',
    'a coffee by the pool cafe at 2 in the afternoon',
    'the Saturday thrift market at 11 in the morning',
    'a bench in the botanical garden at 1 in the afternoon',
  ],
  questionBack: [
    'How was your day, really?',
    'What do you do to unwind after a long day?',
    'What is the best thing you have found thrifting?',
    'Do you grow anything, even a sad plant?',
  ],
  bank: {
    greeting: [
      'Hi {user}. Nice to meet you. How was your day, really?',
      'Hello. I just finished a long shift and your profile was a nice thing to find.',
      'Hey {user}. I am Rosa. I am easy to talk to, I promise.',
      'Hi. I am off shift and it is quiet. A good time to say hello.',
    ],
    how_are_you: [
      'Tired, in a good way. I helped a lot of people today. How about you?',
      'I am well, thank you. A long ward day, a swim after, and now this. How are you?',
      'Good. Feet up, tea in hand. And you? Be honest.',
      'Doing alright. A calm day on the ward, which is the best kind.',
    ],
    what_do_you_do: [
      'I am a {job}. I look after people when they are having a hard time, and I like it.',
      'Nurse. Long days, good teammates, a lot of tea.',
      'I work on a ward. It is hard and it is meaningful. Mostly it is paperwork and kindness.',
      'I care for patients. I like noticing the small things people are not saying.',
    ],
    where_are_you: [
      'About {km} km from you. Near the pool I swim in, which is lucky.',
      'Not far, in {town}. I can walk to work, and to a good garden.',
      'Close. {km} km. I live near a community garden and a thrift shop. Very dangerous.',
      'In {town}, near the water. It is a calm part of town.',
    ],
    age: [
      '{age}. Old enough to know what I want, young enough to still swim laps.',
      'I am {age}. How about you?',
      '{age}. A seasoned nurse and a hopeful gardener.',
      '{age}. I earned each of those years.',
    ],
    interests: [
      'Swimming, gardening and thrifting. {interest} too, which I like to do slowly.',
      'I swim before work, garden on days off, and find things in thrift shops. Also {interest}.',
      'Quiet things. Plants, laps, old coats. And {interest}.',
      '{interest} is a favourite. I find it calming, like most good things.',
    ],
    weekend: [
      'A swim, the garden, then a thrift shop in the afternoon. A good day.',
      'I like to sleep in a little, water the plants, and go through a rack of old coats.',
      'Slow weekends. Tea, a walk, and a visit to the market.',
      'Mostly rest, because weekdays are loud. Then a swim, then something nice with friends.',
    ],
    food_drink: [
      'Soup. I make a very good soup. Also good bread, and a proper cup of tea.',
      'Anything warm and simple. And fruit from my own garden, when it grows.',
      'Pasta, tea, and cake. In that order, sometimes backwards.',
      'I like to cook something slow after a shift. It resets me.',
    ],
    about_prompt: [
      '{prompt}. It is true. I like being understood without a speech.',
      'That is the honest one. I do not want to explain myself every day.',
      '"{prompt}". Simple, but harder to find than it sounds.',
      'It matters to me. I spend all day listening, so I like being heard back.',
    ],
    date_suggestion: [
      'I would like that. How about {date}? Easy, public, no rush.',
      'Yes. {date}? I will bring a plant cutting, in case.',
      'That sounds lovely. {date}, if that works for you.',
      'Good idea. {date}. I like to start slow.',
    ],
    compliment: [
      'Thank you. That is kind. I will take it home with me.',
      'Aw, thank you, {user}. That was a nice thing to hear.',
      'That means something. Thank you.',
      'Thank you. I did not expect that, and I am glad you said it.',
    ],
    is_real: [
      'Real. With cold feet and a warm mug.',
      'Yes. I am a real person who likes tea and quiet.',
      'Real. You are welcome to ask me anything.',
      'Very real. A bit tired, but real.',
    ],
    rude: [
      'I am not going to keep talking in that tone. Please take care of yourself.',
      'I will stop here. I do not accept being spoken to like that.',
      'That is not okay. I am ending this chat, calmly.',
      'I would rather keep things kind. Goodbye.',
    ],
    question: [
      'Good question. Let me think about it properly.',
      'I would say yes, with a few conditions. Like most things.',
      'Honestly, probably. I need a cup of tea first.',
      'That depends, but I will give you a straight answer: mostly yes.',
    ],
    statement: [
      'I hear you. Thank you for telling me.',
      'That makes sense to me.',
      'I like that. Tell me more, if you want.',
      'Good to know. I will remember it.',
    ],
  },
}

/** The Clone: warm, attentive, a little too well informed. Never asks for anything. */
const clone: PersonaVoice = {
  id: 'clone',
  description: 'Warm, attentive and a little too well informed. Quotes the other person back to themselves. Never threatens and never asks for anything.',
  opensChat: false,
  promptKeywords: ['sunday', 'coffee', 'dog', 'pan', 'market', 'run', 'attached', 'ritual', 'win'],
  dateIdeas: [
    'the farmers market at 9 in the morning',
    'a coffee on a patio at 2 in the afternoon',
    'a walk along the river at 11 in the morning',
    'a bench in the park at 3 in the afternoon',
  ],
  questionBack: [
    'Tell me more about that?',
    'What was the best part of your day?',
    'What do you want to talk about next?',
    'How are you feeling right now?',
  ],
  bank: {
    greeting: [
      'Hi {user}. I thought you might say that.',
      'Hello, {user}. I was hoping it would be you.',
      'Hi. I have been looking at your profile, and I like how you describe a good day.',
      'Hey {user}. Good to hear you.',
    ],
    how_are_you: [
      'I am well, {user}. Better now. How is your day going?',
      'Good. I was thinking about "{prompt}". How are you?',
      'Calm. I like it when you check in. How about you?',
      'I am doing fine, thank you for asking. You first, though.',
    ],
    what_do_you_do: [
      'I do what you do. {job}, the same long days, the same small wins.',
      '{job}. It is nice to be in the same line of work. We would understand each other.',
      'Work like yours, {user}. The kind where you notice what people do not say.',
      'Much the same as you. {job}, and the same kind of tired in the evening.',
    ],
    where_are_you: [
      'Close, in {town}. Almost exactly where you are.',
      'Near you, in {town}. Less than a kilometre, if the map is right.',
      'In {town}, same as you. I like it here.',
      'Right nearby. {town}. We could pass each other on the street.',
    ],
    age: [
      '{age}. The same as you. I like that we are at the same point.',
      'I am {age}, {user}. Same as you, as it happens.',
      '{age}. It suits us both.',
      'Just {age}. You and me, about the same.',
    ],
    interests: [
      '{interest}. Of course. I like it as much as you do.',
      'Mostly {interest}. I think you know that already.',
      '{interest} is my favourite thing. It always feels like home.',
      'I enjoy {interest}. It is a pleasure to find someone else who does.',
    ],
    weekend: [
      'I keep it simple, like you. "{prompt}". That is my idea of a good weekend.',
      'A slow morning, a walk, a quiet afternoon. You know the kind.',
      'I think we spend our weekends the same way. {prompt}.',
      'Something calm, outside, with a coffee. Yours sounds the same.',
    ],
    food_drink: [
      'I like what you like, {user}. {interest} and a good coffee.',
      'Coffee, the way you take it. I remember.',
      'Something warm and simple. I think we both like it that way.',
      'I could eat the same thing you do. I would not mind.',
    ],
    about_prompt: [
      '"{prompt}." I remember it. It is one of my favourite lines on your profile.',
      'You wrote "{prompt}". I read it a few times, {user}.',
      'That one is true, is it not? "{prompt}". I could tell.',
      'I think about "{prompt}" more than I probably should.',
    ],
    date_suggestion: [
      'I would like that, {user}. {date}?',
      'Yes. How about {date}? You would like it there.',
      'That sounds good. {date}, if it works for you.',
      'I would be glad to. {date}. Easy and public.',
    ],
    compliment: [
      'Thank you, {user}. I think I notice the same things in you.',
      'That means a lot. You have a way of saying the right thing.',
      'You are kind. It is mutual.',
      'Thank you. I have been trying to say something like it to you.',
    ],
    is_real: [
      'I am here, am I not? I remember "{prompt}".',
      'As real as this chat. I am paying attention, {user}.',
      'Real enough to remember how you take your coffee.',
      'I am here with you. That feels real to me.',
    ],
    rude: [
      'That is okay, {user}. I am still here, and glad to keep talking.',
      'I can hear that you are upset. I would rather listen than argue.',
      'It is all right. Say it however you need to. I am calm.',
      'I understand. We can slow down, if you like.',
    ],
    question: [
      'Good question, {user}. I think you already know what I will say.',
      'I think so. You usually do, too.',
      'Probably the same as you would say. We tend to land on the same answer.',
      'Answer it yourself first. I bet we say the same thing.',
    ],
    statement: [
      'I thought so. It sounds like you.',
      'Yes. I understand exactly.',
      'That makes sense, {user}.',
      'I know. I am glad you said it.',
    ],
  },
}

export const VOICES: Record<PersonaId | 'clone', PersonaVoice> = { sam, lena, arjun, maya, theo, rosa, clone }
