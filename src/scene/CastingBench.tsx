import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group, Mesh } from 'three';
import { castOf, FILL_SECONDS, wallAfter } from '../clay/casting';
import { heightOf } from '../clay/clay';
import { sfx } from '../services/sfx';
import { castRefusal, useGameStore } from '../state/gameStore';
import { useViewStore } from '../state/viewStore';
import type { Mould } from '../types';
import { GLAZE_X } from './framing';
import { blockRadius, createMouldGeometry, createSlipGeometry, PLASTER_BASE, updateSlipGeometry } from './mouldGeometry';
import { createPotGeometry, updatePotGeometry } from './potGeometry';
import { clayColor } from './textures';

const DRAIN_SECONDS = 1.3;
const OPEN_SECONDS = 1.5;
/** The slip stays a little below the rim. */
const FULL = 0.96;
/** The wall is only drawn again after it has grown this much, in centimetres. */
const STEP = 0.02;
const CLAY = '#a87a60';

const between = (value: number, from: number, to: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

/** One mould, from the first drop of slip until it is opened. Holding anywhere pours. */
function CastingMould({ mould }: { mould: Mould }) {
  const canvas = useThree((state) => state.gl.domElement);
  const { clay, parts } = mould;
  const top = heightOf(clay);
  const block = blockRadius(clay);
  const geometries = useMemo(() => {
    const halves = parts === 1 ? [createMouldGeometry(clay, 0)] : [createMouldGeometry(clay, -1), createMouldGeometry(clay, 1)];
    return { halves, slip: createSlipGeometry(), pot: createPotGeometry() };
  }, [clay, parts]);
  const color = useMemo(clayColor, []);
  useEffect(() => () => [...geometries.halves, geometries.slip, geometries.pot].forEach((geometry) => geometry.dispose()), [geometries]);
  useEffect(() => () => color.dispose(), [color]);

  const whole = useRef<Group>(null);
  const plaster = useRef<(Mesh | null)[]>([]);
  const pot = useRef<Mesh>(null);
  const slip = useRef<Mesh>(null);
  const stream = useRef<Mesh>(null);
  const isPouring = useRef(false);
  const now = useRef({ fill: 0, seconds: 0, progress: 0, drawn: -1 });

  useEffect(() => {
    const { setCasting } = useViewStore.getState();
    setCasting({ phase: 'empty', thickness: 0 });
    let active: number | null = null;
    const down = (event: PointerEvent) => {
      if (active !== null || event.button !== 0) return;
      active = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      const { phase } = useViewStore.getState().casting;
      isPouring.current = phase === 'empty' && castRefusal(useGameStore.getState()) === null;
      if (isPouring.current) sfx.dip();
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = null;
      isPouring.current = false;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      setCasting({ phase: 'empty', thickness: 0 });
    };
  }, [canvas]);

  useFrame((_, elapsed) => {
    const state = now.current;
    const seconds = Math.min(elapsed, 0.1);
    const { casting, setCasting } = useViewStore.getState();
    let { phase } = casting;

    if (phase === 'empty') {
      // Starts over after the last casting was taken away.
      if (state.progress > 0) Object.assign(state, { fill: 0, seconds: 0, progress: 0, drawn: -1 });
      if (isPouring.current) state.fill = Math.min(state.fill + seconds / FILL_SECONDS, 1);
      if (state.fill === 1) phase = 'setting';
    } else if (phase === 'setting') {
      state.seconds += seconds;
    } else {
      state.progress += seconds / (phase === 'draining' ? DRAIN_SECONDS : OPEN_SECONDS);
      if (phase === 'draining' && state.progress >= 1) {
        phase = 'drained';
        state.progress = 0.001;
      } else if (phase === 'drained') state.progress = 0.001;
    }
    const thickness = wallAfter(state.seconds);
    setCasting({ phase, thickness: Math.round(thickness * 20) / 20 });

    const isOpen = phase === 'opened' || phase === 'torn';
    const opening = isOpen ? Math.min(state.progress, 1) : 0;
    const drain = phase === 'draining' ? state.progress : phase === 'empty' || phase === 'setting' ? 0 : 1;
    const torn = phase === 'torn' ? between(opening, 0.3, 1) * 0.8 : 0;
    if (pot.current) {
      pot.current.visible = state.seconds > 0;
      if (state.seconds > 0 && (thickness - state.drawn > STEP || state.drawn < 0 || torn > 0)) {
        state.drawn = thickness;
        updatePotGeometry(geometries.pot, castOf(mould, thickness), false, { contact: null, weak: null, fold: torn });
      }
      // Without halves the pot is lifted out, and put down where the mould was.
      const lift = parts === 1 ? between(opening, 0, 0.4) - between(opening, 0.7, 1) : 0;
      pot.current.position.y = lift * (top + 1) - between(opening, 0.7, 1) * PLASTER_BASE;
    }
    plaster.current.forEach((mesh, i) => {
      const away = parts === 1 ? -between(opening, 0.35, 0.75) * 2 : (i === 0 ? -1 : 1) * between(opening, 0, 0.7);
      mesh?.position.set(away * (block + 1), 0, parts === 1 ? -between(opening, 0.35, 0.75) * block : 0);
    });
    // Tips over to pour out the rest, and comes back empty.
    if (whole.current) whole.current.rotation.z = phase === 'draining' ? -Math.sin(between(drain, 0, 1) * Math.PI) * 1.9 : 0;
    if (slip.current) {
      slip.current.visible = state.fill > 0 && drain < 0.35;
      if (slip.current.visible) updateSlipGeometry(geometries.slip, clay, Math.max(state.fill * FULL, 0.02));
    }
    if (stream.current) stream.current.visible = phase === 'empty' && isPouring.current;
  });

  return (
    <group position={[0, PLASTER_BASE, 0]}>
      <group ref={whole}>
        {geometries.halves.map((geometry, i) => (
          <mesh
            key={i}
            ref={(mesh) => {
              plaster.current[i] = mesh;
            }}
            geometry={geometry}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#efeae0" roughness={0.95} />
          </mesh>
        ))}
        <mesh ref={slip} geometry={geometries.slip} visible={false} frustumCulled={false} receiveShadow>
          <meshStandardMaterial color="#94654c" roughness={0.12} />
        </mesh>
        <mesh ref={pot} geometry={geometries.pot} visible={false} frustumCulled={false} castShadow receiveShadow>
          <meshPhysicalMaterial vertexColors map={color} color={CLAY} roughness={0.6} />
        </mesh>
      </group>
      <mesh ref={stream} visible={false} position={[0, top / 2 + 20, 0]}>
        <cylinderGeometry args={[0.35, 0.5, top + 40, 12]} />
        <meshStandardMaterial color="#94654c" roughness={0.15} />
      </mesh>
    </group>
  );
}

/** The table where moulds are filled with slip. */
export function CastingBench() {
  const isShown = useGameStore((state) => state.view === 'casting');
  const mould = useGameStore((state) => state.moulds.find(({ id }) => id === state.mouldId));
  if (!isShown) return null;
  return (
    <group position={[GLAZE_X, 0, 0]}>
      {mould && <CastingMould key={mould.id} mould={mould} />}
      <mesh position={[0, -0.8, 0]} receiveShadow>
        <boxGeometry args={[110, 1.6, 92]} />
        <meshStandardMaterial color="#8b6a4e" roughness={0.75} />
      </mesh>
    </group>
  );
}
