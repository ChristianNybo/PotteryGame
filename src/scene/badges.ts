import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Piece } from '../types';

/** What to do next with a piece, as a small round sign on the shelf. */
const BADGES = {
  drying: { color: '#4d86a8', path: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z' },
  ready: { color: '#5f8a4c', path: 'M5 12.500 10 17.500 19 7.500' },
  glaze: { color: '#8a62a8', path: 'M6 5h12l-1.500 14h-9zM5 9h14' },
  kiln: { color: '#d9581f', path: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.500-6.500C10.500 9 12 7 12 3z' },
  sell: { color: '#b98a12', path: 'M12 5v14M16 8c-1-1.500-7.500-2-7.500 1.200 0 3.300 7.500 2.200 7.500 5.600 0 3.200-7 2.700-8 1' },
  warning: { color: '#c2410c', path: 'M12 5v8M12 18v.500' },
  broken: { color: '#a33226', path: 'm7 7 10 10M17 7 7 17' },
} as const;
type Badge = keyof typeof BADGES;

export function badgeOf({ stage, moisture, damage, dips, strokes, place }: Piece): Badge {
  if (place) return 'kiln';
  if (damage?.kind === 'crack') return 'broken';
  if (stage === 'finished') return 'sell';
  if (stage === 'bisque') return dips.length + strokes.length > 0 ? 'ready' : 'glaze';
  return moisture > 0 ? 'drying' : 'ready';
}

export const paintBadges = () =>
  Object.fromEntries(
    Object.entries(BADGES).map(([name, { color, path }]) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#fffaf2';
      context.beginPath();
      context.arc(48, 48, 46, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = color;
      context.beginPath();
      context.arc(48, 48, 40, 0, Math.PI * 2);
      context.fill();
      context.translate(18, 18);
      context.scale(2.5, 2.5);
      Object.assign(context, { strokeStyle: '#ffffff', lineWidth: 2.4, lineCap: 'round', lineJoin: 'round' });
      context.stroke(new Path2D(path));
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      return [name, texture];
    }),
  ) as Record<Badge, CanvasTexture>;
