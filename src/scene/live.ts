import type { Clay } from '../types';
import { START_TILT } from './framing';

interface Live {
  /** The pot as it looks this very frame. */
  clay: Clay | null;
  isTouched: boolean;
  /** Angle that the player looks down at the wheel, in radians. */
  tilt: number;
}

/** What the camera follows. Changes too often for the store. */
export const live: Live = { clay: null, isTouched: false, tilt: START_TILT };
