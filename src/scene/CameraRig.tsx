import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { type PerspectiveCamera } from 'three';
import { heightOf } from '../clay/clay';
import { SHELF_SPACE, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { View } from '../types';
import { frame, shelfLayout, SHELF_X, type Shot, type Subject } from './framing';
import { live } from './live';

/** Room for the smallest pots to grow without the camera moving much. */
const LEAST_HEIGHT = 12;

function subjectOf(view: View, screenWidth: number, screenHeight: number): Subject {
  if (view === 'shelf') {
    const layout = shelfLayout(screenWidth, screenHeight, SHELF_SPACE);
    return { x: SHELF_X, y: layout.height / 2, z: -12, width: layout.width + 12, height: layout.height + 10, tilt: 0.16 };
  }
  const pot = live.clay;
  const tall = Math.max(pot ? heightOf(pot) : 0, LEAST_HEIGHT);
  const wide = Math.max(pot ? Math.max(...pot.radius) : 0, 7);
  const { tilt } = live;
  // From above, the depth of the pot takes up room instead of its height.
  const height = tall * 1.15 * Math.cos(tilt) + wide * 2 * Math.sin(tilt) + 6;
  return { x: 0, y: tall * 0.5 - 0.5, z: 0, width: wide * 2 + 9, height, tilt };
}

/** Frames the pot or the shelf, and glides between them. Stays still while the clay is touched. */
export function CameraRig() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const { width, height } = useThree((state) => state.size);
  const now = useRef<(Subject & Shot) | null>(null);

  useFrame((_, seconds) => {
    const view = useGameStore.getState().view;
    if (view === 'wheel' && live.isTouched && now.current) return;
    const insets = useViewStore.getState();
    const subject = subjectOf(view, width, height);
    const goal = { ...subject, ...frame(subject, width, height, insets) };
    const share = (rate: number) => 1 - Math.exp(-Math.min(seconds, 0.1) * rate);
    const at = (now.current ??= goal);
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
      // The tilt follows the finger closely, and everything else glides.
      at[key] += (goal[key] - at[key]) * share(key === 'tilt' && view === 'wheel' ? 14 : 5);
    }

    camera.position.set(at.x, at.y + Math.sin(at.tilt) * at.distance, at.z + Math.cos(at.tilt) * at.distance);
    camera.lookAt(at.x, at.y, at.z);
    camera.setViewOffset(width, height, -at.shiftX, -at.shiftY, width, height);
  }, -1);
  return null;
}
