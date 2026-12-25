import { GLAZES, type GlazeId } from '../types';

interface Glaze {
  /** Dull and chalky before firing. */
  raw: string;
  fired: string;
  /** Glazes above 1 run more easily. */
  fluidity: number;
}

export const CATALOG: Record<GlazeId, Glaze> = {
  snow: { raw: '#e9e2dc', fired: '#f3eee2', fluidity: 0.8 },
  celadon: { raw: '#c5c4ad', fired: '#7fb09a', fluidity: 1 },
  cobalt: { raw: '#b5a3b8', fired: '#1f429c', fluidity: 1 },
  tenmoku: { raw: '#a4705c', fired: '#3b1d13', fluidity: 1.1 },
  honey: { raw: '#d9bd90', fired: '#cf8a22', fluidity: 1.5 },
  turquoise: { raw: '#bcd0c8', fired: '#2aa5a0', fluidity: 1.2 },
  copper: { raw: '#b9b3a4', fired: '#9c1f26', fluidity: 1.3 },
};

/** Overlapping glazes melt together into a third colour. Listed in the order of `GLAZES`. */
const TOGETHER: Record<string, string> = {
  'snow+celadon': '#bcd8c6',
  'snow+cobalt': '#6f95dc',
  'snow+tenmoku': '#b9895c',
  'snow+honey': '#efc678',
  'celadon+cobalt': '#2c8496',
  'celadon+tenmoku': '#5e6e35',
  'celadon+honey': '#a6a83e',
  'cobalt+tenmoku': '#2d2a5c',
  'cobalt+honey': '#4d6d3c',
  'tenmoku+honey': '#8f3f14',
  'snow+turquoise': '#9adbd3',
  'celadon+turquoise': '#4fae93',
  'cobalt+turquoise': '#1d6fa8',
  'tenmoku+turquoise': '#2f5a4e',
  'honey+turquoise': '#7fa04a',
  'snow+copper': '#e3a3a0',
  'celadon+copper': '#8a6a62',
  'cobalt+copper': '#5a2470',
  'tenmoku+copper': '#5e1714',
  'honey+copper': '#c4501f',
  'turquoise+copper': '#6b4a78',
};

export function meltedColor(a: GlazeId, b: GlazeId): string {
  if (a === b) return CATALOG[a].fired;
  const [first, second] = [a, b].sort((x, y) => GLAZES.indexOf(x) - GLAZES.indexOf(y));
  return TOGETHER[`${first}+${second}`]!;
}
