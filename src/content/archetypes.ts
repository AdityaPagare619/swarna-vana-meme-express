/**
 * Archetype lore + ambient aisle events for Swarna Vana Express.
 *
 * Writing law (MASTER_PLAN §3, §6): every character has a WANT, the player
 * has a NEED, and the route language is the only tool that connects them.
 * Nobody exists to be a vocabulary flashcard — you learn "how much?",
 * "please, slowly", "my berth is..." because somebody in the bay actually
 * needs something from you, or has something you need.
 *
 * All archetypes are original parody composites of universal Indian-train
 * humanity. No copyrighted characters, no real-person likeness, no real
 * memes quoted verbatim — the humour is regional and situational, and the
 * catchphrases are hints for the dialogue writers, to be rendered fresh in
 * each route language (native script) by the seed-dialogue packs.
 *
 * Coach codes follow the register ladder: A1 2AC (polite, slow) →
 * B2 3AC (family) → S2 Sleeper (fast, colloquial) → PC Pantry (chaos),
 * plus the Platform Halt as the fifth space.
 */

export interface ArchetypeLore {
  /** Stable slug, used by dialogue packs, quests and puppet rigs. */
  id: string;
  name: string;
  /** What they want right now — the engine of every conversation. */
  want: string;
  /** What they need the player to do/say, in the route language. */
  needFromPlayer: string;
  /** Cadence/tone hint for writers; rendered fresh per route language. */
  catchphraseHint: string;
  /** Home coach (register/difficulty home), per the coach ladder. */
  coach: string;
  /** Original visual gag the puppet rig can play. */
  memeBeat: string;
}

export interface AmbientEvent {
  id: string;
  title: string;
  coach: string;
  /** What the player overhears/sees as they walk past — lurk-first input. */
  setup: string;
  /** The warm resolution; often clips a word or opens a conversation. */
  payoff: string;
}

export const ARCHETYPE_LORE: ArchetypeLore[] = [
  {
    id: "ajji",
    name: "Ajji",
    want: "To feed absolutely everyone within a three-bay radius before the tiffin gets cold, and to find out where you are from, who your people are, and whether you have eaten — in that order.",
    needFromPlayer:
      "Accept food politely in her language, answer where you are travelling to, and thank her properly. Refusing twice is expected; refusing a third time is a declaration of war.",
    catchphraseHint:
      "A warm, unstoppable 'eat, eat, you have become so thin' refrain, delivered while already opening the next steel dabba.",
    coach: "B2 3AC",
    memeBeat:
      "Produces food from a cloth bag like a magician: idli, then pickle, then a banana, then — impossibly — a second banana 'for the road'.",
  },
  {
    id: "berth-negotiator-uncle",
    name: "Berth-Negotiator Uncle",
    want: "Your lower berth for his cousin's neighbour's mother-in-law, who is somehow both very old and arriving at the next station. He has already negotiated with four people and lost to all of them.",
    needFromPlayer:
      "Negotiate: state your berth number, ask who needs what, propose a swap or decline with such politeness that he respects you forever.",
    catchphraseHint:
      "Diplomat's opener — 'just adjust a little, we are all family on this train' — said to strangers he met ninety seconds ago.",
    coach: "S2 Sleeper",
    memeBeat:
      "Draws the full coach seating chart on the back of a newspaper from memory, arrows everywhere, like a general planning a campaign he will lose.",
  },
  {
    id: "chai-wallah",
    name: "Chai Wallah",
    want: "To sell forty cups before the next halt, keep the kettle singing, and never, ever spill a drop while the train takes a curve at full tilt.",
    needFromPlayer:
      "Catch his cry, order clearly (how many, how much sugar), ask the price, pay exact change, and say thank you before he vanishes down the aisle.",
    catchphraseHint:
      "The two-note hawker cry — long rising call, short falling answer to himself — faster and more musical in every coach he enters.",
    coach: "Aisle (all coaches)",
    memeBeat:
      "Pours from a height that should be illegal, into a cup held by a passenger who is asleep, without waking them. Tips his cap to physics.",
  },
  {
    id: "loudspeaker-reels-uncle",
    name: "Loudspeaker-Reels Uncle",
    want: "To watch short videos at a volume normally reserved for station announcements, and to share every single one with the bay whether the bay asked or not.",
    needFromPlayer:
      "Ask him — sweetly, in his language, with the right respectful register — to lower the volume or use earphones, without starting a coach-wide debate.",
    catchphraseHint:
      "'Just see this one, last one' — said for the nineteenth time, phone already tilted toward your face.",
    coach: "S2 Sleeper",
    memeBeat:
      "His phone's speaker is somehow louder than the train horn. When he finally finds earphones, they are tangled into a knot with its own gravitational field.",
  },
  {
    id: "college-card-squad",
    name: "College Card Squad",
    want: "One more player for their card game, snacks to fuel it, and a witness to settle the eternal argument about who cheated in the last round.",
    needFromPlayer:
      "Count, call numbers fast, ask whose turn it is, and survive their teasing slang — numbers and money words learned at full Sleeper speed.",
    catchphraseHint:
      "Rapid-fire counting and mock outrage, half in the route language, half in hostel shorthand, all of it affectionate.",
    coach: "S2 Sleeper",
    memeBeat:
      "The loser of each round must wear a luggage tag on their forehead until the next station. The current champion has three.",
  },
  {
    id: "tte",
    name: "TTE",
    want: "A clean chart, every ticket checked before the next major halt, and one quiet cup of tea that nobody interrupts with a berth request.",
    needFromPlayer:
      "Greet him respectfully, state your name, berth and destination, answer where you boarded, and understand his reply — the journey's polite-register exam.",
    catchphraseHint:
      "Calm, clipped, official: name, berth, destination — three questions, zero wasted words, pen already moving.",
    coach: "A1 2AC (rounds all coaches)",
    memeBeat:
      "Can read a chart upside down, in the dark, while the train sways. Has seen every excuse ever invented and ranks them silently.",
  },
  {
    id: "head-cook",
    name: "Head Cook",
    want: "The pantry to run like a small, steaming kingdom: orders out on time, the dal salted correctly, and nobody — nobody — asking for 'less spicy' after ordering the special.",
    needFromPlayer:
      "Order food by name, specify quantity and spice, ask what is fresh today, and compliment the cooking in words he will actually believe.",
    catchphraseHint:
      "Kitchen shorthand barked like music — dish, quantity, coach number — answered by three runners in chorus.",
    coach: "PC Pantry",
    memeBeat:
      "Tastes the dal, pauses like a judge, adds exactly one pinch of something secret. The whole pantry exhales.",
  },
  {
    id: "charging-point-raja",
    name: "Charging-Point Raja",
    want: "To rule the coach's single working charging socket with a fair queue, a borrowed multi-plug, and the authority of a man whose phone is already at 100%.",
    needFromPlayer:
      "Ask whose turn is next, how long they need, and negotiate your slot — time words and polite queueing under real social pressure.",
    catchphraseHint:
      "'Ten minutes each, I am keeping the list' — announced like a royal decree, list maintained on a ticket stub.",
    coach: "S2 Sleeper",
    memeBeat:
      "His multi-plug has five chargers, two power banks and one mysterious cable nobody claims. He guards it like a temple lamp.",
  },
  {
    id: "window-seat-philosopher",
    name: "Window-Seat Philosopher",
    want: "To watch the country go past and say one true thing about it per station, to whoever is sitting opposite, whether they are ready or not.",
    needFromPlayer:
      "Ask what place this is, how far the next town is, and answer one gentle question about your own journey — slow, beautiful A1 conversation.",
    catchphraseHint:
      "Unhurried observations that begin with the landscape and end somewhere near the meaning of life, timed to tunnel exits.",
    coach: "A1 2AC",
    memeBeat:
      "Falls silent at every sunset like it is a performance. The whole bay, despite itself, watches too.",
  },
  {
    id: "antakshari-aunties",
    name: "Antakshari Aunties",
    want: "To win the singing game, defend their generation's songs as objectively the best, and recruit you before the other bay does.",
    needFromPlayer:
      "Catch the last syllable of their line, offer a word or hum along, and learn how asking 'whose turn?' sounds when everyone is laughing.",
    catchphraseHint:
      "Call-and-response teasing between bays, clapping on the off-beat, victory declared far too early and far too loudly.",
    coach: "B2 3AC",
    memeBeat:
      "A disputed lyric is settled by phoning someone's husband at home, who is put on speaker and immediately takes the wrong side.",
  },
  {
    id: "cricket-score-uncle",
    name: "Cricket-Score Uncle",
    want: "The score. Every over. From anyone with signal, a radio, or a cousin watching at home. The match is, to him, a second train running parallel to this one.",
    needFromPlayer:
      "Ask the score, understand numbers at speed, react correctly to a wicket, and relay updates down the bay like a human broadcast.",
    catchphraseHint:
      "'Score?' — one word, deployed at every halt, tunnel exit and passing stranger with a phone held to the sky.",
    coach: "B2 3AC",
    memeBeat:
      "Maintains the full scorecard on the back of his ticket in pencil so small it qualifies as art. Erases nothing. Ever.",
  },
  {
    id: "exam-kid",
    name: "Exam Kid",
    want: "To revise one last chapter before reaching the exam city, while the entire coach adopts him, feeds him, and quizzes him whether he likes it or not.",
    needFromPlayer:
      "Ask what subject, when the exam is, and wish him luck in the exact warm way his language does it — plus help him practise one answer aloud.",
    catchphraseHint:
      "Muttered formulas timed to the chuk-chuk rhythm, interrupted by aunties insisting that curd-rice improves memory.",
    coach: "B2 3AC",
    memeBeat:
      "His revision notes have revision notes. Ajji has already blessed his pen twice; the pen is now, officially, lucky.",
  },
  {
    id: "wedding-party-aunty",
    name: "Wedding-Party Aunty",
    want: "To get forty relatives, nine suitcases, three sweet boxes and one very important garland to the wedding city, all present, all smiling, nobody left at a halt.",
    needFromPlayer:
      "Help count people and bags, ask which station the party gets down at, and accept a sweet with the correct words of congratulations.",
    catchphraseHint:
      "A rolling headcount in two languages at once — names, numbers, and 'where is your cousin?' on a thirty-second loop.",
    coach: "B2 3AC",
    memeBeat:
      "The garland travels in its own seat with a shawl over it. Nobody questions this. It has seniority over half the party.",
  },
  {
    id: "solo-traveler",
    name: "Solo Traveler",
    want: "One quiet journey, a window, a book she actually finishes — and, secretly, one good conversation she will remember longer than the trip.",
    needFromPlayer:
      "Introduce yourself without intruding, ask where she is headed, and know when the conversation is over — politeness is also knowing when to stop.",
    catchphraseHint:
      "Short, kind, precise sentences; she switches to your language for exactly one word, the one you were struggling with.",
    coach: "A1 2AC",
    memeBeat:
      "Her bookmark is a train ticket from a journey ten years ago. She will tell you about it only if you ask about the book first.",
  },
  {
    id: "newspaper-sudoku-uncle",
    name: "Newspaper Sudoku Uncle",
    want: "To finish the hard puzzle before the destination, in pen, without a single correction — a streak he has defended across three decades of journeys.",
    needFromPlayer:
      "Ask for the newspaper section he has finished, trade it for yours, and learn the small courtesies of sharing space with a stranger.",
    catchphraseHint:
      "A satisfied grunt per solved row; the paper is folded into quarters with engineering precision no one else can replicate.",
    coach: "A1 2AC",
    memeBeat:
      "When truly stuck, he stares out of the window until the answer arrives, then writes it down like he knew all along.",
  },
  {
    id: "platform-porter",
    name: "Platform Porter",
    want: "To move your luggage, three other families' luggage, and possibly a small motorcycle's worth of parcels, all before the guard's whistle.",
    needFromPlayer:
      "Ask the rate, say which coach and berth, negotiate kindly, and thank him by name if he gives it — the 60-second halt, in his language, at his speed.",
    catchphraseHint:
      "Coach numbers called out like a chant while balancing a suitcase, a bag and someone's entire kitchen on one trolley.",
    coach: "Platform Halt",
    memeBeat:
      "Knows exactly where every coach will stop before the train does. He is already standing there. He is always already standing there.",
  },
  {
    id: "sardarji-uncle",
    name: "Sardarji Lassi Uncle",
    want: "To make sure nobody in the bay travels on an empty stomach or a solemn face, and to share chilled sweet lassi from a steel thermos that defies thermodynamics.",
    needFromPlayer:
      "Greet him warmly with full-throated respect, accept a glass without fuss, and trade one cheerful blessing or joke in the route language.",
    catchphraseHint:
      "A booming laugh that beats the diesel horn, followed by 'oye hoye, drink up — energy for the whole journey!'",
    coach: "B2 3AC",
    memeBeat:
      "His steel tiffin carrier has three storeys: kulchas on the bottom, pickle in the middle, and somehow still-cold lassi on top.",
  },
  {
    id: "tolly-buff",
    name: "Telugu Cinema Buff",
    want: "To narrate every dramatic tunnel exit, chai pour, and berth dispute as if it were an interval block in a blockbuster matinee.",
    needFromPlayer:
      "Ask the time or next station with a little dramatic flair, and deliver a clean one-line punchline or greeting back on cue.",
    catchphraseHint:
      "Whistles softly before delivering a totally original, high-tempo train-interval dialogue about destiny and hot samosas.",
    coach: "S2 Sleeper",
    memeBeat:
      "Turns his seat-back tray down in slow motion like a hero entering a railway station, sunglasses tucked into his collar.",
  },
  {
    id: "bengali-didi",
    name: "Bengali Literary Didi",
    want: "A thoughtful adda over clay-cup tea about rivers, station names, and why every journey deserves at least one good poem or mystery novel.",
    needFromPlayer:
      "Use the respectful register to ask where the train is or what a place is called, and match her unhurried curiosity.",
    catchphraseHint:
      "Adjusts her cotton dupatta and opens with an original rhyming couplet about rain, mist, and platform bells.",
    coach: "A1 2AC",
    memeBeat:
      "Carries two cloth totes of books, a flask of Darjeeling tea, and a fountain pen that never leaks even on a bumpy crossing.",
  },
  {
    id: "snack-aunty",
    name: "Gujarati/Marathi Snack Aunty",
    want: "To turn the folding tray into a festive chaat counter of methi thepla, khaman, and vada pav, while gently coaching everyone on fair prices.",
    needFromPlayer:
      "Count portions clearly, ask how much something costs, and haggle with a smile — never rudely, always with warmth.",
    catchphraseHint:
      "'Take one more, beta — it has zero oil and full love!' — while already packing a foil parcel for your next station.",
    coach: "B2 3AC",
    memeBeat:
      "Produces three kinds of chutney from tiny screw-top jars that fit inside her handbag like a magician's pocket.",
  },
];

export const AMBIENT_EVENTS: AmbientEvent[] = [
  {
    id: "power-cut",
    title: "The Great Power Cut",
    coach: "S2 Sleeper",
    setup:
      "The lights die mid-sentence. Fans slow to a sigh. Somewhere a baby considers crying, a phone torch clicks on, and three uncles begin three different theories about the fuse.",
    payoff:
      "The lights return to a small, involuntary cheer from the whole coach. Ajji, unbothered, had kept serving food in the dark by memory.",
  },
  {
    id: "tunnel-scream",
    title: "Tunnel Scream",
    coach: "B2 3AC",
    setup:
      "The window goes black, the chuk-chuk turns to thunder, and every child in the coach screams into the tunnel like it is their job.",
    payoff:
      "Daylight bursts back, the children collapse laughing, and the Window-Seat Philosopher says something profound about darkness that nobody quite hears.",
  },
  {
    id: "tiffin-share",
    title: "Tiffin Diplomacy",
    coach: "B2 3AC",
    setup:
      "One steel dabba opens and the smell of home food reorganises the entire bay. Lids become plates. Pickle makes its rounds like a visiting dignitary.",
    payoff:
      "You are fed before you have technically agreed to anything. Someone clips the word for 'tasty' onto your ticket — you earned it by chewing appreciatively.",
  },
  {
    id: "station-rush",
    title: "Sixty-Second Station Rush",
    coach: "Platform Halt",
    setup:
      "Brakes hiss, doors bang open, and the platform erupts: samosa trays, water bottles, a man running with a suitcase and a dream. The guard's whistle is already warming up.",
    payoff:
      "Everyone who leapt off leaps back on, triumphant, holding snacks. One slipper is left behind and mourned for exactly one station.",
  },
  {
    id: "crossing-train",
    title: "The Crossing Express",
    coach: "A1 2AC",
    setup:
      "A horn answers your horn. Windows strobe past windows — faces, fans, a whole other journey — close enough to wave at, gone before you do.",
    payoff:
      "Half the bay waved anyway. The Solo Traveler smiles into her book. For two seconds, two trains full of strangers were neighbours.",
  },
  {
    id: "fan-stops",
    title: "The Fan Stops",
    coach: "S2 Sleeper",
    setup:
      "One ceiling fan slows, wobbles, and stops. The bay beneath it looks up in unison, betrayed. A rolled newspaper is immediately deployed as a hand fan.",
    payoff:
      "An uncle taps the fan housing with the confidence of a man who has fixed things by tapping them since 1987. It spins. He accepts applause with a nod.",
  },
  {
    id: "luggage-avalanche",
    title: "Luggage Avalanche (Minor)",
    coach: "S2 Sleeper",
    setup:
      "A curve, a rattle, and one soft bag slides off the rack in slow motion toward the Card Squad's game, which is at a critical moment.",
    payoff:
      "Caught one-handed by the squad's youngest, who plays his winning card with the other. The bag's owner apologises; the squad adopts the bag as a mascot.",
  },
  {
    id: "rain-window",
    title: "Rain on the Window",
    coach: "A1 2AC",
    setup:
      "Rain stipples the glass, the biome outside turns green and blurry, and someone in the bay says the word for rain in the route language like a small prayer.",
    payoff:
      "You wipe the fog from the window and clip that word. Outside, wet fields and a distant temple tower slide past in the washed light.",
  },
  {
    id: "ringtone-symphony",
    title: "Ringtone Symphony",
    coach: "B2 3AC",
    setup:
      "Signal returns after a long dead stretch and every phone in the coach rings, buzzes and chimes within the same five seconds, in five different decades of ringtone.",
    payoff:
      "A chorus of 'hello, hello, can you hear me, we just crossed—' rises and fades. The Cricket-Score Uncle finally gets his score and relays it like news.",
  },
  {
    id: "berth-ladder",
    title: "Upper-Berth Ladder Diplomacy",
    coach: "B2 3AC",
    setup:
      "Night is coming. The upper-berth passenger negotiates the ladder, a blanket, a pillow, and whose bag goes where, in whispers that wake everyone anyway.",
    payoff:
      "Settled. The coach dims to blue night-light, fans hum, and the train's rhythm becomes the only conversation left.",
  },
  {
    id: "ac-blanket-war",
    title: "The Great Blanket War",
    coach: "A1 2AC",
    setup:
      "The AC is set to a temperature best described as 'Himalayan'. One passenger is in a sweater, one is fanning himself with the menu, both are certain they are right.",
    payoff:
      "The attendant adjusts a vent with diplomatic vagueness and both sides declare victory. Blankets are redistributed like peace terms.",
  },
  {
    id: "pickle-jar-opens",
    title: "The Pickle Jar Opens",
    coach: "B2 3AC",
    setup:
      "A jar lid pops somewhere in the coach and the sharp, glorious smell of mango pickle reaches you three bays away, ahead of any announcement.",
    payoff:
      "Heads turn. Ajji is already holding out a piece on the corner of a roti. Resistance, as established, is a three-refusal process.",
  },
  {
    id: "lost-slipper",
    title: "The Lost Slipper",
    coach: "S2 Sleeper",
    setup:
      "One slipper has migrated under the opposite berth in the night. Its owner conducts a barefoot investigation with a phone torch and great dignity.",
    payoff:
      "Found, held up like evidence, reunited with its pair to mild applause. The Card Squad awards it a luggage tag.",
  },
  {
    id: "announcement-static",
    title: "Announcement in Static",
    coach: "Aisle (all coaches)",
    setup:
      "The PA crackles to life, says something that might be your station, might be a poem, and dissolves into static. The whole coach looks at each other.",
    payoff:
      "The TTE passes through translating: next halt, ten minutes, mind the gap. You clip the words for 'next station' from his clear, kind repeat.",
  },
  {
    id: "sunset-window",
    title: "Sunset, Bay-Wide",
    coach: "A1 2AC",
    setup:
      "The light turns brass-gold — the same gold your mastered words turn — and every window on one side of the train becomes a painting nobody wants to talk over.",
    payoff:
      "Even the Reels Uncle lowers his phone. The Philosopher says his one true thing. This time, everybody hears it.",
  },
  {
    id: "chai-near-miss",
    title: "Chai Near-Miss",
    coach: "Aisle (all coaches)",
    setup:
      "The train lurches. The Chai Wallah's kettle describes an arc. Forty passengers inhale as one.",
    payoff:
      "Not a drop spilled. He pours your cup from a height, grinning, and the bay exhales into applause he pretends not to enjoy.",
  },
];
