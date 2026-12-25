import { crackChance, dryingRate, weakestRing } from '../clay/drying';
import { clearance, HEAT, layersOf } from '../glaze/layers';
import type { DryingMethod, Piece } from '../types';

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

function fire(piece: Piece, random: () => number): Piece | null {
  if (piece.stage === 'raw') return random() < burstChance(piece) ? null : { ...piece, stage: 'bisque', moisture: 0, isInKiln: false };
  const heat = HEAT.low + random() * (HEAT.high - HEAT.low);
  const isStuck = clearance(layersOf(piece), heat) <= 0;
  return { ...piece, stage: 'finished', heat, isInKiln: false, damage: isStuck ? { kind: 'stuck' } : null };
}

/** Kilns fire and clay dries. */
export function passNight(shelf: Piece[], random: () => number): Night {
  const night: Night = { shelf: [], firings: [], cracked: [], dried: [] };
  for (const piece of shelf) {
    if (piece.isInKiln) {
      const after = fire(piece, random);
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
