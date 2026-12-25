import { crackChance, dryingRate, weakestRing } from '../clay/drying';
import { clearance, hottestSide, layersOf } from '../glaze/layers';
import { heatAt, kissesOf, scorchAt, VARIATION } from '../kiln/heat';
import { isLoaded, type Loaded } from '../kiln/loading';
import type { Damage, DryingMethod, Kiln, Piece } from '../types';

export interface Firing {
  before: Piece;
  /** Null if the piece burst. */
  after: Piece | null;
}

export interface Night {
  shelf: Piece[];
  /** What was in the kiln, in the order it is taken out. */
  firings: Firing[];
  cracked: { piece: Piece; method: DryingMethod }[];
  /** Pieces that became bone dry. */
  dried: Piece[];
}

/** Damp clay turns to steam in the kiln. */
export const burstChance = ({ moisture }: Piece) => (moisture > 0 ? Math.min(1, 0.4 + moisture) : 0);

function fire(kiln: Kiln, shelf: Piece[], piece: Loaded, random: () => number): Piece | null {
  if (kiln.program === 'bisque') return random() < burstChance(piece) ? null : { ...piece, stage: 'bisque', moisture: 0, place: null };
  const heat = heatAt(kiln, shelf, piece) + (random() * 2 - 1) * VARIATION;
  const scorch = scorchAt(piece);
  let damage: Damage | null = null;
  const [touching] = kissesOf(shelf, piece);
  if (touching) {
    const { x, z } = piece.place;
    const { other, height } = touching;
    damage = { kind: 'kissed', height, angle: Math.atan2(other.place.z - z, other.place.x - x) };
  }
  if (clearance(layersOf(piece), hottestSide({ heat, scorch })) <= 0) damage = { kind: 'stuck' };
  return { ...piece, stage: 'finished', heat, scorch, damage, place: null };
}

/** The kilns fire and clay dries. */
export function passNight(shelf: Piece[], kilns: Kiln[], random: () => number): Night {
  const night: Night = { shelf: [], firings: [], cracked: [], dried: [] };
  for (const piece of shelf) {
    const kiln = kilns.find(({ id }) => id === piece.place?.kiln);
    if (kiln && isLoaded(piece)) {
      const after = fire(kiln, shelf, piece, random);
      night.firings.push({ before: piece, after });
      if (after) night.shelf.push(after);
    } else if (piece.stage === 'raw' && piece.moisture > 0 && !piece.damage) {
      const left = piece.moisture - dryingRate(piece.clay, piece.drying);
      const next: Piece = { ...piece, moisture: left < 0.001 ? 0 : left };
      if (random() < crackChance(piece.clay, piece.drying)) {
        next.damage = { kind: 'crack', ring: weakestRing(piece.clay) };
        night.cracked.push({ piece: next, method: piece.drying });
      } else if (next.moisture === 0) {
        night.dried.push(next);
      }
      night.shelf.push(next);
    } else {
      night.shelf.push(piece);
    }
  }
  return night;
}
