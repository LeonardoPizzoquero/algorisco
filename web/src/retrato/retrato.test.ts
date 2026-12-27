import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASCII, differentWords, lettersOf, PHOTOS, VOLUMES } from './books.ts';
import { WORDS } from './i18n.ts';
import { greyOf } from './photo.ts';

const list = (id: string) => readFileSync(`public/retrato/livros/${id}.txt`, 'utf8').trim().split(' ');

describe('the shelf', () => {
  it.each(VOLUMES.map(({ id }) => id))('%s is a list of different words in lower case', (id) => {
    const words = list(id);
    expect(words.length).toBeGreaterThan(2000);
    expect(new Set(words).size).toBe(words.length);
    expect(words.filter((word) => !/^\p{Ll}+(-\p{Ll}+)*$/u.test(word))).toEqual([]);
  });

  it('has a book for every photo', () => {
    for (const { id, book } of PHOTOS) {
      expect(VOLUMES.some((volume) => volume.id === book)).toBe(true);
      expect(readFileSync(`public/retrato/fotos/${id}.jpg`).length).toBeGreaterThan(10_000);
    }
  });
});

describe('texts', () => {
  it('give their letters and count their words', () => {
    expect(lettersOf('Não, é a Lua!')).toBe('alnouãé-');
    expect(differentWords('Lua, lua; disse-me a lua.')).toBe(3);
    expect(ASCII).toHaveLength(94);
  });
});

describe('greyOf', () => {
  it('weighs the colours and turns clear pixels into paper', () => {
    const pixels = Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0, 0, 255, 0, 255]);
    expect([...greyOf(pixels)]).toEqual([0, 255, 255, 150]);
  });
});

describe('words', () => {
  it('leave the same blanks in both languages', () => {
    const blanks = (words: unknown) => (typeof words === 'string' ? (words.match(/\{\w+\}/g)?.sort() ?? []) : []);
    for (const key of Object.keys(WORDS.pt) as (keyof typeof WORDS.pt)[]) {
      expect(blanks(WORDS.en[key]), key).toEqual(blanks(WORDS.pt[key]));
    }
  });
});
