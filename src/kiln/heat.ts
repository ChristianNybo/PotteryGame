import { heightOf } from '../clay/clay';
import { outerAt } from '../clay/sides';
import { clearance, DULL_BELOW, hottestSide, layersOf } from '../glaze/layers';
import type { Clay, Kiln, Piece, Scorch } from '../types';
import { levelBottom, onLevel, SAFE_GAP, SAFE_WALL, sizeOf, wallGap, widestRadius, type Loaded } from './loading';

const HOTTEST = 1.08;
/** The floor and the lid lose heat. */
const END_LOSS = 1.25;
/** Share of a shelf that can be filled before the pieces shade each other. */
const AIRY = 0.35;
const CROWD_LOSS = 0.5;
/** No two firings are quite the same. */
export const VARIATION = 0.04;

/** How full a level is, from 0 to 1. */
export const crowding = (kiln: Kiln, pieces: Piece[], level: number) =>
  onLevel(pieces, kiln, level).reduce((total, { clay }) => total + widestRadius(clay) ** 2, 0) / sizeOf(kiln).radius ** 2;

/** Heat at a height above the floor of the kiln. The middle is hottest. */
export const zoneHeat = (kiln: Kiln, height: number) => HOTTEST - END_LOSS * (Math.min(height / sizeOf(kiln).height, 1) - 0.5) ** 2;

export const heatAt = (kiln: Kiln, pieces: Piece[], piece: Loaded) =>
  zoneHeat(kiln, levelBottom(kiln, piece.place.level) + heightOf(piece.clay) / 2) -
  Math.max(0, crowding(kiln, pieces, piece.place.level) - AIRY) * CROWD_LOSS;

export type Mood = 'cool' | 'even' | 'hot';
/** How hot a level gets, for a piece of ordinary height. */
export function levelMood(kiln: Kiln, pieces: Piece[], level: number): Mood {
  const heat = zoneHeat(kiln, levelBottom(kiln, level) + 6) - Math.max(0, crowding(kiln, pieces, level) - AIRY) * CROWD_LOSS;
  return heat < 0.9 ? 'cool' : heat > 1 ? 'hot' : 'even';
}

/** Elements that are too close scorch the side that faces them. */
export function scorchAt({ clay, place }: Loaded): Scorch | null {
  const gap = wallGap({ id: place.kiln }, place.x, place.z, widestRadius(clay));
  const amount = Math.min((SAFE_WALL - gap) / (SAFE_WALL - 0.6), 1);
  return amount > 0.05 ? { angle: Math.atan2(place.z, place.x), amount } : null;
}

/** Radius of the pot towards one side at every whole step of height, from the foot to the rim. */
const STEP = 0.5;
function outline(clay: Clay, angle: number): number[] {
  const radii: number[] = [];
  let top = 0;
  clay.radius.forEach((_, i) => {
    const radius = outerAt(clay, i, angle);
    top += clay.height[i]!;
    while (radii.length * STEP < top) radii.push(radius);
  });
  return radii;
}
function lowestGlaze(piece: Piece): number {
  let lowest = Math.min(Infinity, ...layersOf(piece).map(({ edge }) => edge));
  for (const { points, size } of piece.strokes) for (let i = 1; i < points.length; i += 2) lowest = Math.min(lowest, points[i]! - size);
  return lowest;
}

export interface Kiss {
  other: Loaded;
  /** Where on the wall the two come closest. */
  height: number;
}

/** Neighbours whose glaze is close enough to melt together. Bare clay can touch without sticking. */
export function kissesOf(pieces: Piece[], piece: Loaded): Kiss[] {
  return onLevel(pieces, { id: piece.place.kiln }, piece.place.level).flatMap((other) => {
    if (other.id === piece.id) return [];
    const apart = Math.hypot(other.place.x - piece.place.x, other.place.z - piece.place.z);
    if (apart - widestRadius(other.clay) - widestRadius(piece.clay) >= SAFE_GAP) return [];
    const towards = Math.atan2(other.place.z - piece.place.z, other.place.x - piece.place.x);
    const [own, others] = [outline(piece.clay, towards), outline(other.clay, towards + Math.PI)];
    const glazedFrom = Math.min(lowestGlaze(piece), lowestGlaze(other));
    let closest = SAFE_GAP;
    let height: number | null = null;
    for (let i = 0; i < Math.min(own.length, others.length); i++) {
      const gap = apart - own[i]! - others[i]!;
      if (i * STEP < glazedFrom || gap >= closest) continue;
      closest = gap;
      height = i * STEP;
    }
    return height === null ? [] : [{ other, height }];
  });
}

export type KilnWarning = 'damp' | 'kiss' | 'stick' | 'scorch' | 'cool';

/** What will, or may, go wrong with a piece where it stands. The worst comes first. */
export function warningsFor(kiln: Kiln, pieces: Piece[], piece: Loaded): KilnWarning[] {
  if (kiln.program === 'bisque') return piece.moisture > 0 ? ['damp'] : [];
  const heat = heatAt(kiln, pieces, piece);
  const scorch = scorchAt(piece);
  const warnings: KilnWarning[] = [];
  if (kissesOf(pieces, piece).length > 0) warnings.push('kiss');
  if (clearance(layersOf(piece), hottestSide({ heat: heat + VARIATION, scorch })) <= 0) warnings.push('stick');
  if (scorch) warnings.push('scorch');
  if (heat - VARIATION < DULL_BELOW) warnings.push('cool');
  return warnings;
}
