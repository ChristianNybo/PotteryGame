import type { Clay, Mould, Piece } from '../types';
import { heightOf, innerRadius, RINGS } from './clay';
import { isSoft } from './drying';
import { AROUND, isHandBuilt, LEVELS, outerAt } from './sides';

/** Castings until the plaster is too worn to use. */
export const MOULD_LIFE = 20;
/** After this many castings the plaster is soaked, and has to dry overnight. */
export const CASTS_A_DAY = 3;
export const MOST_MOULDS = 6;
/** Coins for a mould in one piece, and for one in two halves. */
export const PLASTER = { 1: 12, 2: 24 };
/** Water that is left in a casting. The plaster has taken the rest, so it is leather-hard at once. */
export const CAST_MOISTURE = 0.6;

/** Seconds that it takes to fill a mould. */
export const FILL_SECONDS = 1.6;
/** Walls below this thickness, in centimetres, tear when the mould is opened. */
const TEARS_BELOW = 0.35;
const THIN_BELOW = 0.45;
const THICK_ABOVE = 0.7;
export const THICKEST_CAST = 1;
/** Room that slip needs to run in and out, in centimetres from the middle. */
const NARROWEST_NECK = 1.1;
/** How far a side may lean back inwards before the pot is locked in the plaster. */
const UNDERCUT = 0.1;

/** The wall grows quickly at first, and slower the more clay lies between the slip and the plaster. */
export const wallAfter = (seconds: number) => Math.min(0.18 * Math.sqrt(seconds), THICKEST_CAST);

export type CastWall = 'tears' | 'thin' | 'good' | 'thick';
export const judgeWall = (thickness: number): CastWall =>
  thickness < TEARS_BELOW ? 'tears' : thickness < THIN_BELOW ? 'thin' : thickness <= THICK_ABOVE ? 'good' : 'thick';

/** A pot that only gets wider upwards slides out of a mould in one piece. All others need two halves, which leave a seam. */
export function partsFor(clay: Clay): 1 | 2 {
  for (let side = 0; side < (isHandBuilt(clay) ? AROUND : 1); side++) {
    let widest = 0;
    for (let ring = 0; ring < RINGS; ring++) {
      const radius = outerAt(clay, ring, (side / AROUND) * Math.PI * 2);
      if (radius < widest - UNDERCUT) return 2;
      widest = Math.max(widest, radius);
    }
  }
  return 1;
}

export type MouldProblem = 'soft' | 'narrow';
/** Why a pot cannot be copied, or null if it can. */
export function mouldProblem(piece: Piece): MouldProblem | null {
  if (isSoft(piece)) return 'soft';
  const { clay } = piece;
  return clay.radius.some((_, i) => innerRadius(clay, i) < NARROWEST_NECK) ? 'narrow' : null;
}
/** Only whole pots that were made by the player's own hands can be copied. */
export const isOriginal = ({ mouldParts, damage, place }: Piece) => mouldParts === 0 && !damage && !place;

/** The pot that comes out of a mould. Its outside is that of the original, and its wall is the same everywhere. */
export function castOf({ clay }: Pick<Mould, 'clay'>, thickness: number): Clay {
  const wallAt = (radius: number) => {
    const inner = Math.max(radius - thickness, 0.3);
    return Math.max(radius ** 2 - inner ** 2, 0.01);
  };
  const cast: Clay = { radius: [...clay.radius], height: [...clay.height], volume: [], floor: 0 };
  if (isHandBuilt(clay)) {
    const share: number[] = [];
    const areas = Array.from({ length: LEVELS }, (_, level) => {
      const ring = Math.round((level * (RINGS - 1)) / (LEVELS - 1));
      const sides = Array.from({ length: AROUND }, (_, side) => wallAt(outerAt(clay, ring, (side / AROUND) * Math.PI * 2)));
      const mean = sides.reduce((total, area) => total + area, 0) / AROUND;
      share.push(...sides.map((area) => area / mean));
      return mean / wallAt(clay.radius[ring]!);
    });
    cast.sides = { out: [...clay.sides.out], share };
    cast.volume = clay.radius.map((radius, ring) => {
      const at = (ring * (LEVELS - 1)) / (RINGS - 1);
      const level = Math.min(Math.floor(at), LEVELS - 2);
      const extra = areas[level]! + (areas[level + 1]! - areas[level]!) * (at - level);
      return Math.PI * clay.height[ring]! * wallAt(radius) * extra;
    });
  } else {
    cast.volume = clay.radius.map((radius, ring) => Math.PI * clay.height[ring]! * wallAt(radius));
  }
  cast.floor = Math.PI * innerRadius(cast, 0) ** 2 * Math.min(thickness, heightOf(clay) / 2);
  return cast;
}
