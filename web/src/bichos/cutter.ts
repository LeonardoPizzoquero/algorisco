import { likeness, type Layout } from './floor/layout.ts';
import type { Answer, Drawing, Job } from './worker.ts';

/** Kinds of tiling, spread so that each worker gets about the same work. */
const KINDS = [
  [3, 0, 1],
  [4, 2, 8],
  [5, 6, 7],
];

/** Finds the best floor for one or two shapes. A new question replaces the one before. */
export class Cutter {
  private readonly workers = KINDS.map(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
  private job = 0;

  /** The best floor, nothing when no floor fits, and never an answer when another question came. */
  cut(shapes: Drawing[], reach: number): Promise<Layout | undefined> {
    const id = ++this.job;
    const shares = shapes.length === 1 ? KINDS : [[0], [1]];
    let best: Layout | undefined;
    let open = shares.length;
    return new Promise((found) => {
      shares.forEach((tries, i) => {
        this.workers[i].onmessage = ({ data }: MessageEvent<Answer>) => {
          if (data.id !== id || id !== this.job) return;
          if (data.layout && (!best || likeness(data.layout) > likeness(best))) best = data.layout;
          if (data.done && --open === 0) found(best);
        };
        this.workers[i].postMessage({ id, shapes, reach, tries } satisfies Job);
      });
    });
  }
}
