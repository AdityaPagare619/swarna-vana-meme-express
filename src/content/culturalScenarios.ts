/**
 * Unspoken Indian cultural rules & 3-choice etiquette scenarios per bogie guest.
 *
 * Language in India is never just vocabulary — it is relationship, kinship
 * words (anna/akka/ji/dada/tai/cheta), hospitality rhythm, and coach register.
 */

export interface CulturalChoice {
  label: string;
  tone: 'gold' | 'warm' | 'oof';
  feedback: string;
  nativeSuggestion?: string;
}

export interface CulturalScenario {
  guestId: string;
  unspokenRule: string;
  prompt: string;
  choices: [CulturalChoice, CulturalChoice, CulturalChoice];
}

const BY_ID: Record<string, CulturalScenario> = {
  ajji: {
    guestId: 'ajji',
    unspokenRule: 'Hospitality is a gentle 2-step dance: refusing politely once shows modesty, refusing a third time breaks her heart.',
    prompt: 'Ajji opens a gleaming 3-tier steel dabba and insists: "You look thin, eat one more warm idli!"',
    choices: [
      { label: 'Accept with two hands & thank her warmly', tone: 'gold', feedback: 'Instant family! Using polite elder forms ("amma/ajji" + thank you) unlocks extra chutney and local tips.', nativeSuggestion: 'tumba dhanyavada, amma!' },
      { label: 'Wave a hand: "No thanks, I am full."', tone: 'warm', feedback: 'She smiles knowingly and pushes the steel plate closer anyway — on Indian trains, "no" means "maybe one small piece".' },
      { label: 'Put headphones back on silently', tone: 'oof', feedback: 'Ajji gently taps your shoulder to make sure you are okay — warmth always wins over silence in B2!' },
    ],
  },
  'chai-wallah': {
    guestId: 'chai-wallah',
    unspokenRule: 'Kinship words ("anna/bhaiya/dada") turn a quick transaction into a smile — and often less sugar done right.',
    prompt: 'The Chai Wallah glides down S2 swaying at 65 km/h with one hand on a steaming brass kettle.',
    choices: [
      { label: 'Call him respectfully + count + sugar level', tone: 'gold', feedback: 'Pro traveler move! Clear quantity + "anna/bhaiya" earns a hot foam pour and instant Sleeper-coach cred.', nativeSuggestion: 'anna, eradu chai, sakkare kammi' },
      { label: 'Hold up two fingers silently', tone: 'warm', feedback: 'Works in a rush, though you miss the joyful banter — try adding the local word for "two" next time!' },
      { label: 'Demand exact formal textbook sentence', tone: 'oof', feedback: 'He chuckles politely while already three bays ahead — keep it short, musical, and warm!' },
    ],
  },
  tte: {
    guestId: 'tte',
    unspokenRule: 'Always lead with respect ("ji/sir/namaskara") and state coach + berth + destination clearly in one breath.',
    prompt: 'The TTE flips his brass-bound reservation chart and pauses right beside your bay.',
    choices: [
      { label: 'Greet warmly, show ticket, state berth number', tone: 'gold', feedback: 'Crisp A1 politeness! He marks a confident tick and even tells you the exact platform arrival time.', nativeSuggestion: 'namaskara sir, idu nanna ticket' },
      { label: 'Hand over the phone screen silently', tone: 'warm', feedback: 'Acceptable, but a polite greeting in his tongue turns a routine check into a friendly conversation.' },
      { label: 'Ask immediately if you can swap to 1AC', tone: 'oof', feedback: 'He smiles dryly over his spectacles — always greet first before negotiating!' },
    ],
  },
  'berth-negotiator-uncle': {
    guestId: 'berth-negotiator-uncle',
    unspokenRule: '"Adjust thoda" is Indian railway diplomacy: firmness wrapped in kindness always beats blunt refusal.',
    prompt: 'He unfolds a newspaper seating chart: "My cousin’s aunty has knee pain — swap your lower berth?"',
    choices: [
      { label: 'Politely empathize & propose a fair compromise', tone: 'gold', feedback: 'Diplomatic mastery! He respects you immediately and saves you a seat by the window during tea time.', nativeSuggestion: 'dayavittu swalpa adjust madona' },
      { label: 'Say "Sorry, my knee hurts too" warmly', tone: 'warm', feedback: 'Honest, respectful, and culturally fluent — zero hurt feelings on either side!' },
      { label: 'Bark a sharp "NO, my ticket!"', tone: 'oof', feedback: 'The whole bay goes slightly quiet. Softening refusal with "sorry/please" keeps the coach joyful.' },
    ],
  },
  'loudspeaker-reels-uncle': {
    guestId: 'loudspeaker-reels-uncle',
    unspokenRule: 'Correcting an elder politely requires framing it as a small favor, never a scolding.',
    prompt: 'Uncle is joyfully blasting dramatic short videos at full volume right above a napping child.',
    choices: [
      { label: 'Compliment the clip, then ask softly to lower it', tone: 'gold', feedback: 'Smooth! Praising first preserves face — he grins, turns it down, and offers to take a group selfie!', nativeSuggestion: 'swalpa volume kammi maadi, uncle' },
      { label: 'Point silently at your own ear', tone: 'warm', feedback: 'He nods after a beat, though adding a warm "please" in the local tongue works twice as fast.' },
      { label: 'Glare dramatically and sigh loudly', tone: 'oof', feedback: 'Passive sighs rarely land in Sleeper class — friendly directness with respect wins every time.' },
    ],
  },
  'college-card-squad': {
    guestId: 'college-card-squad',
    unspokenRule: 'Hostel & train friendships form through playful teasing, song-chain rhymes (Antakshari), and shared snacks.',
    prompt: 'Three friends wave fanned cards: "Join this round — loser buys samosas at the next halt!"',
    choices: [
      { label: 'Jump in with playful banter & count cards aloud', tone: 'gold', feedback: 'Instant squad member! Counting bids in the local language is the fastest way to lock numbers in memory.', nativeSuggestion: 'banni! naanu kooda aadtini' },
      { label: 'Cheer from the aisle and keep score', tone: 'warm', feedback: 'Fun low-pressure start — try shouting one number or rhyme word on the next round!' },
      { label: 'Warn them about card rules formally', tone: 'oof', feedback: 'They burst out laughing and tease you even harder — match the relaxed Sleeper register!' },
    ],
  },
  'sardarji-uncle': {
    guestId: 'sardarji-uncle',
    unspokenRule: 'A shared drink in Punjab comes with blessing and joy — always respond with equal warmth and respect ("Sat Sri Akal / Ji").',
    prompt: 'Sardarji raises a tall gleaming brass tumbler of thick sweet lassi with a booming grin.',
    choices: [
      { label: 'Greet respectfully ("Ji") & share a warm toast', tone: 'gold', feedback: 'His whole bay cheers! Adding "ji" transforms every sentence into genuine affection and respect.', nativeSuggestion: 'Sat Sri Akal ji, bahut shukriya!' },
      { label: 'Smile widely and accept with both hands', tone: 'warm', feedback: 'Lovely gesture — next time pair the two-hand hold with the greeting word!' },
      { label: 'Decline quickly without eye contact', tone: 'oof', feedback: 'He laughs warmly and insists anyway — in North-Indian train culture, blessings are meant to be shared!' },
    ],
  },
  'tolly-buff': {
    guestId: 'tolly-buff',
    unspokenRule: 'Cinema is India’s shared second language — delivering a greeting with dramatic warmth makes instant friends across states.',
    prompt: 'He waves a rolled film poster as the train picks up speed: "Give me a true hero-entry hello!"',
    choices: [
      { label: 'Match his playful energy in the local register', tone: 'gold', feedback: 'Whistles & thumbs-up! Linking vocabulary to expressive rhythm burns phrases into long-term memory.' },
      { label: 'Smile and ask his favorite movie scene', tone: 'warm', feedback: 'He lights up and starts reenacting an entire interval block for the whole coach!' },
      { label: 'Say flatly "I do not watch films."', tone: 'oof', feedback: 'He gasps dramatically like an interval cliffhanger — lean into the fun!' },
    ],
  },
  'bengali-didi': {
    guestId: 'bengali-didi',
    unspokenRule: 'In Bengal, "adda" (unhurried conversation over tea and books) turns strangers into poets within ten minutes.',
    prompt: 'Didi closes her hardcover over a kulhad teacup: "What is your favorite rain-and-train memory?"',
    choices: [
      { label: 'Use polite phrasing + share a word or rhyme', tone: 'gold', feedback: 'She beams warmly and gifts you a timeless local idiom about journeys and homecoming!' },
      { label: 'Compliment her book and ask what she is reading', tone: 'warm', feedback: 'Great opener — she slows her cadence gently so every Bengali vowel sings clearly.' },
      { label: 'Answer "Good." and walk away', tone: 'oof', feedback: 'Adda deserves two sentences and a sip of chai — linger a moment!' },
    ],
  },
  'snack-aunty': {
    guestId: 'snack-aunty',
    unspokenRule: 'Complimenting the cook’s homemade snack ("super / bahut accha / masta") is the golden key across every state in India.',
    prompt: 'Aunty extends a steel plate of golden tempered dhokla/snacks across the aisle: "Homemade this morning!"',
    choices: [
      { label: 'Take one piece, taste, praise it in her tongue', tone: 'gold', feedback: 'She packs three extra pieces in foil for your journey — genuine praise builds instant trust!' },
      { label: 'Ask politely what spices she used', tone: 'warm', feedback: 'Delicious conversation! Asking about ingredients teaches food nouns effortlessly.' },
      { label: 'Ask "How much do I owe you?"', tone: 'oof', feedback: 'She laughs warmly and waves it off — homemade coach snacks are gifts of heart, never bills!' },
    ],
  },
  'head-cook': {
    guestId: 'head-cook',
    unspokenRule: 'In a bustling pantry car, quick respectful words ("bhaiya / anna / hot please / thank you") cut straight through steam and clatter.',
    prompt: 'Steam roars from the brass samovar as the Head Cook flips crisp vadas with a ladle.',
    choices: [
      { label: 'Order briskly + add a respectful thank you', tone: 'gold', feedback: 'Fast, crisp, and kind — he slips the hottest vada straight from the pan onto your plate!' },
      { label: 'Ask politely what is fresh right now', tone: 'warm', feedback: 'Great instinct — freshness checks always get you the best bite in the Pantry Car.' },
      { label: 'Interrupt mid-pour loudly in English', tone: 'oof', feedback: 'Timing matters in PC chaos — wait half a beat, smile, and speak in rhythm!' },
    ],
  },
  'charging-point-raja': {
    guestId: 'charging-point-raja',
    unspokenRule: 'Socket etiquette is sacred in Sleeper class — asking kindly how long someone needs avoids every turf war.',
    prompt: 'Your phone hits 9% and Raja’s powerbank owns the bay’s only charging point.',
    choices: [
      { label: 'Smile & politely ask to share for 10 minutes', tone: 'gold', feedback: 'Instant truce! He pulls out a spare cable and asks where you are headed.' },
      { label: 'Check politely what % his phone is at', tone: 'warm', feedback: 'He laughs sheepishly: "98%! Here, plug in brother!"' },
      { label: 'Reach straight for his plug without asking', tone: 'oof', feedback: 'Classic Sleeper-coach foul — always ask with warmth first!' },
    ],
  },
};

/**
 * The authored nativeSuggestions are Kannada. Pass the route lang: on any
 * other journey they are stripped rather than leaking Kannada into e.g.
 * the Tamil train (language-purity law, src/content/purity.ts). Callers
 * that omit lang keep the legacy Kannada suggestions.
 */
export function scenarioForGuest(npcIdOrName: string, lang?: string): CulturalScenario | null {
  const found = scenarioByGuest(npcIdOrName);
  if (!found || !lang || lang === 'kn-IN') return found;
  return {
    ...found,
    choices: found.choices.map(({ nativeSuggestion: _drop, ...c }) => c) as CulturalScenario['choices'],
  };
}

function scenarioByGuest(npcIdOrName: string): CulturalScenario | null {
  const key = npcIdOrName.toLowerCase();
  if (BY_ID[key]) return BY_ID[key];
  if (key.includes('ajji') || key.includes('grandmother')) return BY_ID.ajji;
  if (key.includes('chai') || key.includes('hawker')) return BY_ID['chai-wallah'];
  if (key.includes('tte') || key.includes('ticket')) return BY_ID.tte;
  if (key.includes('negotiator') || key.includes('berth')) return BY_ID['berth-negotiator-uncle'];
  if (key.includes('selfie') || key.includes('reel')) return BY_ID['loudspeaker-reels-uncle'];
  if (key.includes('card') || key.includes('squad')) return BY_ID['college-card-squad'];
  if (key.includes('sardar') || key.includes('punjabi') || key.includes('lassi')) return BY_ID['sardarji-uncle'];
  if (key.includes('tolly') || key.includes('telugu') || key.includes('cinema')) return BY_ID['tolly-buff'];
  if (key.includes('bengali') || key.includes('didi') || key.includes('literary')) return BY_ID['bengali-didi'];
  if (key.includes('snack') || key.includes('dhokla') || key.includes('aunty')) return BY_ID['snack-aunty'];
  if (key.includes('cook') || key.includes('pantry') || key.includes('chef')) return BY_ID['head-cook'];
  if (key.includes('charg') || key.includes('raja')) return BY_ID['charging-point-raja'];
  return BY_ID['chai-wallah'];
}
