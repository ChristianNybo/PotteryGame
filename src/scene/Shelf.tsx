import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { measure } from '../clay/measure';
import { shelfSpace } from '../economy/shop';
import { useGameStore } from '../state/gameStore';
import { shelfLayout, SHELF_X, SLOT } from './framing';
import { badgeOf, paintBadges } from './badges';
import { Pot } from './Pot';
import { softShade, woodGrain } from './textures';

const DEPTH = 34;

/** The wall shelf with the pots that were kept. */
export function Shelf() {
  const shelf = useGameStore((state) => state.shelf);
  const selected = useGameStore((state) => state.selectedPiece);
  const selectPiece = useGameStore((state) => state.selectPiece);
  const { width, height } = useThree((state) => state.size);
  const space = useGameStore((state) => shelfSpace(state.owned));
  const layout = shelfLayout(width, height, space);
  const grain = useMemo(() => {
    const texture = woodGrain();
    texture.repeat.set(2, 0.4);
    return texture;
  }, []);
  const shade = useMemo(softShade, []);
  const badges = useMemo(paintBadges, []);
  useEffect(
    () => () => {
      grain.dispose();
      shade.dispose();
      for (const badge of Object.values(badges)) badge.dispose();
    },
    [grain, shade, badges],
  );

  const wood = <meshStandardMaterial map={grain} color="#b39a80" roughness={0.75} />;
  return (
    <group position={[0, 0, -26]}>
      {Array.from({ length: layout.rows + 1 }, (_, row) => (
        <mesh key={row} position={[SHELF_X, row * SLOT.height - layout.board / 2, 0]} receiveShadow>
          <boxGeometry args={[layout.width + 4, layout.board, DEPTH]} />
          {wood}
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[SHELF_X + side * (layout.width / 2 + 2), layout.height / 2 - 1, 0]}>
          <boxGeometry args={[layout.board, layout.height + 2, DEPTH]} />
          {wood}
        </mesh>
      ))}
      {shelf.map((piece, index) => {
        const { id, clay } = piece;
        const { x, y } = layout.place(index);
        const size = measure(clay);
        // Only the very largest pots are shown smaller than they are.
        const scale = Math.min(1, (SLOT.width - 3) / size.width, (SLOT.height - 6) / size.height);
        return (
          <group key={id} position={[x, y, 2]}>
            <group scale={scale}>
              {!piece.place && <Pot piece={piece} isChosen={selected === id} />}
            </group>
            {/* A soft shadow, since the sunlight only casts real ones around the wheel. */}
            <mesh visible={!piece.place} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={clay.radius[0]! * scale * 1.5}>
              <circleGeometry args={[1, 40]} />
              <meshBasicMaterial map={shade} transparent depthWrite={false} />
            </mesh>
            {piece.stage === 'raw' && piece.moisture > 0 && piece.drying === 'covered' && !piece.damage && !piece.place && (
              // A loose plastic bag.
              <mesh position={[0, (size.height * scale + 1.5) / 2, 0]}>
                <cylinderGeometry args={[(size.width / 2) * scale * 0.85 + 0.6, (size.width / 2) * scale + 1.2, size.height * scale + 1.5, 20]} />
                <meshStandardMaterial color="#eaf3f7" transparent opacity={0.34} roughness={0.15} depthWrite={false} />
              </mesh>
            )}
            <sprite position={[-SLOT.width / 2 + 3.2, SLOT.height - 5.4, 9]} scale={4.4}>
              <spriteMaterial map={badges[badgeOf(piece)]} depthWrite={false} toneMapped={false} />
            </sprite>
            {/* The whole place can be tapped, because small pots are hard to hit. */}
            <mesh
              position={[0, SLOT.height / 2 - 1, 0]}
              onClick={(event) => {
                event.stopPropagation();
                selectPiece(id);
              }}
            >
              <boxGeometry args={[SLOT.width, SLOT.height - 2, SLOT.width]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
