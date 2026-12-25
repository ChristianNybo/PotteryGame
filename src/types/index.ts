export const CLAY_SIZES = ['small', 'medium', 'large'] as const;
export type ClaySize = (typeof CLAY_SIZES)[number];

/**
 * A pot as a stack of rings, from the foot to the rim. All lengths are in centimetres.
 * Each ring keeps its clay, so a ring that gets taller or wider always gets a thinner wall.
 */
export interface Clay {
  /** Outer radius of each ring. */
  radius: number[];
  height: number[];
  volume: number[];
  /** Clay in the floor of the pot. */
  floor: number;
  /** Only for hand-built pots, which are not round. The rings then hold the average of all sides. */
  sides?: Sides;
}

/** What each side of a hand-built pot is like, level by level from the foot, compared to the average of its ring. */
export interface Sides {
  /** How far out it is. */
  out: number[];
  /** How much of the clay it has. */
  share: number[];
}

export const TECHNIQUES = ['wheel', 'hand'] as const;
export type Technique = (typeof TECHNIQUES)[number];

export const DRYING_METHODS = ['covered', 'shelf', 'warm'] as const;
export type DryingMethod = (typeof DRYING_METHODS)[number];

export const GLAZES = ['snow', 'celadon', 'cobalt', 'tenmoku', 'honey', 'turquoise', 'copper'] as const;
export type GlazeId = (typeof GLAZES)[number];

/** One dip, with the pot held upside down. */
export interface Dip {
  glaze: GlazeId;
  /** How far the glaze reaches from the rim, in centimetres along the middle of the pot. */
  depth: number;
  /** How far the pot was tilted, in radians. */
  angle: number;
  /** Time in the glaze. A longer dip gives a thicker layer. */
  seconds: number;
}

/** One pull of the brush. It lies on top of the dips and does not run. */
export interface Stroke {
  glaze: GlazeId;
  /** Half the width, in centimetres. */
  size: number;
  /** Direction from the middle in radians, and height in centimetres, one pair after another. */
  points: number[];
}

export type Damage =
  /** The wall cracked while drying, from the rim down to this ring. */
  | { kind: 'crack'; ring: number }
  /** Glaze glued the foot to the kiln shelf. */
  | { kind: 'stuck' }
  /** The glaze melted together with a neighbour's, at this height and in this direction. */
  | { kind: 'kissed'; angle: number; height: number };

export const PROGRAMS = ['bisque', 'glaze'] as const;
/** What the kiln is set to. Everything in it gets the same firing. */
export type Program = (typeof PROGRAMS)[number];

export const KILN_IDS = ['shared', 'smallKiln', 'largeKiln'] as const;
/** The shared kiln is only used until the player owns one. */
export type KilnId = (typeof KILN_IDS)[number];

export interface Kiln {
  id: KilnId;
  program: Program;
  /** Height of the posts on each level that has a shelf above it, from the bottom. */
  posts: number[];
}

/** Where a piece stands in the kiln, in centimetres from the middle of the shelf. */
export interface Place {
  kiln: KilnId;
  level: number;
  x: number;
  z: number;
}

/** The side that stood too close to the elements. */
export interface Scorch {
  /** Direction from the middle of the pot, in radians. */
  angle: number;
  /** From 0 to 1. */
  amount: number;
}

export interface Piece {
  id: number;
  clay: Clay;
  /** 0 for originals. Copies come from a mould in one piece or in two halves. */
  mouldParts: 0 | 1 | 2;
  /** Unfired, fired once, or fired with glaze. */
  stage: 'raw' | 'bisque' | 'finished';
  /** 1 is freshly thrown and 0 is bone dry. */
  moisture: number;
  drying: DryingMethod;
  dips: Dip[];
  strokes: Stroke[];
  /** The lowest part was wiped clean of glaze. */
  isFootWiped: boolean;
  /** How hot this place in the kiln was. More heat makes glaze run farther, and too little leaves it dull. */
  heat: number;
  scorch: Scorch | null;
  damage: Damage | null;
  /** Set while the piece waits in the kiln for tonight's firing. */
  place: Place | null;
}

/** A plaster mould made from one of the player's own pots. */
export interface Mould {
  id: number;
  /** The original. Only its outside matters. */
  clay: Clay;
  parts: 1 | 2;
  /** Castings that are left before it is worn out. */
  left: number;
  /** Castings today. Plaster that has taken up too much water must dry overnight. */
  soaked: number;
}

/** Things that are bought once and kept. */
export const ITEMS = ['brush', 'turquoise', 'shelf', 'copper', 'casting', 'smallKiln', 'bigShelf', 'largeKiln'] as const;
export type ItemId = (typeof ITEMS)[number];

export type ShapeName = 'plate' | 'bowl' | 'cup' | 'pot' | 'vase' | 'bottle';
/** The wheel uses the first two, and hand building all but the first. */
export type Tool = 'shape' | 'smooth' | 'pinch' | 'out' | 'press';
export type View = 'wheel' | 'shelf' | 'glaze' | 'kiln' | 'opening' | 'casting';
/** Why a pot is close to collapsing. */
export type Weakness = 'thin' | 'lean';
