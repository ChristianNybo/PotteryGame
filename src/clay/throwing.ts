import type { Clay, Tool, Weakness } from '../types';
import { copyClay, heightOf, shape, smooth } from './clay';
import { between, slumped, strainOf, type Strain } from './strength';

/** A place on the upright plane through the middle of the wheel, in centimetres. */
export interface Finger {
  x: number;
  y: number;
}

/** How quickly the clay catches up with the finger. */
const FOLLOW_RATE = 14;
/** Clay is stiff. A faster finger, in centimetres per second, slips ahead of it. */
const TOP_SPEED = 24;
/** Touches this far past the rim or the foot still count, but less and less. */
const EDGE = 2.5;
/** Seconds that an overloaded wall can be worked on before it folds. */
const PATIENCE = 0.6;
const COLLAPSE_SECONDS = 0.9;

export interface Throwing {
  clay: Clay;
  strain: Strain;
  /** Where the finger touches the clay, or null. `strength` is from 0 to 1. */
  contact: { y: number; strength: number } | null;
  /** Set once the pot has folded. `progress` goes from 0 to 1. */
  collapse: { cause: Weakness; progress: number } | null;
}

/** The pot while it is being shaped. Changes every frame, so it is kept outside the store. */
export function createThrowing(start: Clay, random: () => number) {
  const state: Throwing = { clay: copyClay(start), strain: strainOf(start), contact: null, collapse: null };
  let follow: Finger | null = null;
  let side = 1;
  let overload = 0;
  let fall: { from: Clay; to: Clay } | null = null;

  const fold = (cause: Weakness) => {
    fall = { from: state.clay, to: slumped(state.clay, random) };
    state.collapse = { cause, progress: 0 };
    state.contact = null;
    follow = null;
  };

  const sink = (seconds: number) => {
    const { collapse } = state;
    if (!collapse || !fall || collapse.progress === 1) return;
    collapse.progress = Math.min(collapse.progress + seconds / COLLAPSE_SECONDS, 1);
    state.clay = between(fall.from, fall.to, 1 - (1 - collapse.progress) ** 3);
  };

  return {
    state,
    /** Moves the clay for one frame. Returns true in the frame where the pot folds. */
    step(seconds: number, finger: Finger | null, tool: Tool): boolean {
      if (state.collapse) {
        sink(seconds);
        return false;
      }
      if (!finger) {
        follow = null;
        state.contact = null;
        overload = 0;
        return false;
      }
      if (!follow) {
        follow = { ...finger };
        // The wall under the finger follows it, on either side of the pot.
        side = finger.x < 0 ? -1 : 1;
      }

      const catchUp = 1 - Math.exp(-seconds * FOLLOW_RATE);
      let dx = (finger.x - follow.x) * catchUp;
      let dy = (finger.y - follow.y) * catchUp;
      const slip = Math.min(1, (TOP_SPEED * seconds) / Math.max(Math.hypot(dx, dy), 1e-9));
      dx *= slip;
      dy *= slip;
      const at = follow.y + dy / 2;
      follow = { x: follow.x + dx, y: follow.y + dy };

      const height = heightOf(state.clay);
      const strength = Math.max(0, 1 - Math.max(at - height, -at, 0) / EDGE);
      state.contact = { y: Math.min(Math.max(at, 0), height), strength };
      if (strength > 0) {
        if (tool === 'smooth') {
          smooth(state.clay, state.contact.y, strength * Math.min(seconds * 30, 1));
        } else if (dx !== 0 || dy !== 0) {
          // A pull that is mostly upwards should not also widen the pot, and the other way round.
          const sideways = dx ** 2 / (dx ** 2 + dy ** 2);
          shape(state.clay, state.contact.y, dx * side * sideways * strength, dy * (1 - sideways) * strength);
        }
      }

      state.strain = strainOf(state.clay);
      overload = state.strain.amount > 1 ? overload + seconds * state.strain.amount : 0;
      if (overload < PATIENCE) return false;
      fold(state.strain.cause);
      return true;
    },
  };
}
