import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { type PerspectiveCamera } from 'three';
import { heightOf } from '../clay/clay';
import { measure } from '../clay/measure';
import { widestOf } from '../clay/sides';
import { shelfSpace } from '../economy/shop';
import { levelBottom, sizeOf } from '../kiln/loading';
import { currentKiln, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { View } from '../types';
import { CAMERA_FOV, frame, GLAZE_X, KILN_X, LOADING_X, shelfLayout, SHELF_X, type Shot, type Subject } from './framing';
import { live } from './live';
import { blockRadius, PLASTER_BASE } from './mouldGeometry';

/** Room for the smallest pots to grow without the camera moving much. */
const LEAST_HEIGHT = 12;

function subjectOf(view: View, screenWidth: number, screenHeight: number): Subject {
  if (view === 'shelf') {
    const layout = shelfLayout(screenWidth, screenHeight, shelfSpace(useGameStore.getState().owned));
    return { x: SHELF_X, y: layout.height / 2, z: -12, width: layout.width + 12, height: layout.height + 10, tilt: 0.16 };
  }
  const { selectedPiece, shelf, firings, glazing } = useGameStore.getState();
  if (view === 'glaze') {
    const piece = shelf.find(({ id }) => id === selectedPiece);
    const size = piece ? measure(piece.clay) : { height: 12, width: 12 };
    if (glazing === 'brush') {
      return { x: GLAZE_X, y: size.height / 2 - 0.5, z: 0, width: size.width + 9, height: size.height + size.width * 0.25 + 5, tilt: 0.24 };
    }
    return { x: GLAZE_X, y: size.height / 2 - 1.5, z: 0, width: size.width + 15, height: size.height + 23, tilt: 0.36 };
  }
  if (view === 'casting') {
    const { moulds, mouldId } = useGameStore.getState();
    const mould = moulds.find(({ id }) => id === mouldId);
    const [tall, wide] = mould ? [heightOf(mould.clay) + PLASTER_BASE, blockRadius(mould.clay) * 2] : [12, 16];
    const { phase } = useViewStore.getState().casting;
    // From above while it fills, to see into the mould, and lower down to look at the new pot.
    const isOpen = phase === 'opened' || phase === 'torn';
    const tilt = isOpen ? 0.36 : 0.8;
    return { x: GLAZE_X, y: tall / 2, z: 0, width: isOpen ? wide * 1.7 : wide + 7, height: tall * Math.cos(tilt) + wide * Math.sin(tilt) + 6, tilt };
  }
  if (view === 'kiln') {
    const { level } = useGameStore.getState();
    const kiln = currentKiln(useGameStore.getState());
    const { radius, height } = sizeOf(kiln);
    const whole = { x: LOADING_X, z: 0, width: radius * 2 + 18 };
    if (level === null) return { ...whole, y: height / 2, height: height + 14, tilt: 0.28 };
    // Steep enough to see between the pieces.
    return { ...whole, y: levelBottom(kiln, level) + 4, width: radius * 2 + 5, height: radius * 2 + 10, tilt: 0.98 };
  }
  if (view === 'opening') {
    const size = firings[0] ? measure(firings[0].before.clay) : { height: 12, width: 12 };
    return { x: KILN_X, y: size.height / 2, z: 0, width: size.width + 10, height: size.height * 1.1 + size.width * 0.3 + 7, tilt: 0.28 };
  }
  const pot = live.clay;
  const tall = Math.max(pot ? heightOf(pot) : 0, LEAST_HEIGHT);
  const wide = Math.max(pot ? widestOf(pot) : 0, 7);
  const { tilt } = live;
  // From above, the depth of the pot takes up room instead of its height.
  const height = tall * 1.15 * Math.cos(tilt) + wide * 2 * Math.sin(tilt) + 6;
  return { x: 0, y: tall * 0.5 - 0.5, z: 0, width: wide * 2 + 9, height, tilt };
}

/** Frames the pot, the shelf or a work place, and glides between them. Stays still while the clay is touched. */
export function CameraRig() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const { width, height } = useThree((state) => state.size);
  const now = useRef<(Subject & Shot) | null>(null);

  const lastView = useRef<View>('wheel');

  useFrame((_, seconds) => {
    const view = useGameStore.getState().view;
    // The kiln is opened after a night in the dark, so there is nothing to glide past.
    if (view === 'opening' && lastView.current !== 'opening') now.current = null;
    lastView.current = view;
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

    live.pixel = (2 * at.distance * Math.tan((CAMERA_FOV * Math.PI) / 360)) / height;
    camera.position.set(at.x, at.y + Math.sin(at.tilt) * at.distance, at.z + Math.cos(at.tilt) * at.distance);
    camera.lookAt(at.x, at.y, at.z);
    camera.setViewOffset(width, height, -at.shiftX, -at.shiftY, width, height);
  }, -1);
  return null;
}
