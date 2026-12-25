import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Finger } from '../clay/throwing';

const PLANE = new Plane(new Vector3(0, 0, 1), 0);
const raycaster = new Raycaster();
const pointer = new Vector2();
const hit = new Vector3();

export interface FingerState {
  /** Null while nothing is pressed. */
  pressed: Finger | null;
  /** Position of a mouse that is not pressed. */
  hover: Finger | null;
}

/** Follows the first finger, or the mouse, on the upright plane through the middle of the wheel. */
export function useFinger(isActive: boolean) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);
  const state = useRef<FingerState>({ pressed: null, hover: null });

  useEffect(() => {
    if (!isActive) return;
    let active: number | null = null;
    const locate = ({ clientX, clientY }: PointerEvent): Finger | null => {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      pointer.set(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.ray.intersectPlane(PLANE, hit) && { x: hit.x, y: hit.y };
    };
    const down = (event: PointerEvent) => {
      if (active !== null || event.button !== 0) return;
      active = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      state.current = { pressed: locate(event), hover: null };
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId === active) state.current.pressed = locate(event);
      else if (active === null && event.pointerType === 'mouse') state.current.hover = locate(event);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = null;
      state.current.pressed = null;
    };
    const leave = () => {
      state.current.hover = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('pointerleave', leave);
      state.current = { pressed: null, hover: null };
    };
  }, [camera, canvas, isActive]);

  return state;
}
