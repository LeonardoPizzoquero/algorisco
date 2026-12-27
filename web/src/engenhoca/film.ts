/** What a part is. The order is the one of `Look` in crates/contraption/src/bench.rs. */
export const LOOKS = [
  'ball',
  'ruler',
  'shelf',
  'stop',
  'domino',
  'plank',
  'rim',
  'stand',
  'nail',
  'tray',
  'bar',
  'blade',
  'hub',
  'car',
  'cabin',
  'tyre',
  'cord',
  'weight',
  'shaft',
  'lever',
] as const;
export type Look = (typeof LOOKS)[number];

export interface Part {
  body: number;
  look: Look;
  /** A disc has a radius in both `wide` and `high`; a block has half of each side. */
  block: boolean;
  wide: number;
  high: number;
  x: number;
  y: number;
  turn: number;
  tint: number;
}

export interface Sound {
  frame: number;
  look: Look;
  force: number;
  tint: number;
}

/** A machine and where everything is in each frame, at 60 frames in a second. */
export interface Film {
  seed: number;
  parts: Part[];
  moving: Uint32Array;
  start: Float32Array;
  film: Float32Array;
  leader: Uint32Array;
  sounds: Sound[];
  floor: number;
  side: number;
  lever: number;
}

/** The marbles, at 30 frames in a second. They are measured from the lower left corner of the picture. */
export interface Rain {
  seed: number;
  radii: Float32Array;
  film: Float32Array;
}

/** The measures of the end of the machine, as in crates/contraption/src/rain.rs. */
export const WIDE = 13;
export const HIGH = 16.25;
export const TANK = 18;
export const DROP = HIGH + 3.4;
export const HOLES = 6;
export const HOLE = 0.52;
export const ROOF = 0.5;

export function readParts(numbers: Float32Array): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < numbers.length; i += 9) {
    const [body, look, block, wide, high, x, y, turn, tint] = numbers.subarray(i, i + 9);
    parts.push({ body, look: LOOKS[look], block: block > 0, wide, high, x, y, turn, tint });
  }
  return parts;
}

export function readSounds(numbers: Float32Array): Sound[] {
  const sounds: Sound[] = [];
  for (let i = 0; i < numbers.length; i += 4) {
    sounds.push({ frame: numbers[i], look: LOOKS[numbers[i + 1]], force: numbers[i + 2], tint: numbers[i + 3] });
  }
  return sounds;
}
