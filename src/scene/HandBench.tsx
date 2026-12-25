import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Raycaster, Vector2, type Group, type Mesh } from 'three';
import { copyClay, heightOf, ringMiddles } from '../clay/clay';
import { createPinching } from '../clay/pinching';
import { createHandClay, type Touch } from '../clay/sides';
import { WOBBLE_FROM } from '../clay/strength';
import { sfx, unlockSfx } from '../services/sfx';
import { useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import { tilted } from './framing';
import { live } from './live';
import { createPotGeometry, updatePotGeometry } from './potGeometry';
import { clayColor, clayDents, plaster } from './textures';

const NOTHING = createHandClay('small');
const TURN_PER_PIXEL = 0.012;
/** Radians per second while the board turns by itself. */
const SPIN = 1.5;
const LONGEST_FRAME = 1 / 15;
/** The colour of the clay, and a paler one that lets the colours for thickness show. */
const LOOK = { clay: '#a87a60', measured: '#e8ded2' };

interface Finger {
  pointer: number;
  x: number;
  y: number;
  isShaping: boolean;
}

/** A turning board with a pot that is built by hand. A finger on the pot shapes it, and beside it turns and tilts the view. */
export function HandBench() {
  const lump = useGameStore((state) => state.clay);
  const clay = lump ?? NOTHING;
  const isActive = useGameStore((state) => state.view === 'wheel');
  const isMeasured = useGameStore((state) => state.isCutaway && !state.collapse);
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);
  const board = useRef<Group>(null);
  const potMesh = useRef<Mesh>(null);
  const finger = useRef<Finger | null>(null);
  const caster = useMemo(() => new Raycaster(), []);

  /** Set to the shape that this component saved itself, which must not restart the pot. */
  const saved = useRef(clay);
  const pinching = useRef<ReturnType<typeof createPinching>>(null);
  if (!pinching.current || saved.current !== clay) {
    pinching.current = createPinching(clay, Math.random);
    saved.current = clay;
  }

  const [pot, color, dents, surface] = useMemo(() => [createPotGeometry(), clayColor(), clayDents(), plaster()] as const, []);
  useEffect(
    () => () => {
      for (const item of [pot, color, dents, surface]) item.dispose();
    },
    [pot, color, dents, surface],
  );

  /** The place on the wall under a point on the screen, or null beside the pot and on its floor. */
  const touchAt = useRef((_x: number, _y: number): Touch | null => null);
  touchAt.current = (x, y) => {
    const mesh = potMesh.current;
    if (!mesh?.visible) return null;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    caster.setFromCamera(new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2), camera);
    const [hit] = caster.intersectObject(mesh, false);
    if (!hit || (hit.uv?.y ?? 2) > 1.99) return null;
    const place = mesh.worldToLocal(hit.point.clone());
    return { angle: Math.atan2(place.z, place.x), y: place.y };
  };

  useEffect(() => {
    if (!isActive) return;
    const down = (event: PointerEvent) => {
      if (finger.current || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      unlockSfx();
      const { clientX: x, clientY: y } = event;
      finger.current = { pointer: event.pointerId, x, y, isShaping: touchAt.current(x, y) !== null };
    };
    const move = (event: PointerEvent) => {
      const now = finger.current;
      if (event.pointerId !== now?.pointer) return;
      if (!now.isShaping) {
        if (board.current) board.current.rotation.y += (event.clientX - now.x) * TURN_PER_PIXEL;
        live.tilt = tilted(live.tilt, event.clientY - now.y);
      }
      now.x = event.clientX;
      now.y = event.clientY;
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId === finger.current?.pointer) finger.current = null;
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
      finger.current = null;
    };
  }, [canvas, isActive]);

  /** True while the shape differs from the one in the store. */
  const isChanged = useRef(false);
  /** What was drawn last, since a pot that nobody touches does not have to be drawn again. */
  const drawn = useRef<unknown[]>([]);

  useFrame((_, elapsed) => {
    const { step, state } = pinching.current!;
    const { tool, saveShape, fold, setWarning } = useGameStore.getState();
    const seconds = Math.min(elapsed, LONGEST_FRAME);
    const now = isActive && lump ? finger.current : null;
    if (isActive && board.current && useViewStore.getState().isSpinning && !state.collapse) board.current.rotation.y += seconds * SPIN;
    board.current?.updateMatrixWorld();

    const touch = now?.isShaping && !state.collapse ? touchAt.current(now.x, now.y) : null;
    const wasFolding = state.collapse !== null && state.collapse.progress < 1;
    if (step(seconds, touch, tool)) {
      sfx.collapse();
      fold(state.collapse!.cause);
    }
    if (touch) isChanged.current = true;
    if (!now && isChanged.current) {
      isChanged.current = false;
      if (!state.collapse) {
        const shape = copyClay(state.clay);
        saved.current = shape;
        saveShape(shape);
      }
    }
    live.clay = state.clay;
    live.isTouched = now !== null && now.isShaping;

    const strain = state.collapse ? 0 : Math.min(Math.max((state.strain.amount - WOBBLE_FROM) / (1 - WOBBLE_FROM), 0), 1);
    if (!state.collapse) setWarning(strain > 0 ? state.strain.cause : null);

    const look = [state, isMeasured, touch !== null];
    if (!touch && !wasFolding && look.every((value, i) => value === drawn.current[i])) return;
    drawn.current = look;
    updatePotGeometry(pot, state.clay, false, {
      contact: touch && { ...touch, y: Math.min(touch.y, heightOf(state.clay)), strength: 1 },
      weak: strain > 0 ? { y: ringMiddles(state.clay)[state.strain.ring]!, amount: strain } : null,
      fold: state.collapse?.progress ?? 0,
      isMeasured,
    });
  });

  return (
    <group>
      <group ref={board}>
        <mesh ref={potMesh} visible={lump !== null} geometry={pot} castShadow receiveShadow frustumCulled={false}>
          <meshPhysicalMaterial
            vertexColors
            color={isMeasured ? LOOK.measured : LOOK.clay}
            map={color}
            bumpMap={dents}
            bumpScale={2.5}
            roughness={0.55}
            clearcoat={0.2}
            clearcoatRoughness={0.5}
          />
        </mesh>
        <mesh position={[0, -0.7, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[15, 15, 1.4, 64]} />
          <meshStandardMaterial map={surface} color="#e9e4da" roughness={0.9} />
        </mesh>
      </group>
      <mesh position={[0, -4.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3, 8, 5.6, 32]} />
        <meshStandardMaterial color="#6f7777" roughness={0.5} metalness={0.4} />
      </mesh>
    </group>
  );
}
