import { useThree } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { Plane, Raycaster, Vector2, Vector3, type Mesh } from 'three';
import type { Finger } from '../clay/throwing';
import { tilted } from './framing';
import { live } from './live';

/** A press this close to the pot, in pixels, still counts as touching it. */
const NEARBY = 28;
const AROUND = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4;
  return [Math.cos(angle) * NEARBY, Math.sin(angle) * NEARBY] as const;
});

const raycaster = new Raycaster();
const pointer = new Vector2();
const hit = new Vector3();

export interface FingerState {
  /** Null while nothing presses the clay. */
  pressed: Finger | null;
  /** Position of a mouse that points at the clay without pressing. */
  hover: Finger | null;
}

/**
 * Follows the first finger, or the mouse. A drag that starts on the pot shapes it, and any other drag
 * tilts the view.
 */
export function useFinger(isActive: boolean, pot: RefObject<Mesh | null>) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);
  const state = useRef<FingerState>({ pressed: null, hover: null });

  useEffect(() => {
    if (!isActive) return;
    let active: number | null = null;
    /** The upright plane through the place that was touched, or null while tilting the view. */
    let plane: Plane | null = null;
    let lastY = 0;

    const aim = (x: number, y: number) => {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      pointer.set(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
      raycaster.setFromCamera(pointer, camera);
    };
    const touched = (x: number, y: number): Vector3 | null => {
      // Hidden while there is no clay.
      if (!pot.current?.parent?.visible) return null;
      aim(x, y);
      return raycaster.intersectObject(pot.current, false)[0]?.point ?? null;
    };
    const nearby = (x: number, y: number): Vector3 | null => {
      for (const [dx, dy] of AROUND) {
        const point = touched(x + dx, y + dy);
        if (point) return point;
      }
      return null;
    };
    const locate = ({ clientX, clientY }: PointerEvent, on: Plane): Finger | null => {
      aim(clientX, clientY);
      return raycaster.ray.intersectPlane(on, hit) && { x: hit.x, y: hit.y };
    };

    const down = (event: PointerEvent) => {
      if (active !== null || event.button !== 0) return;
      active = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      lastY = event.clientY;
      const point = touched(event.clientX, event.clientY) ?? nearby(event.clientX, event.clientY);
      plane = point && new Plane(new Vector3(0, 0, 1), -point.z);
      state.current = { pressed: plane && locate(event, plane), hover: null };
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId === active) {
        if (plane) state.current.pressed = locate(event, plane);
        else live.tilt = tilted(live.tilt, event.clientY - lastY);
        lastY = event.clientY;
      } else if (active === null && event.pointerType === 'mouse') {
        const point = touched(event.clientX, event.clientY);
        state.current.hover = point && { x: point.x, y: point.y };
      }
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
  }, [camera, canvas, isActive, pot]);

  return state;
}
