import { Environment, Lightformer } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { useGameStore } from '../state/gameStore';
import type { View } from '../types';
import { GLAZE_X, KILN_X, LOADING_X } from './framing';
import { plaster, woodGrain } from './textures';

const WALL_Z = -46;
/** Where the sunlight casts shadows. The shelf has painted ones. */
const LIT: Record<View, number> = { wheel: 0, shelf: 0, glaze: GLAZE_X, kiln: LOADING_X, opening: KILN_X, casting: GLAZE_X };

/** The room around the wheel, with soft light from a window on the left. */
export function Studio() {
  const [wall, table] = useMemo(() => {
    const textures = [plaster(), woodGrain()] as const;
    textures[0].repeat.set(11, 4);
    textures[1].repeat.set(4, 3);
    return textures;
  }, []);
  const light = useRef<DirectionalLight>(null);
  const scene = useThree((state) => state.scene);
  useFrame(() => {
    const sun = light.current;
    if (!sun) return;
    const x = LIT[useGameStore.getState().view];
    if (!sun.target.parent) scene.add(sun.target);
    sun.position.x = x - 45;
    sun.target.position.x = x;
  });
  return (
    <>
      {/* Drawn once, from shapes instead of a photo, so nothing has to be downloaded. */}
      <Environment resolution={64} frames={1}>
        <color attach="background" args={['#b9a68d']} />
        <Lightformer intensity={5} color="#fff3df" position={[-6, 5, 4]} scale={[4, 6, 1]} />
        <Lightformer intensity={1.4} color="#dfeaf2" position={[6, 3, 5]} scale={[5, 5, 1]} />
        <Lightformer intensity={1} color="#fff0d8" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
      </Environment>
      <directionalLight
        ref={light}
        position={[-45, 75, 60]}
        color="#ffe9c9"
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={48}
        shadow-camera-bottom={-32}
        shadow-camera-far={200}
        shadow-bias={-0.0006}
        shadow-normalBias={0.12}
      />

      <mesh position={[80, 40, WALL_Z]} receiveShadow>
        <planeGeometry args={[1000, 360]} />
        <meshStandardMaterial map={wall} color="#e6d3ba" roughness={1} />
      </mesh>
      <mesh position={[0, -8, 0]} receiveShadow>
        <boxGeometry args={[104, 1.6, 92]} />
        <meshStandardMaterial map={table} color="#8f6f58" roughness={0.7} />
      </mesh>

      {/* Water bowl with a sponge, and a jar of tools. */}
      <group position={[-32, -7.2, -20]}>
        <mesh position={[0, 3.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[8, 5, 7, 40, 1, true]} />
          <meshStandardMaterial color="#e9e2d4" roughness={0.35} side={2} />
        </mesh>
        <mesh position={[0, 5.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[7.3, 40]} />
          <meshStandardMaterial color="#a9b8b4" roughness={0.08} />
        </mesh>
      </group>
      <group position={[33, -7.2, -22]}>
        <mesh position={[0, 6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[4.6, 4.2, 12, 32, 1, true]} />
          <meshStandardMaterial color="#6f8f86" roughness={0.3} side={2} />
        </mesh>
        {[-0.24, -0.08, 0.1, 0.26].map((lean, i) => (
          <mesh key={lean} position={[lean * 14, 12 + (i % 2) * 1.6, (i % 3) - 1]} rotation={[0.08, 0, -lean]} castShadow>
            <cylinderGeometry args={[0.45, 0.35, 19, 10]} />
            <meshStandardMaterial color={['#d9b384', '#9c6b43', '#caa070', '#7c5334'][i]} roughness={0.7} />
          </mesh>
        ))}
      </group>
    </>
  );
}
