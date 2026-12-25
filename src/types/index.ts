export const CLAY_SIZES = ['small', 'medium', 'large'] as const;
export type ClaySize = (typeof CLAY_SIZES)[number];

/**
 * A round pot as a stack of rings, from the foot to the rim. All lengths are in centimetres.
 * Each ring keeps its clay, so a ring that gets taller or wider always gets a thinner wall.
 */
export interface Clay {
  /** Outer radius of each ring. */
  radius: number[];
  height: number[];
  volume: number[];
  /** Clay in the floor of the pot. */
  floor: number;
}

export const DRYING_METHODS = ['covered', 'shelf', 'warm'] as const;
export type DryingMethod = (typeof DRYING_METHODS)[number];

export const GLAZES = ['snow', 'celadon', 'cobalt', 'tenmoku', 'honey'] as const;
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

export interface Kiln {
  program: Program;
  /** Height of the posts on each level that has a shelf above it, from the bottom. */
  posts: number[];
}

/** Where a piece stands in the kiln, in centimetres from the middle of the shelf. */
export interface Place {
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
  /** Unfired, fired once, or fired with glaze. */
  stage: 'raw' | 'bisque' | 'finished';
  /** 1 is freshly thrown and 0 is bone dry. */
  moisture: number;
  drying: DryingMethod;
  dips: Dip[];
  /** The lowest part was wiped clean of glaze. */
  isFootWiped: boolean;
  /** How hot this place in the kiln was. More heat makes glaze run farther, and too little leaves it dull. */
  heat: number;
  scorch: Scorch | null;
  damage: Damage | null;
  /** Set while the piece waits in the kiln for tonight's firing. */
  place: Place | null;
}

export type Tool = 'shape' | 'smooth';
export type View = 'wheel' | 'shelf' | 'glaze' | 'kiln' | 'opening';
/** Why a pot is close to collapsing. */
export type Weakness = 'thin' | 'lean';
