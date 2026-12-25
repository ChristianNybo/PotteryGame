import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { heightOf } from '../clay/clay';
import { warningsFor } from '../kiln/heat';
import { isLoaded, KILN, levelBottom, POST, POST_ANGLES, SAFE_WALL, SHELF_THICKNESS } from '../kiln/loading';
import { useGameStore } from '../state/gameStore';
import { paintBadges } from './badges';
import { LOADING_X } from './framing';
import { Pot } from './Pot';

const WALL = 7;
const COILS = Array.from({ length: 10 }, (_, i) => 4 + i * 5.8);
const SHELF_RADIUS = KILN.radius - 0.8;

/** The back half of the kiln. The front is left out, so the inside can be seen. */
function Shell() {
  const outside = KILN.radius + WALL;
  return (
    <>
      <mesh position={[0, KILN.height / 2, 0]} receiveShadow>
        <cylinderGeometry args={[KILN.radius, KILN.radius, KILN.height, 48, 1, true, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#d8bd9c" roughness={1} side={2} />
      </mesh>
      <mesh position={[0, KILN.height / 2, 0]}>
        <cylinderGeometry args={[outside, outside, KILN.height, 48, 1, true, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#8f9aa0" roughness={0.4} metalness={0.5} side={2} />
      </mesh>
      <mesh position={[0, KILN.height, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[KILN.radius, outside, 48, 1, 0, Math.PI]} />
        <meshStandardMaterial color="#e6d0b2" roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (KILN.radius + WALL / 2), KILN.height / 2, 0]}>
          <planeGeometry args={[WALL, KILN.height]} />
          <meshStandardMaterial color="#e6d0b2" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, -4.2, 0]} receiveShadow>
        <cylinderGeometry args={[outside, outside, 6, 64]} />
        <meshStandardMaterial color="#cdb18e" roughness={1} />
      </mesh>
      {COILS.map((height) => (
        <mesh key={height} position={[0, height, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[KILN.radius - 0.2, 0.45, 8, 60, Math.PI]} />
          <meshStandardMaterial color="#a8481c" emissive="#e0480c" emissiveIntensity={0.35} roughness={0.6} />
        </mesh>
      ))}
    </>
  );
}

/** Lets a finger slide a piece across its shelf. */
function useSliding() {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);
  const grip = useRef<{ id: number; pointer: number; x: number; z: number; plane: Plane } | null>(null);

  useEffect(() => {
    const raycaster = new Raycaster();
    const point = new Vector3();
    const move = (event: PointerEvent) => {
      const held = grip.current;
      if (!held || event.pointerId !== held.pointer) return;
      const { left, top, width, height } = canvas.getBoundingClientRect();
      const screen = new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2);
      raycaster.setFromCamera(screen, camera);
      if (!raycaster.ray.intersectPlane(held.plane, point)) return;
      useGameStore.getState().movePiece(held.id, point.x + held.x, point.z + held.z);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId === grip.current?.pointer) grip.current = null;
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [camera, canvas]);

  /** The piece keeps its distance to the finger, at the height where it was touched. */
  return (id: number, pointer: number, touched: Vector3, place: { x: number; z: number }) => {
    if (grip.current) return;
    canvas.setPointerCapture(pointer);
    const plane = new Plane(new Vector3(0, 1, 0), -touched.y);
    grip.current = { id, pointer, x: place.x - touched.x, z: place.z - touched.z, plane };
  };
}

function Contents() {
  const shelf = useGameStore((state) => state.shelf);
  const kiln = useGameStore((state) => state.kiln);
  const level = useGameStore((state) => state.level);
  const selected = useGameStore((state) => state.selectedPiece);
  const grab = useSliding();
  const badges = useMemo(paintBadges, []);
  useEffect(() => () => Object.values(badges).forEach((badge) => badge.dispose()), [badges]);
  // Everything above the shelf that is being loaded is lifted out of the way.
  const highest = level ?? kiln.posts.length;

  return (
    <>
      {Array.from({ length: highest + 1 }, (_, i) => (
        <mesh key={i} position={[0, levelBottom(kiln, i) - SHELF_THICKNESS / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[SHELF_RADIUS, SHELF_RADIUS, SHELF_THICKNESS, 64]} />
          <meshStandardMaterial color="#e9e0d0" roughness={0.95} />
        </mesh>
      ))}
      {kiln.posts.slice(0, highest + 1).map((height, i) =>
        POST_ANGLES.map((angle) => (
          <mesh
            key={`${i},${angle}`}
            position={[Math.cos(angle) * POST.distance, levelBottom(kiln, i) + height / 2, Math.sin(angle) * POST.distance]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[POST.radius, POST.radius, height, 20]} />
            <meshStandardMaterial color="#c9b697" roughness={0.95} />
          </mesh>
        )),
      )}
      {level !== null && kiln.program === 'glaze' && (
        // Glaze that stands in this ring gets scorched.
        <mesh position={[0, levelBottom(kiln, level) + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[KILN.radius - SAFE_WALL, SHELF_RADIUS, 64]} />
          <meshBasicMaterial color="#e2571b" transparent opacity={0.32} depthWrite={false} />
        </mesh>
      )}
      {shelf.filter(isLoaded).map((piece) => {
        const { id, place, clay } = piece;
        if (place.level > highest) return null;
        const bottom = levelBottom(kiln, place.level);
        return (
          <group key={id} position={[place.x, bottom, place.z]}>
            <group
              onPointerDown={(event) => {
                event.stopPropagation();
                const { setLevel, selectPiece } = useGameStore.getState();
                const isHere = level === place.level;
                if (!isHere) setLevel(place.level);
                selectPiece(id);
                // From farther away, a tap only goes closer.
                if (isHere) grab(id, event.pointerId, event.point, { x: place.x, z: place.z });
              }}
            >
              <Pot piece={piece} isChosen={selected === id} />
            </group>
            {(level === null || level === place.level) && warningsFor(kiln, shelf, piece).length > 0 && (
              <sprite position={[0, heightOf(clay) + 2, 0]} scale={4.6} renderOrder={2} raycast={() => null}>
                <spriteMaterial map={badges.warning} depthTest={false} toneMapped={false} />
              </sprite>
            )}
          </group>
        );
      })}
    </>
  );
}

/** The kiln, open at the front, where pieces and shelves are placed before a firing. */
export function LoadingKiln() {
  const isShown = useGameStore((state) => state.view === 'kiln');
  if (!isShown) return null;
  return (
    <group position={[LOADING_X, 0, 0]}>
      <Shell />
      <Contents />
      <mesh position={[0, -12, 0]} receiveShadow>
        <boxGeometry args={[220, 12, 92]} />
        <meshStandardMaterial color="#8a6248" roughness={0.95} />
      </mesh>
      <pointLight position={[0, KILN.height + 14, 22]} color="#fff0dc" intensity={1800} distance={150} />
    </group>
  );
}
