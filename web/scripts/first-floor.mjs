// Works out the floor that the page opens with, so that nobody waits for it: src/bichos/first.json.
// Run after `npm run wasm`: npm run first
import { readFile, writeFile } from 'node:fs/promises';
import { initSync, Shape } from '../src/wasm/algorisco_web.js';

const [FIRST, SECOND, REACH] = ['hen', 'puppy', 7.5];

initSync({ module: await readFile(new URL('../src/wasm/algorisco_web_bg.wasm', import.meta.url)) });
const animals = JSON.parse(await readFile(new URL('../src/bichos/animals.json', import.meta.url), 'utf8'));
const shape = (id, side) => {
  const { points, eyes } = animals.find((animal) => animal.id === id);
  const flip = (step) => (n, i) => ((i % step === 0 ? side : 1) * n) / 1000;
  return Shape.from(Float32Array.from(points, flip(2)), Float32Array.from(eyes, flip(3)), REACH);
};
const worst = (floor) => Math.min(floor.likeness(0), floor.likeness(1));
const [best] = [1, -1]
  .flatMap((side) => shape(FIRST, 1).pair(shape(SECOND, side)) ?? [])
  .sort((a, b) => worst(b) - worst(a));
const short = (numbers) => Array.from(numbers, (n) => Math.round(n * 1e4) / 1e4);
const pieces = [0, 1].map((i) => ({
  outline: short(best.outline(i)),
  origin: short(best.origin(i)),
  likeness: best.likeness(i),
  eyes: short(best.eyes(i)),
}));
const floor = { ids: [FIRST, SECOND], pieces, moves: short(best.moves()), colours: [...best.colours()] };
await writeFile(new URL('../src/bichos/first.json', import.meta.url), JSON.stringify(floor));
