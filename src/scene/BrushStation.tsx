import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Raycaster, Vector2, type Group, type Mesh } from 'three';
import { heightOf } from '../clay/clay';
import { BRUSHES, lowestFor, MOST_NUMBERS, numbersIn, radiusAt, turnBetween } from '../glaze/strokes';
import { useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { Piece, Stroke } from '../types';
import { GLAZE_X } from './framing';
import { usePotGeometry, usePotMaterial } from './Pot';
import { bodyColor } from './potMaterial';

const TURN_PER_PIXEL = 0.012;
const SPIN = 2.4;
/** A new point is added when the brush has moved this far, in centimetres. */
const STEP = 0.25;
const rounded = (value: number) => Math.round(value * 100) / 100;

/** The pot on a banding wheel. A finger on the pot paints, and beside it turns the pot. */
function PaintedPot({ piece }: { piece: Piece }) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);
  const geometry = usePotGeometry(piece.clay);
  const { material, dress, paint } = usePotMaterial();
  const turntable = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);
  const finger = useRef<{ pointer: number; x: number; y: number; isPainting: boolean } | null>(null);
  const stroke = useRef<Stroke | null>(null);
  const caster = useRef(new Raycaster());
  const paintAt = useRef(() => {});
  const pieceNow = useRef(piece);
  pieceNow.current = piece;

  useEffect(() => {
    dress(piece);
    material.color.set(bodyColor(piece));
  }, [dress, material, piece]);

  useEffect(() => {
    /** Where the finger is on the outside of the pot, in its own directions, or null beside it. */
    const touch = (x: number, y: number) => {
      if (!mesh.current) return null;
      const { left, top, width, height } = canvas.getBoundingClientRect();
      caster.current.setFromCamera(new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2), camera);
      const [hit] = caster.current.intersectObject(mesh.current);
      if (!hit) return null;
      const place = mesh.current.worldToLocal(hit.point.clone());
      return { angle: Math.atan2(place.z, place.x), height: place.y, isOutside: (hit.uv?.y ?? 2) <= 1 };
    };
    paintAt.current = () => {
      const now = finger.current;
      if (!now?.isPainting) return;
      const place = touch(now.x, now.y);
      if (!place?.isOutside) return;
      const { clay, strokes } = pieceNow.current;
      const { glaze } = useGameStore.getState();
      const size = BRUSHES[useViewStore.getState().brush];
      const angle = rounded(place.angle);
      const height = rounded(Math.min(Math.max(place.height, lowestFor(size)), heightOf(clay)));
      const current = stroke.current;
      if (numbersIn(strokes) + (current?.points.length ?? 0) >= MOST_NUMBERS) return;
      if (!current) {
        stroke.current = { glaze, size, points: [angle, height] };
        paint(clay, stroke.current, 0);
        return;
      }
      const { points } = current;
      const [lastAngle, lastHeight] = [points.at(-2)!, points.at(-1)!];
      if (Math.hypot(turnBetween(lastAngle, angle) * radiusAt(clay, height, angle), height - lastHeight) < STEP) return;
      points.push(angle, height);
      paint(clay, current, points.length - 4);
    };

    const down = (event: PointerEvent) => {
      if (finger.current || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      const { clientX: x, clientY: y } = event;
      finger.current = { pointer: event.pointerId, x, y, isPainting: touch(x, y) !== null };
      paintAt.current();
    };
    const move = (event: PointerEvent) => {
      const now = finger.current;
      if (event.pointerId !== now?.pointer) return;
      if (!now.isPainting && turntable.current) turntable.current.rotation.y += (event.clientX - now.x) * TURN_PER_PIXEL;
      now.x = event.clientX;
      now.y = event.clientY;
      paintAt.current();
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== finger.current?.pointer) return;
      finger.current = null;
      if (stroke.current) useGameStore.getState().addStroke(pieceNow.current.id, stroke.current);
      stroke.current = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [camera, canvas, paint]);

  useFrame((_, elapsed) => {
    if (!useViewStore.getState().isSpinning || !turntable.current) return;
    turntable.current.rotation.y += Math.min(elapsed, 0.1) * SPIN;
    turntable.current.updateMatrixWorld();
    // The pot moves under a brush that is held still.
    paintAt.current();
  });

  return (
    <group ref={turntable}>
      <mesh ref={mesh} geometry={geometry} material={material} castShadow receiveShadow />
      <mesh position={[0, -0.6, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[Math.max(piece.clay.radius[0]! + 3, 9), Math.max(piece.clay.radius[0]! + 3, 9), 1.2, 64]} />
        <meshStandardMaterial color="#8d9494" roughness={0.45} metalness={0.4} />
      </mesh>
    </group>
  );
}

export function BrushStation() {
  const isShown = useGameStore((state) => state.view === 'glaze' && state.glazing === 'brush');
  const piece = useGameStore((state) => state.shelf.find(({ id }) => id === state.selectedPiece));
  if (!isShown || !piece) return null;
  return (
    <group position={[GLAZE_X, 0, 0]}>
      <PaintedPot key={piece.id} piece={piece} />
      <mesh position={[0, -3.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.4, 6, 4, 32]} />
        <meshStandardMaterial color="#6f7777" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[0, -6, 0]} receiveShadow>
        <boxGeometry args={[110, 1.6, 92]} />
        <meshStandardMaterial color="#7a4a30" roughness={0.75} />
      </mesh>
    </group>
  );
}
