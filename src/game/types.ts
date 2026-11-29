export const TILE = {
  WALL: 0,
  FLOOR: 1,
  RUBBLE: 2,
  BRIDGE: 3,
  ENTRANCE: 4,
} as const;
export type TileId = (typeof TILE)[keyof typeof TILE];

export type ClassId = "warrior" | "rogue" | "wizard" | "explorer" | "gravedigger";

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  accent: string;
  accentDim: string;
  hp: number;
  dmg: number;
  reach: number;
  weapon: string;
  ability: string;
  abilityDesc: string;
  passive: string;
  blurb: string;
  /** simple glyph path drawn in the HUD / trophy shelf */
  glyph: string;
}

export type EnemyKind = "rat" | "skeleton" | "goblin" | "bat" | "guardian" | "keeper" | "worm";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  dmg: number;
  alive: boolean;
  born: "descent" | "ascent";
  tier: number;
  cd: number;
  reassembled: boolean;
  hitFlash: number;
  bob: number;
  reviveAt: number;
  awake: boolean;
  alert: number;
  lunge: number;
  /** Turns of suspicion left: it saw something and is staring toward it ("?"). */
  sus: number;
  /** Could it see the player at the end of its last turn? */
  sees: boolean;
  /** Where it last saw the player (searching heads here). */
  lastX: number;
  lastZ: number;
  /** Turns it loses to a stagger (the Warrior's Brace). */
  stunned?: number;
  /** Gut worms wait under the floor until you come close. */
  burrowed?: boolean;
}

export type Awareness = "asleep" | "suspicious" | "searching" | "hunting";

export type TrapKind = "pit" | "spikes" | "dart" | "acid";

export interface Trap {
  id: number;
  kind: TrapKind;
  x: number;
  z: number;
  dir: number;
  armed: boolean;
  revealed: boolean;
}

export interface Chest {
  id: number;
  x: number;
  z: number;
  opened: boolean;
  choices: ItemId[];
  /** Old Maw's mimicry: a trap in the lid, sprung when you take something. */
  trap: ChestTrap | null;
  /** The trap has been spotted (Survey, a close look) and the chest window warns about it. */
  trapKnown: boolean;
}

export type ChestTrap = "needle" | "rockfall" | "rats";

export type ItemId =
  | "salve"
  | "oil"
  | "whetstone"
  | "plate"
  | "smoke"
  | "ward"
  | "ashward"
  | "ember"
  | "coin";

export interface ItemDef {
  id: ItemId;
  name: string;
  tag: string;
  desc: string;
  accent: string;
  weight: number;
  /** Permanent upgrade: applied the moment it's taken, never takes a pack slot. */
  instant?: boolean;
}

export interface HeldItem {
  uid: number;
  id: ItemId;
}

export interface LogLine {
  id: number;
  text: string;
  tone: "plain" | "good" | "bad" | "arcane" | "gold" | "maw";
}

export interface Torch {
  x: number;
  z: number;
}

export interface FloatText {
  x: number;
  z: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
}