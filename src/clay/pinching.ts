import type { Clay, Tool } from '../types';
import { copyClay } from './clay';
import { createFolding, type Making } from './folding';
import { isHandBuilt, pinch, push, smoothSide, type Touch } from './sides';
import { strainOf } from './strength';

/** A hand-built pot while it is being made. The tools work for as long as the finger is held down. */
export function createPinching(start: Clay, random: () => number) {
  const state: Making = { clay: copyClay(start), strain: strainOf(start), collapse: null };
  const folding = createFolding(state, random);
  return {
    state,
    /** Moves the clay for one frame. Returns true in the frame where the pot folds. */
    step(seconds: number, touch: Touch | null, tool: Tool): boolean {
      const { clay } = state;
      if (state.collapse) {
        folding.sink(seconds);
        return false;
      }
      if (!touch || !isHandBuilt(clay)) {
        folding.rest();
        return false;
      }
      if (tool === 'smooth') smoothSide(clay, touch, Math.min(seconds * 12, 1));
      else if (tool === 'out') push(clay, touch, 1, seconds);
      else if (tool === 'press') push(clay, touch, -1, seconds);
      else pinch(clay, touch, seconds);
      return folding.load(seconds);
    },
  };
}
