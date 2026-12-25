import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group, Mesh } from 'three';
import { copyClay, createClay, heightOf, ringMiddles } from '../clay/clay';
import { WOBBLE_FROM } from '../clay/strength';
import { createThrowing } from '../clay/throwing';
import { sfx, unlockSfx } from '../services/sfx';
import { useGameStore } from '../state/gameStore';
import { live } from './live';
import { createPotGeometry, createSectionGeometry, updatePotGeometry, updateSectionGeometry } from './potGeometry';
import { clayColor, clayRidges, plateSurface } from './textures';
import { useFinger } from './useFinger';

const NOTHING = createClay('small');
/** Turns per second. */
const SPEED = 1.5;
/** Longest step, so the clay does not jump after a pause. */
const LONGEST_FRAME = 1 / 15;

/** The turning wheel and the pot that is being shaped on it. */
export function Wheel() {
  const lump = useGameStore((state) => state.clay);
  // Without clay the wheel turns empty, around a lump that is not shown.
  const clay = lump ?? NOTHING;
  const isActive = useGameStore((state) => state.view === 'wheel');
  const isCutaway = useGameStore((state) => state.isCutaway && !state.collapse);
  const potMesh = useRef<Mesh>(null);
  const finger = useFinger(isActive, potMesh);

  /** Set to the shape that this component saved itself, which must not restart the pot. */
  const saved = useRef(clay);
  const throwing = useRef<ReturnType<typeof createThrowing>>(null);
  if (!throwing.current || saved.current !== clay) {
    throwing.current = createThrowing(clay, Math.random);
    saved.current = clay;
  }

  const [pot, section] = useMemo(() => [createPotGeometry(), createSectionGeometry()], []);
  const [color, ridges, surface] = useMemo(() => [clayColor(), clayRidges(), plateSurface()], []);
  useEffect(
    () => () => {
      for (const item of [pot, section, color, ridges, surface]) item.dispose();
    },
    [pot, section, color, ridges, surface],
  );

  const holder = useRef<Group>(null);
  const plate = useRef<Mesh>(null);
  const turns = useRef(0);
  const speed = useRef(SPEED);
  const wasTouched = useRef(false);

  useFrame((_, elapsed) => {
    const { step, state } = throwing.current!;
    const { tool, saveShape, fold, setWarning } = useGameStore.getState();
    const seconds = Math.min(elapsed, LONGEST_FRAME);
    const pressed = isActive && lump ? finger.current.pressed : null;

    const hasFolded = step(seconds, pressed, tool);
    if (hasFolded) {
      sfx.collapse();
      fold(state.collapse!.cause);
    }
    const isTouched = state.contact !== null && state.contact.strength > 0;
    if (isTouched && !wasTouched.current) unlockSfx();
    if (!isTouched && wasTouched.current && !state.collapse) {
      const shape = copyClay(state.clay);
      saved.current = shape;
      saveShape(shape);
    }
    wasTouched.current = isTouched;
    live.clay = state.clay;
    live.isTouched = pressed !== null;

    const strain = state.collapse ? 0 : Math.min(Math.max((state.strain.amount - WOBBLE_FROM) / (1 - WOBBLE_FROM), 0), 1);
    if (!state.collapse) setWarning(strain > 0 ? state.strain.cause : null);

    // The wheel stops when a pot folds, and rests while the shelf is showing.
    const target = state.collapse || !isActive ? 0 : SPEED;
    speed.current += (target - speed.current) * Math.min(seconds * 4, 1);
    turns.current = (turns.current + speed.current * seconds) % 1;
    // Moving the texture looks the same as turning the pot, and also works for half a pot.
    color.offset.x = turns.current;
    const angle = -turns.current * Math.PI * 2;
    if (plate.current) plate.current.rotation.y = angle;
    const sway = 0.02 + strain * 0.45;
    holder.current?.position.set(Math.cos(angle) * sway, 0, Math.sin(angle) * sway);
    holder.current?.rotation.set(Math.sin(angle) * strain * 0.03, 0, -Math.cos(angle) * strain * 0.03);

    const { hover } = finger.current;
    const height = heightOf(state.clay);
    const isHovering = !pressed && hover !== null && !state.collapse && hover.y > 0 && hover.y < height;
    const contact = state.contact ?? (isHovering ? { y: hover.y, strength: 0.5 } : null);
    const weak = strain > 0 ? { y: ringMiddles(state.clay)[state.strain.ring]!, amount: strain } : null;
    updatePotGeometry(pot, state.clay, isCutaway && !state.collapse, { contact, weak, fold: state.collapse?.progress ?? 0 });
    if (isCutaway && !state.collapse) updateSectionGeometry(section, state.clay);
  });

  return (
    <group>
      <group ref={holder} visible={lump !== null}>
        <mesh ref={potMesh} geometry={pot} castShadow receiveShadow frustumCulled={false}>
          <meshPhysicalMaterial
            vertexColors
            color="#a87a60"
            map={color}
            bumpMap={ridges}
            bumpScale={1.5}
            roughness={0.42}
            clearcoat={0.5}
            clearcoatRoughness={0.35}
          />
        </mesh>
        {isCutaway && (
          <mesh geometry={section} frustumCulled={false}>
            <meshBasicMaterial vertexColors toneMapped={false} side={2} />
          </mesh>
        )}
      </group>

      <mesh ref={plate} position={[0, -0.6, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[17, 17, 1.2, 64]} />
        <meshStandardMaterial map={surface} color="#c9ccc6" roughness={0.6} />
      </mesh>
      <mesh position={[0, -4, 0]}>
        <cylinderGeometry args={[4, 5, 6, 24]} />
        <meshStandardMaterial color="#5c6166" metalness={0.6} roughness={0.45} />
      </mesh>
      {/* The splash pan around the wheel. */}
      <mesh position={[0, -4.6, 0]} receiveShadow>
        <cylinderGeometry args={[24, 21, 6, 64, 1, true]} />
        <meshStandardMaterial color="#51707a" roughness={0.5} side={2} />
      </mesh>
      <mesh position={[0, -1.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[24, 0.45, 12, 64]} />
        <meshStandardMaterial color="#5f828d" roughness={0.45} />
      </mesh>
      <mesh position={[0, -7.4, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[21.2, 48]} />
        <meshStandardMaterial color="#46626b" roughness={0.6} />
      </mesh>
    </group>
  );
}
