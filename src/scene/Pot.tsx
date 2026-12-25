import { useEffect, useMemo } from 'react';
import type { Clay, Piece } from '../types';
import { createPotGeometry, updatePotGeometry } from './potGeometry';
import { bodyColor, createPotMaterial } from './potMaterial';

export function usePotGeometry(clay: Clay) {
  const geometry = useMemo(() => {
    const created = createPotGeometry();
    updatePotGeometry(created, clay);
    return created;
  }, [clay]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

export function usePotMaterial() {
  const look = useMemo(createPotMaterial, []);
  useEffect(() => () => look.material.dispose(), [look]);
  return look;
}

/** A pot that stands still, such as on the shelf. */
export function Pot({ piece, isChosen }: { piece: Piece; isChosen: boolean }) {
  const geometry = usePotGeometry(piece.clay);
  const { material, dress } = usePotMaterial();
  useEffect(() => {
    dress(piece);
    material.color.set(bodyColor(piece));
  }, [dress, material, piece]);
  useEffect(() => {
    material.emissiveIntensity = isChosen ? 0.3 : 0;
  }, [isChosen, material]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}
