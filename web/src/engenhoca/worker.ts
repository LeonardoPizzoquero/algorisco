import init, { design, rain } from '../wasm/algorisco_chain.js';
import { readParts, readSounds, type Film, type Rain } from './film.ts';

export type Report = { kind: 'film'; film: Film } | { kind: 'rain'; rain: Rain };

const ready = init();
let latest = 0;

self.onmessage = async ({ data: seed }: MessageEvent<number>) => {
  latest = seed;
  await ready;
  if (seed !== latest) return;
  const machine = design(seed);
  const film: Film = {
    seed,
    parts: readParts(machine.parts()),
    moving: machine.moving(),
    start: machine.start(),
    film: machine.film(),
    leader: machine.leader(),
    sounds: readSounds(machine.sounds()),
    floor: machine.floor(),
    side: machine.side(),
    lever: machine.lever(),
  };
  machine.free();
  self.postMessage({ kind: 'film', film } satisfies Report, { transfer: [film.film.buffer] });
  // The marbles take longer: a newer machine may have been asked for in the meantime.
  await new Promise((go) => setTimeout(go));
  if (seed !== latest) return;
  const marbles = rain(seed);
  const report: Rain = { seed, radii: marbles.radii(), film: marbles.film() };
  marbles.free();
  self.postMessage({ kind: 'rain', rain: report } satisfies Report, { transfer: [report.film.buffer] });
};
