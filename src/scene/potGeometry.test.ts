import { expect, test } from 'vitest';
import { createClay, shape } from '../clay/clay';
import { createHandClay, push } from '../clay/sides';
import { CAMERA_FOV, frame, START_TILT, tilted } from './framing';
import { createPotGeometry, createSectionGeometry, updatePotGeometry, updateSectionGeometry } from './potGeometry';

const pot = createClay('medium');
shape(pot, 4, 2, 1);

const built = createHandClay('medium') as Parameters<typeof push>[0];
push(built, { angle: 1, y: 3 }, 1, 1);
push(built, { angle: 4, y: 3 }, -1, 0.7);

test.each([
  ['round', pot, false],
  ['cut', pot, true],
  ['hand-built', built, false],
] as const)('surfaces face outwards (%s)', (_, pot, isCutaway) => {
  const geometry = createPotGeometry();
  updatePotGeometry(geometry, pot, isCutaway);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.getIndex()!;
  const at = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)] as const;
  let checked = 0;
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const [p, q, r] = [at(a), at(b), at(c)];
    const [u, w] = [q.map((n, k) => n - p[k]!), r.map((n, k) => n - p[k]!)] as [number[], number[]];
    const face = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    if (Math.hypot(...face) < 1e-4) continue;
    expect(face[0]! * normal.getX(a) + face[1]! * normal.getY(a) + face[2]! * normal.getZ(a)).toBeGreaterThan(-1e-6);
    checked++;
  }
  expect(checked).toBeGreaterThan(5000);
  if (isCutaway) for (let i = 0; i < position.count; i++) expect(position.getZ(i)).toBeLessThan(0.001);
});

test('the cut surface has only real numbers', () => {
  const geometry = createSectionGeometry();
  updateSectionGeometry(geometry, pot);
  expect([...geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true);
});

test('the camera fits the subject between the buttons', () => {
  for (const [width, height, insets] of [
    [390, 844, { top: 66, bottom: 150, left: 0, right: 0 }],
    [844, 390, { top: 0, bottom: 0, left: 150, right: 200 }],
  ] as const) {
    const subject = { width: 30, height: 25 };
    const { distance } = frame(subject, width, height, insets);
    const pixels = height / (2 * distance * Math.tan((CAMERA_FOV * Math.PI) / 360));
    expect(subject.width * pixels).toBeLessThanOrEqual(width - insets.left - insets.right + 0.01);
    expect(subject.height * pixels).toBeLessThanOrEqual(height - insets.top - insets.bottom + 0.01);
  }
});

test('the view tilts with the finger, but never below the wheel or straight down', () => {
  expect(tilted(START_TILT, 40)).toBeGreaterThan(START_TILT);
  expect(tilted(START_TILT, -40)).toBeLessThan(START_TILT);
  expect(tilted(START_TILT, -9999)).toBeGreaterThan(0);
  expect(tilted(START_TILT, 9999)).toBeLessThan(Math.PI / 2);
});
