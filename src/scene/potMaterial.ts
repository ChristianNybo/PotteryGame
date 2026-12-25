import { Color, MeshPhysicalMaterial, Vector2, Vector4 } from 'three';
import { heightOf, ringMiddles } from '../clay/clay';
import { SOFT_ABOVE } from '../clay/drying';
import { CATALOG, meltedColor } from '../glaze/catalog';
import { coatOf, DULL_BELOW, layersOf, MAX_DIPS, SCORCH_RUN, WIPED } from '../glaze/layers';
import type { Dip, Piece } from '../types';
import { clayColor, clayRidges } from './textures';

const CLAY = { wet: '#a87a60', leather: '#b98d72', dry: '#d3bba5', bisque: '#dc9168', finished: '#b5805c' };

/** The colour of the clay itself, which shows how dry it is and how often it was fired. */
export function bodyColor({ stage, moisture }: Pick<Piece, 'stage' | 'moisture'>): string {
  if (stage !== 'raw') return CLAY[stage];
  return moisture > SOFT_ABOVE ? CLAY.wet : moisture > 0 ? CLAY.leather : CLAY.dry;
}

const DECLARATIONS = /* glsl */ `
varying vec3 vPlace;
uniform vec4 uDips[${MAX_DIPS}]; // depth, slope, coat, run
uniform vec3 uRaw[${MAX_DIPS}];
uniform vec3 uFired[${MAX_DIPS}];
uniform vec3 uMelted[${MAX_DIPS}]; // first with second, second with third, first with third
uniform int uCount;
uniform float uTop;
uniform float uFoot;
uniform float uFire;
uniform float uSeed;
uniform vec2 uScorch; // direction and strength
uniform float uDull;
uniform vec4 uScar; // where a neighbour melted on, and its size
uniform vec2 uCrack; // height where it ends, and whether there is one

float gGlaze = 0.0;
float gBlister = 0.0;

/** How strongly the elements hit this side, from 0 to 1. */
float scorchedAt(float angle) {
  return uScorch.y * smoothstep(0.1, 0.95, cos(angle - uScorch.x));
}

/** How much of dip i covers this place, and the distance to its lower edge. */
vec2 reachOf(int i) {
  vec4 dip = uDips[i];
  float angle = atan(vPlace.z, vPlace.x);
  bool isInside = vMapUv.y > 1.0;
  float edge = uTop - dip.x - dip.y * vPlace.x;
  edge += 0.06 * sin(angle * 11.0 + uSeed) + 0.04 * sin(angle * 23.0 + uSeed * 2.0);
  if (!isInside) edge = max(edge, uFoot);
  float drip = pow(0.5 + 0.5 * sin(angle * 7.0 + 2.0 * sin(angle * 2.0 + uSeed) + uSeed), 1.6);
  edge -= dip.w * uFire * (0.25 + 0.75 * drip) * (1.0 + ${SCORCH_RUN.toFixed(2)} * scorchedAt(angle));
  float above = vPlace.y - edge;
  return vec2(smoothstep(-0.04, 0.04, above), above);
}
`;

const GLAZING = /* glsl */ `
{
  vec3 surface = diffuseColor.rgb;
  vec3 grain = diffuseColor.rgb / max(diffuse, vec3(0.01));
  float covers[${MAX_DIPS}];
  float coat = 0.0;
  float pool = 0.0;
  for (int i = 0; i < ${MAX_DIPS}; i++) {
    covers[i] = 0.0;
    if (i >= uCount) continue;
    vec2 reach = reachOf(i);
    covers[i] = reach.x;
    coat += reach.x * uDips[i].z;
    pool = max(pool, reach.x * exp(-max(reach.y, 0.0) / 0.35));
  }
  if (coat > 0.0) {
    vec3 raw = surface;
    vec3 fired = surface;
    for (int i = 0; i < ${MAX_DIPS}; i++) {
      if (i >= uCount) continue;
      vec3 own = uFired[i];
      if (i == 1) own = mix(own, uMelted[0], covers[0]);
      if (i == 2) own = mix(mix(own, uMelted[2], covers[0]), uMelted[1], covers[1]);
      raw = mix(raw, uRaw[i], covers[i]);
      fired = mix(fired, own, covers[i]);
    }
    // Thin glaze lets the clay through, most of all on the rim. Thick glaze gathers at its edge.
    float mottle = 0.5 + 0.5 * sin(vPlace.y * 5.0 + 3.0 * sin(vPlace.x * 1.7 + uSeed) + 2.0 * sin(vPlace.z * 2.3));
    float rim = smoothstep(uTop - 0.35, uTop + 0.1, vPlace.y);
    float body = smoothstep(0.1, 0.75, coat + (mottle - 0.5) * 0.5) * (1.0 - 0.45 * rim);
    fired = mix(surface * 0.8, fired * mix(vec3(1.0), grain, 0.5), body);
    fired *= (1.0 - 0.3 * pool) * (0.97 + 0.06 * mottle);
    // Too little heat leaves it chalky. Too much burns the colour brown and raises blisters.
    fired = mix(fired, vec3(dot(fired, vec3(0.33))) * 0.75 + 0.16, 0.55 * uDull);
    float scorched = scorchedAt(atan(vPlace.z, vPlace.x));
    if (scorched > 0.0) {
      float patches = 0.75 + 0.25 * sin(vPlace.y * 1.9 + 2.0 * sin(vPlace.x * 0.9 + vPlace.z * 1.3 + uSeed));
      fired = mix(fired, fired * vec3(0.42, 0.3, 0.2) + vec3(0.05, 0.02, 0.0), clamp(scorched * patches, 0.0, 0.92));
      vec3 cell = vPlace * 1.7 + uSeed;
      vec3 corner = floor(cell);
      float dice = fract(sin(dot(corner, vec3(12.99, 78.23, 37.72))) * 43758.55);
      float bubble = 1.0 - smoothstep(0.12, 0.3, length(fract(cell) - 0.5) / (0.6 + dice));
      gBlister = bubble * step(1.0 - 0.45 * scorched, dice);
      fired = mix(fired, fired * 0.35, gBlister);
    }
    float cover = min(max(max(covers[0], covers[1]), covers[2]), 1.0);
    raw = mix(surface, raw * mix(vec3(1.0), grain, 0.35), smoothstep(0.0, 0.35, coat));
    diffuseColor.rgb = mix(surface, mix(raw, fired, uFire), cover);
    gGlaze = cover * (1.0 - 0.8 * gBlister) * smoothstep(0.1, 0.6, coat);
  }
  if (uScar.w > 0.0) {
    float from = length(vPlace - uScar.xyz) + 0.25 * sin(vPlace.y * 5.0 + vPlace.x * 4.0);
    float bare = (1.0 - smoothstep(uScar.w, uScar.w + 0.15, from)) * uFire;
    diffuseColor.rgb = mix(diffuseColor.rgb, surface * 1.25, bare);
    gGlaze *= 1.0 - bare;
  }
  if (uCrack.y > 0.5) {
    float angle = atan(vPlace.z, vPlace.x) - 1.75;
    float bend = 0.35 * sin(vPlace.y * 1.1) + 0.15 * sin(vPlace.y * 3.1 + 1.0);
    float from = abs(angle * length(vPlace.xz) - bend);
    float width = 0.12 + 0.28 * clamp((vPlace.y - uCrack.x) / max(uTop - uCrack.x, 0.1), 0.0, 1.0);
    float line = (1.0 - smoothstep(width, width + 0.06, from)) * step(uCrack.x, vPlace.y);
    diffuseColor.rgb *= 1.0 - 0.88 * line;
  }
}
`;

let textures: { color: ReturnType<typeof clayColor>; ridges: ReturnType<typeof clayRidges> } | undefined;
const shared = () => (textures ??= { color: clayColor(), ridges: clayRidges() });

/** Clay with glaze on it. Glaze is drawn from the dips, so the edge is sharp and nothing has to be stored as a picture. */
export function createPotMaterial() {
  const { color, ridges } = shared();
  const colors = () => Array.from({ length: MAX_DIPS }, () => new Color());
  const uniforms = {
    uDips: { value: Array.from({ length: MAX_DIPS }, () => new Vector4()) },
    uRaw: { value: colors() },
    uFired: { value: colors() },
    uMelted: { value: colors() },
    uCount: { value: 0 },
    uTop: { value: 1 },
    uFoot: { value: 0 },
    uFire: { value: 0 },
    uSeed: { value: 0 },
    uScorch: { value: new Vector2() },
    uDull: { value: 0 },
    uScar: { value: new Vector4() },
    uCrack: { value: new Vector2() },
  };
  const material = new MeshPhysicalMaterial({ map: color, bumpMap: ridges, bumpScale: 0.5, roughness: 0.85, emissive: '#ffb35c', emissiveIntensity: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${DECLARATIONS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${GLAZING}`)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.95, mix(0.13, 0.7, uDull), uFire), gGlaze);',
      );
  };

  return {
    material,
    /** `fire` goes from 0 before the kiln to 1 after it. `extra` is a dip that is still going on. */
    dress(piece: Piece, fire = piece.stage === 'finished' ? 1 : 0, extra?: Dip) {
      const { clay, dips, isFootWiped, heat, scorch, damage, id } = piece;
      const all = extra ? [...dips, extra].slice(0, MAX_DIPS) : dips;
      const layers = layersOf({ clay, dips: all, isFootWiped: extra ? false : isFootWiped });
      layers.forEach(({ glaze, depth, angle, seconds, run }, i) => {
        uniforms.uDips.value[i]!.set(depth, Math.tan(angle), coatOf(seconds), run * heat);
        uniforms.uRaw.value[i]!.set(CATALOG[glaze].raw);
        uniforms.uFired.value[i]!.set(CATALOG[glaze].fired);
      });
      const [first, second, third] = layers;
      if (first && second) uniforms.uMelted.value[0]!.set(meltedColor(first.glaze, second.glaze));
      if (second && third) uniforms.uMelted.value[1]!.set(meltedColor(second.glaze, third.glaze));
      if (first && third) uniforms.uMelted.value[2]!.set(meltedColor(first.glaze, third.glaze));
      uniforms.uCount.value = layers.length;
      uniforms.uTop.value = heightOf(clay);
      uniforms.uFoot.value = isFootWiped && !extra ? WIPED : -99;
      uniforms.uFire.value = fire;
      uniforms.uSeed.value = id * 1.7;
      uniforms.uScorch.value.set(scorch?.angle ?? 0, scorch?.amount ?? 0);
      uniforms.uDull.value = heat < DULL_BELOW ? 1 : 0;
      if (damage?.kind === 'kissed') {
        const { angle, height } = damage;
        const ring = ringMiddles(clay).findIndex((middle) => middle >= height);
        const radius = clay.radius[Math.max(ring, 0)]!;
        uniforms.uScar.value.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius, 1.5);
      } else uniforms.uScar.value.set(0, 0, 0, 0);
      if (damage?.kind === 'crack') uniforms.uCrack.value.set(ringMiddles(clay)[damage.ring]!, 1);
      else uniforms.uCrack.value.set(0, 0);
    },
  };
}
