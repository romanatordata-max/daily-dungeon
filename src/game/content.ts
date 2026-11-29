import type { ClassDef, ClassId, EnemyKind, ItemDef, ItemId } from "./types";

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: "warrior",
    name: "Warrior",
    title: "The Bulwark",
    accent: "#b8c4d0",
    accentDim: "#5d6a78",
    hp: 21,
    dmg: 5,
    reach: 1,
    weapon: "Notched longsword",
    ability: "Brace",
    abilityDesc: "Raise the shield. The next blow is swallowed whole, and whatever struck it is staggered and loses a turn.",
    passive: "Last Stand — once a run, a blow that would kill you leaves you on 1 health. Your plate also takes 1 off every hit.",
    blurb: "Walks in first. Walks out last.",
    glyph: "M12 2 20 6v6c0 5-3.6 8.6-8 10-4.4-1.4-8-5-8-10V6z",
  },
  rogue: {
    id: "rogue",
    name: "Rogue",
    title: "The Quiet Hand",
    accent: "#2fd4c4",
    accentDim: "#186b64",
    hp: 26,
    dmg: 8,
    reach: 1,
    weapon: "Split-edge dagger",
    ability: "Disarm",
    abilityDesc: "Your fingers feel out any trap within a tile. Disarm the one ahead of you, or the wire in a trapped chest. 3 uses a run.",
    passive: "Unseen — enemies spot you a tile later, and a blade in an unaware back lands twice as hard.",
    blurb: "Never the fastest. Always the quietest.",
    glyph: "M4 20 14 10l-2-2L2 18zM15 9l5-5-2-2-5 5zM13 3l8 8",
  },
  wizard: {
    id: "wizard",
    name: "Wizard",
    title: "The Ember Scribe",
    accent: "#a473ff",
    accentDim: "#573a94",
    hp: 23,
    dmg: 4,
    reach: 1,
    weapon: "Cinder staff",
    ability: "Fireball",
    abilityDesc: "Burst of fire around you: 11 damage up close, 8 two tiles out, 5 at three tiles.",
    passive: "Kindling — every kill cools Fireball by 2 turns.",
    blurb: "Glass, and everything glass fears.",
    glyph: "M12 2v20M5 7l14 10M19 7 5 17",
  },
  explorer: {
    id: "explorer",
    name: "Explorer",
    title: "The Long Arm",
    accent: "#ffb457",
    accentDim: "#8a5c22",
    hp: 18,
    dmg: 5,
    reach: 2,
    weapon: "Braided whip",
    ability: "Survey",
    abilityDesc: "Read the stone: reveals traps within 6 tiles and shows the way on, on your map, for 10 turns. 2 uses a run, costs no turn.",
    passive: "Sure-footed — traps that go off hurt half as much, and pits never slow you.",
    blurb: "Maps drawn in the dark, from memory.",
    glyph: "M3 12h4l3-7 4 14 3-7h4",
  },
  gravedigger: {
    id: "gravedigger",
    name: "Gravedigger",
    title: "The Patient Spade",
    accent: "#9fc48a",
    accentDim: "#4c6440",
    hp: 24,
    dmg: 6,
    reach: 1,
    weapon: "Iron grave-spade",
    ability: "Bury",
    abilityDesc: "Bring the spade down on whatever stands in front of you for double damage. If it falls, the grave pays you 4 health.",
    passive: "Gravewise — what you put down stays down: the dead never rise again, and every kill gives you 1 health back.",
    blurb: "Everyone comes to him in the end. He's just early.",
    glyph: "M12 2v12M8 14h8l-1 7H9z",
  },
};

export const CLASS_ORDER: ClassId[] = ["warrior", "rogue", "wizard", "explorer", "gravedigger"];
/** The four who take turns on the daily maze (the Gravedigger is endless only). */
export const DAILY_HEROES: ClassId[] = ["warrior", "rogue", "wizard", "explorer"];

export const ITEMS: Record<ItemId, ItemDef> = {
  salve: {
    id: "salve",
    tag: "HEAL",
    name: "Healing Salve",
    desc: "Bitter moss paste. Restores 8 health.",
    accent: "#79c25e",
    weight: 16,
  },
  oil: {
    id: "oil",
    tag: "OIL",
    name: "Flask of Oil",
    desc: "Feed the lantern. Light reaches one tile further, for good.",
    instant: true,
    accent: "#ffb457",
    weight: 18,
  },
  whetstone: {
    id: "whetstone",
    tag: "HONE",
    name: "Whetstone",
    desc: "Hone the edge. +2 damage for the rest of the run.",
    instant: true,
    accent: "#b8c4d0",
    weight: 18,
  },
  plate: {
    id: "plate",
    tag: "PLATE",
    name: "Scrap Plate",
    desc: "Rivet it on. +4 maximum health, and mend 4.",
    instant: true,
    accent: "#6b7683",
    weight: 15,
  },
  smoke: {
    id: "smoke",
    tag: "SMOKE",
    name: "Smoke Bead",
    desc: "Crush it. Nothing can find you for 8 turns.",
    accent: "#8f9aa6",
    weight: 12,
  },
  ward: {
    id: "ward",
    tag: "WARD",
    name: "Ward Stone",
    desc: "Cold to hold. Absorbs the next two blows entirely.",
    accent: "#59a5ff",
    weight: 12,
  },
  ashward: {
    id: "ashward",
    tag: "ASH",
    name: "Ash Ward",
    desc: "Chalk sigil. Shoves the collapse back two rings.",
    accent: "#a473ff",
    weight: 9,
  },
  ember: {
    id: "ember",
    tag: "EMBER",
    name: "Ember Flask",
    desc: "Thrown fire. 7 damage to everything within two tiles.",
    accent: "#ff6a3d",
    weight: 14,
  },
  coin: {
    id: "coin",
    tag: "COIN",
    name: "Cold Coin",
    desc: "Bought knowledge. Reveals the whole floor on your map.",
    accent: "#ffc94d",
    weight: 10,
  },
};

export const ITEM_LIST = Object.values(ITEMS);

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  dmg: number;
  outline: string;
  body: string;
  speed: number;
  note: string;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  rat: { kind: "rat", name: "Gutter Rat", hp: 3, dmg: 1, outline: "#e7d7b8", body: "#4a4038", speed: 2, note: "Fast. Comes in numbers." },
  skeleton: { kind: "skeleton", name: "Rattling Skeleton", hp: 7, dmg: 3, outline: "#dfe9f2", body: "#8e9aa6", speed: 1, note: "Reassembles once on the way out." },
  goblin: { kind: "goblin", name: "Dart Goblin", hp: 5, dmg: 2, outline: "#79c25e", body: "#3c5a2f", speed: 1, note: "Keeps its distance, spits darts." },
  bat: { kind: "bat", name: "Cave Bat", hp: 2, dmg: 1, outline: "#8a6a9a", body: "#3a2a40", speed: 1, note: "Erratic. Flies over pits." },
  guardian: { kind: "guardian", name: "Relic Guardian", hp: 12, dmg: 4, outline: "#e8382f", body: "#3a2f2c", speed: 1, note: "It was standing there before the maze was." },
  worm: { kind: "worm", name: "Gut Worm", hp: 9, dmg: 3, outline: "#e08aa4", body: "#5a2236", speed: 1, note: "Waits under the floor. Watch for the ground breathing." },
  keeper: { kind: "keeper", name: "Keeper", hp: 14, dmg: 3, outline: "#9fe8d8", body: "#1a2226", speed: 1, note: "It waits by the way out for anyone carrying something that isn't theirs." },
};

export const DIRS = [
  { x: 0, z: -1 }, // 0 N
  { x: 1, z: 0 }, // 1 E
  { x: 0, z: 1 }, // 2 S
  { x: -1, z: 0 }, // 3 W
];

export const DIR_NAMES = ["north", "east", "south", "west"];