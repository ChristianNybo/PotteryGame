import type { Clay } from '../types';

/** The pot as it looks this very frame, for the camera and the read-outs. */
export const live: { clay: Clay | null; isTouched: boolean } = { clay: null, isTouched: false };
