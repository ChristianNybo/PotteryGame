import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { heightOf } from '../clay/clay';
import { CATALOG } from '../glaze/catalog';
import { judgeCoat, lowestEdge, MAX_DIPS } from '../glaze/layers';
import { sfx } from '../services/sfx';
import { useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { Dip, Piece } from '../types';
import { GLAZE_X } from './framing';
import { live } from './live';
import { usePotGeometry, usePotMaterial } from './Pot';
import { bodyColor } from './potMaterial';

/** Height of the rim above the glaze while the pot is waiting. */
const WAITING = 3;
const STEEPEST = 0.45;
const TILT_PER_PIXEL = 0.004;
const FOLLOW_RATE = 12;
const BUCKET_HEIGHT = 11;
/** Dips that are shallower than this do not count. */
const LEAST_DEPTH = 0.4;

/** The pot upside down in the hand. Dragging down lowers it into the glaze, and sideways tilts it. */
function HeldPot({ piece }: { piece: Piece }) {
  const canvas = useThree((state) => state.gl.domElement);
  const geometry = usePotGeometry(piece.clay);
  const { material, dress } = usePotMaterial();
  const holder = useRef<Group>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  /** `depth` is how far the middle of the rim is below the glaze. */
  const hand = useRef({ depth: -WAITING, goal: -WAITING, angle: 0 });
  const dip = useRef<Dip | null>(null);
  const setDipping = useViewStore((state) => state.setDipping);
  const height = heightOf(piece.clay);

  useEffect(() => {
    let active: number | null = null;
    const down = (event: PointerEvent) => {
      if (active !== null || event.button !== 0) return;
      active = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      drag.current = { x: event.clientX, y: event.clientY };
      hand.current.goal = hand.current.depth;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== active || !drag.current) return;
      const { x, y } = drag.current;
      const { goal, angle } = hand.current;
      hand.current.goal = Math.min(Math.max(goal + (event.clientY - y) * live.pixel, -WAITING), height + 1);
      hand.current.angle = Math.min(Math.max(angle - (event.clientX - x) * TILT_PER_PIXEL, -STEEPEST), STEEPEST);
      drag.current = { x: event.clientX, y: event.clientY };
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = null;
      drag.current = null;
      hand.current.goal = -WAITING;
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
      setDipping(null);
    };
  }, [canvas, height, setDipping]);

  useFrame((_, elapsed) => {
    const now = hand.current;
    const seconds = Math.min(elapsed, 0.1);
    const { glaze, addDip } = useGameStore.getState();
    // A pot with every layer it can hold stays above the bucket.
    const goal = piece.dips.length >= MAX_DIPS && !dip.current ? -WAITING : now.goal;
    now.depth += (goal - now.depth) * (1 - Math.exp(-seconds * FOLLOW_RATE));

    if (now.depth > 0) {
      if (!dip.current) sfx.dip();
      const current = (dip.current ??= { glaze, depth: 0, angle: now.angle, seconds: 0 });
      current.seconds += seconds;
      const depth = now.depth / Math.cos(now.angle);
      if (depth > current.depth) Object.assign(current, { depth, angle: now.angle });
      const lowest = lowestEdge(piece.clay, current);
      setDipping({
        covered: lowest === null ? 0 : Math.round((1 - lowest / height) * 20) / 20,
        coat: judgeCoat(current.glaze, current.seconds),
      });
    } else if (dip.current) {
      const finished = dip.current;
      dip.current = null;
      setDipping(null);
      if (finished.depth >= LEAST_DEPTH) addDip(piece.id, finished);
    }

    dress(piece, 0, dip.current ?? undefined);
    material.color.set(bodyColor(piece));
    holder.current?.position.set(0, -now.depth, 0);
    holder.current?.rotation.set(0, 0, Math.PI + now.angle);
  });

  return (
    <group ref={holder}>
      <mesh geometry={geometry} material={material} position={[0, -height, 0]} castShadow receiveShadow />
    </group>
  );
}

/** A bucket of glaze that is just wide enough for the pot. */
export function GlazeStation() {
  const isShown = useGameStore((state) => state.view === 'glaze' && state.glazing === 'dip');
  const piece = useGameStore((state) => state.shelf.find(({ id }) => id === state.selectedPiece));
  const glaze = useGameStore((state) => state.glaze);
  if (!isShown || !piece) return null;
  const radius = Math.max(...piece.clay.radius) + 4.5;
  return (
    <group position={[GLAZE_X, 0, 0]}>
      <HeldPot key={piece.id} piece={piece} />
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 64]} />
        <meshStandardMaterial color={CATALOG[glaze].raw} roughness={0.22} />
      </mesh>
      <mesh position={[0, 1.2 - BUCKET_HEIGHT / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius + 0.3, radius - 1, BUCKET_HEIGHT, 64, 1, true]} />
        <meshStandardMaterial color="#e6e1d6" roughness={0.45} side={2} />
      </mesh>
      <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[radius + 0.3, 0.4, 12, 64]} />
        <meshStandardMaterial color="#f1ede4" roughness={0.4} />
      </mesh>
      <mesh position={[0, -BUCKET_HEIGHT + 0.4, 0]} receiveShadow>
        <boxGeometry args={[110, 1.6, 92]} />
        <meshStandardMaterial color="#7a4a30" roughness={0.75} />
      </mesh>
    </group>
  );
}
