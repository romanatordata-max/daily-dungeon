// Words for the world: each day's relic, and Old Maw's voice.
// Everything here is picked by hashing strings, never from the game RNG,
// so adding or rewording lines can never change a day's dungeon.

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(list: readonly T[], key: string): T {
  return list[hash(key) % list.length];
}

// ------------------------------------------------------------------ relics

import { LINES2 } from "./art/relicSprites2";

const NOUNS = [
  { n: "Crown", line: "Too small for any head that lived." },
  { n: "Lantern", line: "It still holds a light that nobody lit." },
  { n: "Bell", line: "It has not rung since the maze was young." },
  { n: "Key", line: "No door in the Labyrinth admits to fitting it." },
  { n: "Chalice", line: "Dry, and somehow still cold to drink from." },
  { n: "Mask", line: "The inside is worn smooth, as if by a face." },
  { n: "Censer", line: "It smells of a church that was never built." },
  { n: "Compass", line: "Its needle points down. Always down." },
  { n: "Ring", line: "Warm, as though someone took it off a moment ago." },
  { n: "Hourglass", line: "The sand runs upward when no one is looking." },
  { n: "Seal", line: "Pressed into wax, it leaves a word no one can read." },
  { n: "Mirror", line: "It shows the room, but never the one holding it." },
  { n: "Idol", line: "Its eyes were added later, by someone else." },
  { n: "Astrolabe", line: "Charted for stars that are not in our sky." },
  { n: "Reliquary", line: "Something inside it knocks, very politely." },
  { n: "Sceptre", line: "Heavy at one end, as if it remembers being a club." },
  { n: "Lute", line: "Every string is tuned to the same note." },
  { n: "Gauntlet", line: "It closes, slowly, when you aren't watching." },
  { n: "Candle", line: "Burned halfway, and not a drop of wax since." },
  { n: "Tablet", line: "The carving changes between visits. Only slightly." },
  ...Object.entries(LINES2).map(([n, line]) => ({ n, line })),
];

const ADJ = [
  "Weeping", "Ashen", "Drowned", "Hollow", "Last", "Sleeping", "Gilded", "Bitter", "Silent", "Patient",
  "Broken", "Unlit", "Hungry", "Forgotten", "Sunken", "Crooked", "Blind", "Iron", "Pale", "Borrowed",
] as const;

const OWNERS = [
  "Saint Ivo's", "the Ninth Abbot's", "Queen Ysolde's", "the Mason's", "the First Delver's", "Brother Aud's",
  "the Lamplighter's", "Old Hesk's", "the Cartographer's", "Mother Wren's", "the Drowned King's", "the Bellringer's",
] as const;

const OFS = [
  "of Quiet Hours", "of the Deep Stair", "of Unlit Rooms", "of the Long Fall", "of Small Mercies", "of the Second Door",
  "of Held Breath", "of the Last Lamp", "of Wet Stone", "of the Turning Way",
] as const;

export interface Relic {
  name: string;
  line: string;
  /** The object itself (Crown, Mask, ...), for drawing it. */
  noun: string;
  /** The adjective, if the name has one (Drowned, Iron, ...), for drawing it. */
  adj?: string;
}

/** Every possible relic: a noun with an adjective, an owner, or an "of". */
// ---- growing the list safely ----
// The lists above are APPEND-ONLY. To add relics after launch, append new entries with a
// `since` date in the future (nouns: { n, line, since }; descriptors: ["Name", "YYYY-MM-DD"]).
// Every day before that date keeps exactly the relic it always had, so trophies and
// shared results never change; only days from `since` onward draw from the bigger set.

type Desc = string | readonly [string, string];
const LAUNCH = "0000-00-00";
const dsc = (d: Desc) => (typeof d === "string" ? { t: d, since: LAUNCH } : { t: d[0], since: d[1] });
const nounSince = (n: { since?: string }) => n.since ?? LAUNCH;

const eraCache = new Map<string, Relic[]>();

/** Every relic available on a date: nouns crossed with an adjective, an owner, or an "of". */
function relicsOn(dateKey: string): Relic[] {
  const nouns = (NOUNS as readonly { n: string; line: string; since?: string }[]).filter((n) => nounSince(n) <= dateKey);
  const adj = (ADJ as readonly Desc[]).map(dsc).filter((d) => d.since <= dateKey);
  const own = (OWNERS as readonly Desc[]).map(dsc).filter((d) => d.since <= dateKey);
  const ofs = (OFS as readonly Desc[]).map(dsc).filter((d) => d.since <= dateKey);
  const key = `${nouns.length}/${adj.length}/${own.length}/${ofs.length}`;
  let all = eraCache.get(key);
  if (!all) {
    all = [];
    for (const noun of nouns) {
      for (const a of adj) all.push({ name: `The ${a.t} ${noun.n}`, line: noun.line, noun: noun.n, adj: a.t });
      for (const o of own) all.push({ name: `${cap(o.t)} ${noun.n}`, line: noun.line, noun: noun.n });
      for (const o of ofs) all.push({ name: `The ${noun.n} ${o.t}`, line: noun.line, noun: noun.n });
    }
    eraCache.set(key, all);
  }
  return all;
}

/**
 * The same relic for everyone on a given date. Days step through all of them in a
 * fixed, scrambled order (a stride coprime with the list size), so no name repeats
 * until every one has been used (3,780 days with today's lists).
 */
export function relicFor(dateKey: string): Relic {
  const day = Math.floor(Date.UTC(+dateKey.slice(0, 4), +dateKey.slice(5, 7) - 1, +dateKey.slice(8, 10)) / 86400000);
  const all = relicsOn(dateKey);
  const n = all.length;
  let stride = 577;
  while (gcd(stride, n) !== 1) stride++;
  const i = (((day * stride) % n) + n) % n;
  return all[i];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ------------------------------------------------------------------ Old Maw

export type MawMoment =
  | "whisper" // halfway down
  | "curious" // near the relic
  | "guardian" // the guardian wakes
  | "guardianFalls"
  | "taken" // the relic is lifted
  | "snatched" // the relic is lifted with its guardian still standing
  | "taunt" // on the way out, now and then
  | "close" // the collapse is a few tiles behind
  | "hurt" // the player is badly hurt
  | "trapChest" // a mimic chest bites
  | "shrine" // a bargain is struck at a shrine
  | "lever" // the lever is pulled and a vault opens
  | "deeper" // endless: a new floor begins
  | "omen" // endless: a floor with a modifier
  | "bandThroat" // endless: floor 5, down into the Throat
  | "bandGut" // endless: floor 10, down into the Gut
  | "shift" // the walls move on the way back
  | "keeper" // the Keeper rises by the exit
  | "win"
  | "lose";

const MAW: Record<MawMoment, readonly string[]> = {
  whisper: [
    "Another one. Small light.",
    "Footsteps. I'd almost forgotten.",
    "Go on. Further in. It's warmer further in.",
    "You smell of daylight. I can fix that.",
    "Mind the walls. They mind you.",
    "Hello, little lantern.",
    "Down you come. They always come down.",
    "I've kept the dark nice for you.",
    "You're louder than the last one.",
    "Count your steps. I'm counting them too.",
    "Don't mind the bones. They don't mind you.",
    "Is it morning up there? I forget.",
    "So brave. So small.",
    "Every corridor here is a mouth.",
  ],
  curious: [
    "You want it. Everyone wants it.",
    "Closer. Let me see you properly.",
    "It's only a little thing. Why not take it?",
    "I built all this around it. For you.",
    "Careful. I'm listening now.",
    "It hums, doesn't it? It hums for you.",
    "Nobody comes this far for nothing.",
    "Take it. I'd love to see you try.",
    "You've come all this way. Don't be shy.",
    "It's warm. Touch it. Go on.",
    "I can hear your heart from here.",
    "One more corner. One more mistake.",
  ],
  guardian: [
    "Ah. You've met my doorkeeper.",
    "It was here before I was. Be polite.",
    "Stand still. It prefers that.",
    "Wake up, old friend. Company.",
    "It hasn't eaten in years. Lucky you.",
    "Mind its manners. It has none.",
    "Say hello. It won't say it back.",
  ],
  snatched: [
    "Did you just— with it standing right there?",
    "Bold. It's going to follow you, you know.",
    "Thief. I like thieves. They taste of nerve.",
    "It saw that. Run.",
    "Oh, it's angry now. Good.",
  ],
  bandThroat: [
    "Past the teeth now. Welcome to the Throat. Mind the swallowing.",
    "That was the Mouth. This is the Throat. It only goes one way.",
    "You're further in than most. The Throat remembers every one of them.",
  ],
  bandGut: [
    "The Gut. Nobody comes down here on purpose. Except you, apparently.",
    "Feel that warmth? That's me, digesting the last one.",
    "This is where things go to be broken down. Make yourself at home.",
  ],
  guardianFalls: [
    "Rude.",
    "I'll make another. I always do.",
    "Well. Now there's only me.",
    "That one was my favourite.",
    "Stone forgets. I don't.",
    "Fine. I'll do it myself.",
  ],
  taken: [
    "THAT IS MINE.",
    "PUT IT BACK.",
    "THIEF.",
    "NO. NO, NO, NO.",
    "GIVE IT HERE.",
    "YOU DON'T GET TO LEAVE.",
    "I SEE YOU.",
    "DOWN. EVERYTHING DOWN.",
  ],
  taunt: [
    "Run, little light.",
    "Every step you take, I take one too.",
    "Which way was it again?",
    "I'm behind you. Everywhere behind you.",
    "Keep it, then. Keep it down here.",
    "The ladder is further than you think.",
    "Was it left? It felt like left.",
    "Your lantern's getting tired.",
    "The ceiling's very heavy, you know.",
    "I moved a wall. Did you notice?",
    "Breathe louder. I like it.",
    "You won't get far carrying that.",
    "Everyone runs. Hardly anyone arrives.",
    "Faster. No, faster than that.",
    "I have all the time down here. You don't.",
    "Drop it and I might let you go. Might.",
  ],
  close: [
    "Almost.",
    "I can taste the lantern oil.",
    "Closer than you'd like.",
    "Don't look back. Or do.",
    "Hear that? That's me.",
    "Right at your heels.",
    "One more slow step.",
    "The floor's going. So are you.",
  ],
  hurt: [
    "You're leaking.",
    "Sit down. Rest a while. Forever.",
    "That sounded like it hurt.",
    "Red suits the walls.",
    "Limping already?",
    "Fewer of you every minute.",
    "Lie down. The stone is soft today.",
  ],
  shrine: [
    "Done. No refunds.",
    "A fair trade. For me.",
    "I'll keep the difference.",
    "You'll feel the price later. That's the fun part.",
    "Signed in you. Witnessed by me.",
    "Everyone haggles. Nobody wins.",
  ],
  lever: [
    "Oh, you found that.",
    "Somebody hid that from me. Clever somebody.",
    "Go on, then. It's a long walk.",
    "That door was sleeping.",
    "Pulling things in the dark. Bold.",
    "Something opened. Was it for you?",
  ],
  trapChest: [
    "Did you think I wouldn't notice?",
    "A gift. From me.",
    "Not everything shiny is yours.",
    "Greedy hands get bitten.",
    "Look before you grab. Too late.",
    "I left that one out for you.",
  ],
  keeper: [
    "Go and fetch it back.",
    "My Keeper will see you out.",
    "You'll have to get past the door first.",
    "Someone's waiting up for you.",
    "Hand it over at the door.",
  ],
  shift: [
    "I moved a wall. Did you notice?",
    "That wasn't there before. Or was it?",
    "Keep up. The halls don't wait.",
    "Left was right a moment ago.",
    "I'm rearranging. Mind the furniture.",
    "Every way out is a way I allow.",
  ],
  win: [
    "Tomorrow, then.",
    "Keep it. I'll grow another.",
    "Daylight. How dull.",
    "Go on, then. I'll still be here.",
    "Enjoy the sun. I'll keep your place.",
    "Lucky. Don't get used to it.",
  ],
  lose: [
    "Stay.",
    "There. Now you're part of the walls.",
    "Tomorrow there'll be someone else. There always is.",
    "Quiet again. Lovely.",
    "I'll keep your lantern.",
    "You were nearly interesting.",
    "Shh. Sleep now.",
  ],
};

/** One of Old Maw's lines for a moment; `n` varies it within a run. */
export function mawLine(moment: MawMoment, dateKey: string, n = 0, endless = false): string {
  const list = endless ? ENDLESS_MAW[moment] ?? MAW[moment] : MAW[moment];
  return pick(list, `maw::${endless ? "e" : "d"}::${moment}::${dateKey}::${n}`);
}

/**
 * Old Maw in an endless run. In the daily it wants you gone by nightfall; down here it wants
 * you to keep coming. It is a host, a stomach, and very, very patient.
 */
const ENDLESS_MAW: Partial<Record<MawMoment, readonly string[]>> = {
  deeper: [
    "Further. Good. The top floors are only the mouth.",
    "You keep falling. I keep catching.",
    "Another floor. I made this one just now.",
    "Down you come. Wipe your feet.",
    "Deeper than the last one. Shallower than the next.",
    "I rearranged everything. For you.",
    "Hello again. You're smaller from up here.",
    "Each floor is a tooth. Count them on the way down.",
    "Nobody ever asks what's at the bottom. Ask me.",
    "Still breathing? Let's see about that.",
  ],
  omen: [
    "This floor is special. I've been saving it.",
    "Something's different here. You'll notice. Eventually.",
    "Every third step, I like to change the rules.",
    "I've had a thought about this floor.",
    "Mind the omens. I put them there on purpose.",
  ],
  whisper: [
    "You came back down. They always do.",
    "Same dark. New shape.",
    "Listen. That's me, digesting.",
    "Down here, nothing is the same twice. Except me.",
    "I know the way. I won't tell you it.",
  ],
  curious: [
    "Warm. Warmer. There it is.",
    "One more trinket for your collection.",
    "Go on. Take it. I have hundreds.",
    "It's yours. Until it isn't.",
  ],
  taken: [
    "Keep it. Now find the hole.",
    "Shiny. Now down you go.",
    "There's always another one further down.",
    "That's the bait. The hook is lower.",
  ],
  win: [
    "Down the rope. Into my throat.",
    "Not out. Further in.",
    "Mind the drop. It's further than it looks.",
    "That's not an exit. That's a swallow.",
    "Down. Always down.",
    "Lower. I'm right below you.",
  ],
  lose: [
    "That was a good floor. You'll be part of it now.",
    "Rest here. The others will step over you.",
    "So far down. Not far enough.",
    "I'll put your bones in the next dead end.",
    "Every run ends. Mine doesn't.",
    "Next time, start again. I'll have moved everything.",
  ],
  taunt: [
    "The hole won't wait forever. Neither will I.",
    "Run if you like. Every floor leads to me.",
    "That way's longer. I made sure.",
    "Hurry, little coin purse.",
  ],
  close: [
    "Closer than the rope, I think.",
    "My ceiling. Your head. Soon.",
    "Mind the step. Oh, there isn't one.",
  ],
  hurt: [
    "Bleeding before the bottom? Pace yourself.",
    "Save some for the deeper floors.",
    "Your health is my favourite number. It's going down.",
  ],
  shrine: [
    "Paid. I accept blood, gold and regret.",
    "A bargain this deep is worth twice as much. To me.",
    "You'll need that where you're going. I'll need the rest.",
  ],
  lever: [
    "A little room I forgot about. Help yourself.",
    "Pull all the levers you like. I'm the only door.",
    "Found my pantry, did you?",
  ],
  guardian: [
    "This one's been waiting floors and floors for you.",
    "Every floor has a keeper of its own. Say hello.",
  ],
  guardianFalls: [
    "Hm. I'll grow another.",
    "Down it goes. Down you go, too, in a minute.",
  ],
  keeper: [
    "Ah. My doorman's awake.",
    "The rope has a guard tonight. And every night.",
  ],
};

