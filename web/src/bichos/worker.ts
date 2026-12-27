import init, { Shape, traceOutline, type Floor } from '../wasm/algorisco_web.js';
import { likeness, readCopies, type Layout } from './floor/layout.ts';

/** A silhouette: x and y of each point, and x, y and size of each eye. */
export interface Drawing {
  points: Float32Array;
  eyes: Float32Array;
  /** A picture to find the outline in, instead of points: the cells of the subject are not zero. */
  picture?: { cells: Uint8Array; wide: number };
}

export interface Job {
  id: number;
  /** One or two silhouettes to cover the floor with. */
  shapes: Drawing[];
  reach: number;
  /** What to try: kinds of tiling for one shape, or 0 and 1 (mirrored) for two. */
  tries: number[];
}

/** Every floor better than the ones before, and `done` with the last message of a job. */
export interface Answer {
  id: number;
  layout?: Layout;
  done: boolean;
}

const ready = init();

function read(floor: Floor): Layout {
  const pieces = Array.from({ length: floor.count }, (_, i) => ({
    outline: floor.outline(i),
    origin: floor.origin(i),
    likeness: floor.likeness(i),
    eyes: floor.eyes(i),
  }));
  const layout = { pieces, copies: readCopies(floor.moves(), floor.colours()) };
  floor.free();
  return layout;
}

function traced(drawing: Drawing): Drawing {
  const { picture } = drawing;
  return picture ? { ...drawing, points: traceOutline(picture.cells, picture.wide) ?? new Float32Array() } : drawing;
}

function mirror({ points, eyes }: Drawing): Drawing {
  return {
    points: points.map((value, i) => (i % 2 === 0 ? -value : value)),
    eyes: eyes.map((value, i) => (i % 3 === 0 ? -value : value)),
  };
}

/** The floors to try, one after the other. */
function* floors({ shapes, reach, tries }: Job): Generator<Floor | undefined> {
  const [first, second] = shapes.map(traced);
  const shape = Shape.from(first.points, first.eyes, reach);
  if (!shape) return;
  for (const one of tries) {
    if (!second) yield shape.tile(one);
    else {
      const { points, eyes } = one === 1 ? mirror(second) : second;
      const other = Shape.from(points, eyes, reach);
      if (other) yield shape.pair(other);
      other?.free();
    }
  }
  shape.free();
}

let latest = 0;

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  latest = data.id;
  await ready;
  let best = 0;
  for (const floor of floors(data)) {
    const layout = floor && read(floor);
    if (layout && likeness(layout) > best) {
      best = likeness(layout);
      self.postMessage({ id: data.id, layout, done: false } satisfies Answer);
    }
    // Lets a newer job in.
    await new Promise((next) => setTimeout(next));
    if (latest !== data.id) return;
  }
  self.postMessage({ id: data.id, done: true } satisfies Answer);
};
