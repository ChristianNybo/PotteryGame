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

export interface Piece {
  id: number;
  clay: Clay;
}

export type Tool = 'shape' | 'smooth';
export type View = 'wheel' | 'shelf';
/** Why a pot is close to collapsing. */
export type Weakness = 'thin' | 'lean';
