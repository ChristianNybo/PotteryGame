import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, type Group, type PointLight } from 'three';
import { measure } from '../clay/measure';
import type { Firing } from '../economy/night';
import { useGameStore } from '../state/gameStore';
import { KILN_X } from './framing';
import { usePotGeometry, usePotMaterial } from './Pot';
import { bodyColor } from './potMaterial';

/** Seconds before the colours start to change, and how long that takes. */
const PAUSE = 0.7;
const CHANGE = 2.2;
const TURNS_PER_SECOND = 0.06;
const HOT = new Color('#ff5a1a');

/** The piece as it went in, which glows and then cools down with its fired colours. */
function FiredPot({ before, after }: Firing) {
  const geometry = usePotGeometry(before.clay);
  const { material, dress } = usePotMaterial();
  const turntable = useRef<Group>(null);
  const glow = useRef<PointLight>(null);
  const seconds = useRef(0);
  const [from, to] = useMemo(() => [new Color(bodyColor(before)), new Color(bodyColor(after ?? before))], [after, before]);

  // A fault comes around to the front just as the text appears.
  const fault = after?.damage?.kind === 'kissed' ? after.damage.angle : after?.scorch?.angle;
  const start = fault === undefined ? 0 : fault - Math.PI / 2 - (PAUSE + CHANGE) * TURNS_PER_SECOND * Math.PI * 2;

  useFrame((_, elapsed) => {
    seconds.current += Math.min(elapsed, 0.1);
    const change = Math.min(Math.max((seconds.current - PAUSE) / CHANGE, 0), 1);
    dress(after ?? before, after?.stage === 'finished' ? change : 0);
    material.color.lerpColors(from, to, change);
    const heat = Math.sin(Math.PI * change);
    material.emissive.copy(HOT);
    material.emissiveIntensity = heat * 0.55;
    if (glow.current) glow.current.intensity = 400 + heat * 5000;
    if (turntable.current) turntable.current.rotation.y += elapsed * TURNS_PER_SECOND * Math.PI * 2;
  });

  return (
    <>
      <pointLight ref={glow} position={[0, 16, 26]} color="#ff9a52" distance={120} />
      <group ref={turntable} rotation-y={start}>
        {after ? <mesh geometry={geometry} material={material} castShadow receiveShadow /> : <Shards piece={before} />}
      </group>
    </>
  );
}

/** What is left of a piece that burst. */
function Shards({ piece }: { piece: Firing['before'] }) {
  const { width } = measure(piece.clay);
  return Array.from({ length: 16 }, (_, i) => {
    const angle = i * 2.4;
    const distance = (width / 2) * Math.sqrt((i + 0.5) / 16) * 1.15;
    return (
      <mesh
        key={i}
        position={[Math.cos(angle) * distance, 0.5 + (i % 4) * 0.45, Math.sin(angle) * distance]}
        rotation={[-1.3 + (i % 5) * 0.22, angle, (i % 3) * 0.35]}
        castShadow
        receiveShadow
      >
        {/* A curved piece of wall. */}
        <cylinderGeometry args={[4, 4.3, 2.4 + (i % 3), 8, 1, true, 0, 0.5 + (i % 4) * 0.13]} />
        <meshStandardMaterial color={i % 2 ? '#d98d65' : '#c77f5a'} roughness={0.9} side={2} />
      </mesh>
    );
  });
}

/** The open kiln, with one piece at a time in front of the bricks. */
export function KilnOpening() {
  const firing = useGameStore((state) => (state.view === 'opening' ? state.firings[0] : undefined));
  if (!firing) return null;
  return (
    <group position={[KILN_X, 0, 0]}>
      <FiredPot key={firing.before.id} {...firing} />
      <mesh position={[0, -1, 0]} receiveShadow>
        <cylinderGeometry args={[24, 24, 2, 64]} />
        <meshStandardMaterial color="#d9cdb8" roughness={0.95} />
      </mesh>
      {/* Rows of bricks, every other one shifted by half a brick. */}
      {Array.from({ length: 9 }, (_, row) =>
        Array.from({ length: 9 }, (_, column) => (
          <mesh key={`${row},${column}`} position={[(column - 4) * 15.4 + (row % 2) * 7.7, row * 6.8 - 8, -34]} receiveShadow>
            <boxGeometry args={[15, 6.4, 6]} />
            <meshStandardMaterial color={['#c08a63', '#b67f59', '#c99670'][(row * 2 + column) % 3]} roughness={0.95} />
          </mesh>
        )),
      )}
      <mesh position={[0, 20, -36]}>
        <planeGeometry args={[150, 76]} />
        <meshStandardMaterial color="#5c3a28" roughness={1} />
      </mesh>
      <mesh position={[0, -6, 0]} receiveShadow>
        <boxGeometry args={[150, 8, 74]} />
        <meshStandardMaterial color="#8a6248" roughness={0.95} />
      </mesh>
    </group>
  );
}
