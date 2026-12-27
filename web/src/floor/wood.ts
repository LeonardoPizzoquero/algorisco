import { Color, MeshPhysicalMaterial, Vector3 } from 'three';

/** A wood: the colours of its light and dark years, how close the years are, and how wavy. */
export interface Wood<Id extends string = string> {
  id: Id;
  light: string;
  dark: string;
  years: number;
  wave: number;
}

/** Brazilian timbers. */
export const WOODS = {
  ivorywood: { id: 'ivorywood', light: '#ecd9ae', dark: '#d6b67c', years: 9, wave: 0.5 },
  purpleheart: { id: 'purpleheart', light: '#7d3a68', dark: '#4a1d42', years: 13, wave: 0.35 },
  brazilwood: { id: 'brazilwood', light: '#c8481c', dark: '#87240f', years: 11, wave: 0.6 },
  imbuia: { id: 'imbuia', light: '#6b4527', dark: '#33200f', years: 8, wave: 1 },
  satinwood: { id: 'satinwood', light: '#e3a63a', dark: '#b87718', years: 12, wave: 0.7 },
  rosewood: { id: 'rosewood', light: '#4a2618', dark: '#160b08', years: 10, wave: 1.2 },
  jatoba: { id: 'jatoba', light: '#b0603a', dark: '#74321b', years: 9, wave: 0.8 },
  peroba: { id: 'peroba', light: '#dc9a74', dark: '#b4694a', years: 14, wave: 0.6 },
} as const satisfies Record<string, Wood>;

export type WoodId = keyof typeof WOODS;

export const MOST_WOODS = 6;
export const MOST_EYES = 2;

const NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) {
  return noise2(p) * 0.55 + noise2(p * 2.03 + 7.1) * 0.3 + noise2(p * 4.1 + 3.7) * 0.15;
}
`;

/**
 * Wood that is solid all the way through: the years are cylinders around an axis below the piece,
 * so the lines on the top and on the sides belong together.
 */
export class WoodMaterial extends MeshPhysicalMaterial {
  readonly shared = {
    uLight: { value: Array.from({ length: MOST_WOODS }, () => new Color()) },
    uDark: { value: Array.from({ length: MOST_WOODS }, () => new Color()) },
    uYears: { value: new Array<number>(MOST_WOODS).fill(10) },
    uWave: { value: new Array<number>(MOST_WOODS).fill(0.5) },
    /** x and y of each eye on the piece and its size, or a size of zero. */
    uEyes: { value: Array.from({ length: MOST_EYES }, () => new Vector3()) },
  };

  constructor() {
    super({ roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 });
    this.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shared);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 aWood;\nvarying vec4 vWood;\nvarying vec3 vInside;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = aWood;\nvInside = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec4 vWood;
          varying vec3 vInside;
          uniform vec3 uLight[${MOST_WOODS}];
          uniform vec3 uDark[${MOST_WOODS}];
          uniform float uYears[${MOST_WOODS}];
          uniform float uWave[${MOST_WOODS}];
          uniform vec3 uEyes[${MOST_EYES}];
          float woodGloss;
          ${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            // aWood: which wood (8 more for a mirrored copy), a number for this copy, the way the years run, and light from hovering.
            int wood = int(mod(vWood.x + 0.5, 8.0));
            float side = vWood.x > 7.5 ? -1.0 : 1.0;
            float seed = vWood.y * 37.0;
            float c = cos(vWood.z), s = sin(vWood.z);
            vec2 board = vec2(c * vInside.x + s * vInside.y, c * vInside.y - s * vInside.x) + vec2(seed, seed * 0.37);
            vec2 slow = vec2(board.x * 0.55, board.y * 1.7);
            float bend = (cloud(slow) - 0.5) * uWave[wood];
            float across = board.y - seed * 0.37 + bend * 0.55 + (vWood.y - 0.5) * 1.6;
            float deep = 0.75 + vInside.z + (cloud(slow + 19.0) - 0.5) * 0.3;
            float ring = length(vec2(across, deep)) * uYears[wood];
            float year = fract(ring);
            float late = smoothstep(0.15, 0.8, year) * (1.0 - smoothstep(0.88, 1.0, year));
            float fibre = noise2(vec2(board.x * 5.0, board.y * 95.0)) * 0.6 + noise2(vec2(board.x * 11.0, board.y * 240.0)) * 0.4;
            float pore = smoothstep(0.72, 0.9, noise2(vec2(board.x * 9.0, board.y * 150.0 + 5.0))) * (0.35 + 0.65 * (1.0 - late));
            float tone = clamp(late * 0.72 + (fibre - 0.5) * 0.55 + (cloud(slow * 0.6 + 31.0) - 0.5) * 0.7, 0.0, 1.0);
            vec3 body = mix(uLight[wood], uDark[wood], tone);
            body *= 1.0 - 0.32 * pore;
            body *= 0.93 + 0.14 * vWood.y;
            for (int i = 0; i < ${MOST_EYES}; i++) {
              if (uEyes[i].z <= 0.0) continue;
              float away = distance(vInside.xy * vec2(1.0, side), uEyes[i].xy) / uEyes[i].z;
              float dark = dot(uLight[wood], vec3(0.3, 0.6, 0.1));
              vec3 inlay = dark > 0.16 ? vec3(0.018, 0.012, 0.01) : vec3(0.82, 0.7, 0.45);
              float soft = fwidth(away);
              body = mix(inlay, body, smoothstep(1.0 - soft, 1.0 + soft, away));
            }
            body += vWood.w * 0.08;
            diffuseColor.rgb = body;
            woodGloss = tone * 0.16 + pore * 0.2;
          }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + woodGloss - 0.08, 0.2, 1.0);',
        );
    };
  }

  paint(woods: Wood[]) {
    woods.slice(0, MOST_WOODS).forEach((wood, i) => {
      this.shared.uLight.value[i].set(wood.light);
      this.shared.uDark.value[i].set(wood.dark);
      this.shared.uYears.value[i] = wood.years;
      this.shared.uWave.value[i] = wood.wave;
    });
  }
}
