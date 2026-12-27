import init, { kindCount, Shape, type Floor } from './wasm/atelier_web.js';
import { readCopies, type Layout } from './floor/layout.ts';

export interface Job {
  id: number;
  /** One or two silhouettes, as x and y of each point. */
  shapes: Float32Array[];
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
  }));
  const layout = { pieces, copies: readCopies(floor.moves(), floor.colours()) };
  floor.free();
  return layout;
}

const worst = (layout: Layout) => Math.min(...layout.pieces.map((piece) => piece.likeness));

function mirror(points: Float32Array): Float32Array {
  return points.map((value, i) => (i % 2 === 0 ? -value : value));
}

/** The floors to try, one after the other. */
function* tries({ shapes, reach }: Job): Generator<Floor | undefined> {
  const first = Shape.from(shapes[0], reach);
  if (!first) return;
  if (shapes.length === 1) {
    // The kinds that win most often come first.
    for (const kind of [3, 4, 5, 0, 1, 2, 7, 6, 8]) if (kind < kindCount()) yield first.tile(kind);
  } else {
    for (const points of [shapes[1], mirror(shapes[1])]) {
      const second = Shape.from(points, reach);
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
