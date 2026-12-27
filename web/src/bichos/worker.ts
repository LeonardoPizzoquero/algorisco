import init, { kindCount, Shape, traceOutline, type Floor } from '../wasm/algorisco_web.js';
import { readCopies, type Layout } from './floor/layout.ts';

/** A silhouette: x and y of each point, and x, y and size of each eye. */
export interface Drawing {
  points: Float32Array;
  eyes: Float32Array;
  /** A picture to find the outline in, instead of points: the cells of the subject are not zero. */
  picture?: { cells: Uint8Array; wide: number };
}

export interface Job {
  id: number;
  /** One or two silhouettes, to cover the floor with. */
  shapes: Drawing[];
  reach: number;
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

const worst = (layout: Layout) => Math.min(...layout.pieces.map((piece) => piece.likeness));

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
function* tries({ shapes: drawings, reach }: Job): Generator<Floor | undefined> {
  const shapes = drawings.map(traced);
  const first = Shape.from(shapes[0].points, shapes[0].eyes, reach);
  if (!first) return;
  if (shapes.length === 1) {
    // The kinds that win most often come first.
    for (const kind of [3, 4, 5, 0, 1, 2, 7, 6, 8]) if (kind < kindCount()) yield first.tile(kind);
  } else {
    for (const { points, eyes } of [shapes[1], mirror(shapes[1])]) {
      const second = Shape.from(points, eyes, reach);
      if (second) yield first.pair(second);
      second?.free();
    }
  }
  first.free();
}

let latest = 0;

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  latest = data.id;
  await ready;
  let best = 0;
  for (const floor of tries(data)) {
    const layout = floor && read(floor);
    if (layout && worst(layout) > best) {
      best = worst(layout);
      self.postMessage({ id: data.id, layout, done: false } satisfies Answer);
    }
    // Lets a newer job in.
    await new Promise((next) => setTimeout(next));
    if (latest !== data.id) return;
  }
  self.postMessage({ id: data.id, done: true } satisfies Answer);
};
