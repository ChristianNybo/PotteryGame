import type { Evenness, ShapeName } from '../clay/measure';
import type { ClaySize, Tool, Weakness } from '../types';

const cm = (value: number, digits = 1) => `${value.toFixed(digits)} cm`;
const mm = (value: number) => `${Math.round(value * 10)} mm`;

const tools: Record<Tool, string> = { shape: 'Shape', smooth: 'Smooth' };
const sizes: Record<ClaySize, { name: string; about: string }> = {
  small: { name: 'Small', about: 'Cups and small bowls' },
  medium: { name: 'Medium', about: 'Bowls and vases' },
  large: { name: 'Large', about: 'Tall vases and wide dishes' },
};
const warnings: Record<Weakness, string> = {
  thin: 'The wall is getting too thin',
  lean: 'The wall is leaning too far',
};
const collapses: Record<Weakness, string> = {
  thin: 'The wall got too thin to stand. Press it down or narrow it a little when it starts to wobble.',
  lean: 'The wall leaned out too far with heavy clay above it. Thin the top first, or widen it more gently.',
};
const evenness: Record<Evenness, string> = { even: 'Even walls', fair: 'Fairly even walls', uneven: 'Uneven walls' };
const shapes: Record<ShapeName, string> = {
  plate: 'Plate',
  bowl: 'Bowl',
  cup: 'Cup',
  pot: 'Pot',
  vase: 'Vase',
  bottle: 'Bottle',
};

/** All text in the game. */
export const strings = {
  close: 'Close',
  tools,
  cutaway: 'Cutaway',
  keep: 'Keep',
  shelfFull: 'The shelf is full',
  newClay: 'New clay',
  newClayNote: 'This replaces the pot on the wheel. Its clay is recycled.',
  sizes,
  hint: 'Drag the clay up to pull it higher, or sideways to widen or narrow it. Drag beside it to tilt the view.',
  smoothHint: 'Hold and move slowly along the wall to even it out.',
  size: (height: number, width: number) => `${cm(height)} tall · ${cm(width)} wide`,
  wall: (thinnest: number) => `Thinnest wall ${mm(thinnest)}`,
  evenness,
  legend: { thin: 'Thin', even: 'Even', thick: 'Thick' },
  warnings,
  collapsed: 'The pot collapsed',
  collapses,
  startAgain: 'Start again',
  shelf: (count: number, space: number) => `Shelf ${count}/${space}`,
  backToWheel: 'Back to the wheel',
  emptyShelf: 'Pots that you keep will stand here.',
  chooseHint: 'Tap a pot to look closer.',
  shapes,
  reshape: 'Reshape',
  recycle: 'Recycle',
  recycleQuestion: 'Turn this pot back into clay?',
  cancel: 'Cancel',
};
