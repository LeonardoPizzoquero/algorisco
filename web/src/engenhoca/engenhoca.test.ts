import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DROP, HIGH, LOOKS, readParts, readSounds } from './film.ts';
import { WORDS } from './i18n.ts';
import { LONGEST, pack, unpack } from './link.ts';
import { linesOf } from './picture.ts';

const rust = (file: string) => readFileSync(`../crates/contraption/src/${file}`, 'utf8');

describe('the link', () => {
  it('brings back what was packed', () => {
    const photo = Uint8Array.from({ length: 1700 }, (_, i) => (i * 37) % 256);
    const gift = { seed: 4_294_967_295, message: 'Feliz aniversário, vó! 🎈', photo };
    expect(unpack(pack(gift))).toEqual(gift);
    expect(unpack(pack({ seed: 7, message: '' }))).toEqual({ seed: 7, message: '', photo: undefined });
  });

  it('can be put in an address as it is', () => {
    const photo = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(pack({ seed: 1, message: '???>>>', photo })).toMatch(/^[\w-]+$/);
  });

  it('keeps long messages short without breaking a letter', () => {
    const message = unpack(pack({ seed: 1, message: '🎈'.repeat(90) }))?.message;
    expect(message).toBe('🎈'.repeat(LONGEST));
  });

  it('does not open a broken one', () => {
    const whole = pack({ seed: 9, message: 'Um recado que foi cortado' });
    for (const text of ['', 'x', '%%%', whole.slice(0, 14), `Z${whole.slice(1)}`]) expect(unpack(text)).toBeUndefined();
  });
});

describe('the film', () => {
  it('names the parts in the same order as the engine', () => {
    const list = /pub enum Look \{([\s\S]*?)\n\}/.exec(rust('bench.rs'))![1];
    const names = [...list.matchAll(/^ {4}(\w+),$/gm)].map(([, name]) => name.toLowerCase());
    expect(names).toEqual([...LOOKS]);
  });

  it('has the measures of the engine', () => {
    const value = (name: string) => Number(new RegExp(`const ${name}: f32 = ([\\d.]+);`).exec(rust('rain.rs'))?.[1]);
    expect(value('HIGH')).toBe(HIGH);
    expect(rust('rain.rs')).toContain(`DROP: f32 = HIGH + ${(DROP - HIGH).toFixed(1)}`);
  });

  it('reads parts and sounds', () => {
    const [part] = readParts(Float32Array.of(3, 4, 1, 0.5, 0.25, 1, 2, 0, 6));
    expect(part).toEqual({ body: 3, look: 'domino', block: true, wide: 0.5, high: 0.25, x: 1, y: 2, turn: 0, tint: 6 });
    expect(readSounds(Float32Array.of(60, 10, 0.5, 2))).toEqual([{ frame: 60, look: 'bar', force: 0.5, tint: 2 }]);
  });
});

describe('the words made of marbles', () => {
  const measure = (line: string) => line.length;

  it('breaks a message where the letters can be largest', () => {
    expect(linesOf('FELIZ ANIVERSÁRIO, ANA!', measure, 1)).toEqual(['FELIZ', 'ANIVERSÁRIO,', 'ANA!']);
    expect(linesOf('OI', measure, 1)).toEqual(['OI']);
  });

  it('keeps every word of a long one', () => {
    const message = 'A B C D E F G H I J K L M N O P';
    expect(linesOf(message, measure, 1).join(' ')).toBe(message);
  });
});

it('says everything in both languages', () => {
  expect(Object.keys(WORDS.en)).toEqual(Object.keys(WORDS.pt));
});
