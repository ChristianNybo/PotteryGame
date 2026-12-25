import type { Insets } from '../state/viewStore';

export const CAMERA_FOV = 28;

export const START_TILT = 0.42;
/** From level with the wheel to well above the rim. */
const LOWEST_TILT = 0.04;
const HIGHEST_TILT = 1.05;
const TILT_PER_PIXEL = 0.005;

/** The view after dragging it `down` pixels. Pulling the picture down shows more of it from above. */
export const tilted = (tilt: number, down: number) =>
  Math.min(Math.max(tilt + down * TILT_PER_PIXEL, LOWEST_TILT), HIGHEST_TILT);

export interface Subject {
  /** Middle of what should be seen, in centimetres. */
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** Angle that the camera looks down, in radians. */
  tilt: number;
}

export interface Shot {
  distance: number;
  /** Pixels to move the picture right and down, so the subject is centred between the buttons. */
  shiftX: number;
  shiftY: number;
}

/** Finds the camera distance that fits the subject in the part of the screen that is free of buttons. */
export function frame(subject: Pick<Subject, 'width' | 'height'>, width: number, height: number, insets: Insets): Shot {
  const { top, bottom, left, right } = insets;
  const freeHeight = Math.max(height - top - bottom, height * 0.3);
  const freeWidth = Math.max(width - left - right, width * 0.3);
  const tangent = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const forHeight = subject.height / 2 / (tangent * (freeHeight / height));
  const forWidth = subject.width / 2 / (tangent * (freeWidth / height));
  return { distance: Math.max(forHeight, forWidth), shiftX: (left - right) / 2, shiftY: (top - bottom) / 2 };
}

export const SLOT = { width: 21, height: 23 };
export const SHELF_X = -110;
export const GLAZE_X = 130;
export const KILN_X = 270;
export const LOADING_X = 430;
const BOARD = 2;

/** Upright screens get a tall shelf, and wide screens a wide one. */
export function shelfLayout(width: number, height: number, space: number) {
  const columns = width < height ? (space > 12 ? 4 : 3) : space / 2;
  const rows = Math.ceil(space / columns);
  const place = (index: number) => ({
    x: SHELF_X + ((index % columns) - (columns - 1) / 2) * SLOT.width,
    y: (rows - 1 - Math.floor(index / columns)) * SLOT.height,
  });
  return { columns, rows, width: columns * SLOT.width, height: rows * SLOT.height, board: BOARD, place };
}
