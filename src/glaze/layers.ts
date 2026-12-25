import { heightOf } from '../clay/clay';
import type { Clay, Dip, GlazeId, Piece } from '../types';
import { CATALOG } from './catalog';

export const MAX_DIPS = 3;
/** Height that wiping the foot leaves bare, in centimetres. */
export const WIPED = 0.8;
/** Seconds for a layer of the ideal thickness, which counts as 1. */
const IDEAL_SECONDS = 3;
const THICKEST = 2;
const TOO_THIN = 0.5;
/** Glaze runs above this thickness, or earlier if it is fluid. */
const RUNS_ABOVE = 1.2;
const RUN_LENGTH = 4;
/** The coolest and hottest places in the kiln, away from the elements. */
export const HEAT = { low: 0.65, high: 1.13 };
/** Glaze does not melt properly below this heat. */
export const DULL_BELOW = 0.76;
/** How much farther glaze runs on a side that is scorched. */
export const SCORCH_RUN = 0.9;

export const hottestSide = ({ heat, scorch }: Pick<Piece, 'heat' | 'scorch'>) => heat * (1 + SCORCH_RUN * (scorch?.amount ?? 0));

export const coatOf = (seconds: number) => Math.min(seconds / IDEAL_SECONDS, THICKEST);

export type Coat = 'thin' | 'good' | 'thick';
export function judgeCoat(glaze: GlazeId, seconds: number): Coat {
  const coat = coatOf(seconds);
  if (coat < TOO_THIN) return 'thin';
  return coat * CATALOG[glaze].fluidity > RUNS_ABOVE ? 'thick' : 'good';
}

/** Lowest place on the outside that a dip reaches, or null if it misses the pot. */
export function lowestEdge(clay: Clay, { depth, angle }: Pick<Dip, 'depth' | 'angle'>): number | null {
  const line = heightOf(clay) - depth;
  const slope = Math.abs(Math.tan(angle));
  let bottom = 0;
  for (let i = 0; i < clay.radius.length; i++) {
    const top = bottom + clay.height[i]!;
    if (top > line - slope * clay.radius[i]!) return Math.max(bottom, Math.min(line - slope * clay.radius[i]!, top));
    bottom = top;
  }
  return null;
}

export interface Layer extends Dip {
  /** Lowest place that the layer reaches before firing. */
  edge: number;
  /** How far its lower edge runs in the kiln, in centimetres, at normal heat. */
  run: number;
  isPatchy: boolean;
}

/** Works out what every dip does, including the ones that lie on top of each other. */
export function layersOf({ clay, dips, isFootWiped }: Pick<Piece, 'clay' | 'dips' | 'isFootWiped'>): Layer[] {
  const reaching = dips.flatMap((dip) => {
    const lowest = lowestEdge(clay, dip);
    return lowest === null ? [] : [{ ...dip, edge: isFootWiped ? Math.max(lowest, WIPED) : lowest }];
  });
  return reaching.map((dip) => {
    const beneath = reaching.filter(({ edge }) => edge <= dip.edge + 0.05);
    const coat = beneath.reduce((total, { seconds }) => total + coatOf(seconds), 0);
    const fluidity = Math.max(...beneath.map(({ glaze }) => CATALOG[glaze].fluidity));
    return { ...dip, run: Math.max(0, coat * fluidity - RUNS_ABOVE) * RUN_LENGTH, isPatchy: coat < TOO_THIN };
  });
}

/** Clearance between the glaze and the kiln shelf after firing. Zero or less means that the pot sticks. */
export const clearance = (layers: Layer[], heat: number) =>
  Math.min(Infinity, ...layers.map(({ edge, run }) => edge - run * heat - 0.05));

export type Outlook = 'bare' | 'painted' | 'covers-foot' | 'may-stick' | 'sticks' | 'runs' | 'patchy' | 'good';

/** What the player can expect from the kiln. */
export function outlookOf(piece: Pick<Piece, 'clay' | 'dips' | 'isFootWiped' | 'strokes'>): Outlook {
  const layers = layersOf(piece);
  if (layers.length === 0) return piece.strokes.length > 0 ? 'painted' : 'bare';
  if (layers.some(({ edge }) => edge < 0.1)) return 'covers-foot';
  if (clearance(layers, HEAT.low) <= 0) return 'sticks';
  if (clearance(layers, HEAT.high) <= 0) return 'may-stick';
  if (layers.some(({ isPatchy }) => isPatchy)) return 'patchy';
  return layers.some(({ run }) => run > 0.4) ? 'runs' : 'good';
}
