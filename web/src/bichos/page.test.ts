import { describe, expect, it } from 'vitest';
import { ANIMALS, boundsOf } from './animals.ts';
import { fill } from '../shared/language.ts';
import { WOOD_NAMES, WORDS } from './i18n.ts';
import { subject } from './picture.ts';

describe('words', () => {
  it('leave the same blanks in both languages', () => {
    const blanks = (words: string) => words.match(/\{\w+\}/g)?.sort() ?? [];
    for (const key of Object.keys(WORDS.pt) as (keyof typeof WORDS.pt)[]) {
      expect(blanks(WORDS.en[key]), key).toEqual(blanks(WORDS.pt[key]));
    }
    expect(Object.keys(WOOD_NAMES.en)).toEqual(Object.keys(WOOD_NAMES.pt));
    expect(fill('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });
});

describe('animals', () => {
  it('have different names, a source, and their eyes inside', () => {
    expect(new Set(ANIMALS.map((animal) => animal.id)).size).toBe(ANIMALS.length);
    for (const { id, points, eyes, source } of ANIMALS) {
      expect(source, id).toMatch(/^[0-9a-f-]{36}$/);
      const { left, right, low, high } = boundsOf(points);
      for (let i = 0; i < eyes.length; i += 3) {
        expect(eyes[i] > left && eyes[i] < right && eyes[i + 1] > low && eyes[i + 1] < high, id).toBe(true);
      }
    }
  });
});

describe('subject', () => {
  const picture = (paint: (x: number, y: number) => number[]) =>
    Uint8ClampedArray.from({ length: 400 * 4 }, (_, i) => paint((i >> 2) % 20, Math.floor((i >> 2) / 20))[i % 4]);
  const inside = (x: number, y: number) => x > 5 && x < 12 && y > 3 && y < 15;
  const expected = Uint8Array.from({ length: 400 }, (_, i) => Number(inside(i % 20, Math.floor(i / 20))));

  it('differs from the border, lighter or darker', () => {
    expect(
      subject(
        picture((x, y) => (inside(x, y) ? [90, 40, 20, 255] : [220, 225, 230, 255])),
        20,
      ),
    ).toEqual(expected);
    expect(
      subject(
        picture((x, y) => (inside(x, y) ? [250, 250, 240, 255] : [10, 20, 30, 255])),
        20,
      ),
    ).toEqual(expected);
  });

  it('is what is solid when the background is clear', () => {
    expect(
      subject(
        picture((x, y) => (inside(x, y) ? [0, 0, 0, 255] : [0, 0, 0, 0])),
        20,
      ),
    ).toEqual(expected);
  });
});
