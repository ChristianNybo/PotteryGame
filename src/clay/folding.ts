import type { Clay, Weakness } from '../types';
import { between, slumped, strainOf, type Strain } from './strength';

/** Seconds that an overloaded wall can be worked on before it folds. */
const PATIENCE = 0.6;
const COLLAPSE_SECONDS = 0.9;

/** A pot that is being made. Changes every frame, so it is kept outside the store. */
export interface Making {
  clay: Clay;
  strain: Strain;
  /** Set once the pot has folded. `progress` goes from 0 to 1. */
  collapse: { cause: Weakness; progress: number } | null;
}

/** Keeps an eye on the walls, and lets the pot fold when they have been overloaded for too long. */
export function createFolding(state: Making, random: () => number) {
  let overload = 0;
  let fall: { from: Clay; to: Clay } | null = null;
  return {
    /** Forgets the overload while nobody touches the pot. */
    rest() {
      overload = 0;
    },
    /** Returns true at the moment when the pot folds. */
    load(seconds: number): boolean {
      state.strain = strainOf(state.clay);
      overload = state.strain.amount > 1 ? overload + seconds * state.strain.amount : 0;
      if (overload < PATIENCE) return false;
      fall = { from: state.clay, to: slumped(state.clay, random) };
      state.collapse = { cause: state.strain.cause, progress: 0 };
      return true;
    },
    /** Lets a folded pot sink a little further. */
    sink(seconds: number) {
      const { collapse } = state;
      if (!collapse || !fall || collapse.progress === 1) return;
      collapse.progress = Math.min(collapse.progress + seconds / COLLAPSE_SECONDS, 1);
      state.clay = between(fall.from, fall.to, 1 - (1 - collapse.progress) ** 3);
    },
  };
}
