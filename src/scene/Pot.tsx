import { useEffect, useMemo } from 'react';
import type { Clay } from '../types';
import { createPotGeometry, updatePotGeometry } from './potGeometry';
import { clayColor, clayRidges } from './textures';

let textures: { color: ReturnType<typeof clayColor>; ridges: ReturnType<typeof clayRidges> } | undefined;
const shared = () => (textures ??= { color: clayColor(), ridges: clayRidges() });

/** A pot that stands still, such as on the shelf. */
export function Pot({ clay, isChosen }: { clay: Clay; isChosen: boolean }) {
  const geometry = useMemo(() => {
    const created = createPotGeometry();
    updatePotGeometry(created, clay);
    return created;
  }, [clay]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { color, ridges } = shared();
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color="#bf9478" map={color} bumpMap={ridges} bumpScale={0.5} roughness={0.82} emissive="#ffb35c" emissiveIntensity={isChosen ? 0.35 : 0} />
    </mesh>
  );
}
