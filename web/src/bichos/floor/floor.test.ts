import { describe, expect, it } from 'vitest';
import { insideCopy } from './hit.ts';
import { between, place, readCopies, woodOf, type Copy, type Piece } from './layout.ts';
import { buildSolid, THICK } from './solid.ts';

const square = Float32Array.from([0, 0, 1, 0, 1, 1, 0, 1]);
const piece: Piece = { outline: square, origin: square.map((n) => n * 3), likeness: 1, eyes: new Float32Array() };
const copy = (rest: Partial<Copy> = {}): Copy => ({ mirrored: false, angle: 0, x: 0, y: 0, colour: 0, ...rest });

describe('layout', () => {
  it('reads the copies that the engine sends', () => {
    const [first, second] = readCopies(Float32Array.from([0, 1, 0, 0, 0, 1, 0, 1, 2, -3]), Uint8Array.from([0, 2]));
    expect(first).toEqual(copy());
    expect(second).toMatchObject({ mirrored: true, x: 2, y: -3, colour: 2 });
    expect(second.angle).toBeCloseTo(Math.PI / 2);
  });

  it('goes from the silhouette to the piece', () => {
    expect(between(piece, 0)).toEqual(piece.origin);
    expect(between(piece, 1)).toEqual(piece.outline);
    expect(between(piece, 0.5)[2]).toBeCloseTo(2);
  });

  it('gives each of two shapes its own wood', () => {
    const one = { pieces: [piece], copies: [] };
    const two = { pieces: [piece, piece], copies: [] };
    expect([0, 1, 2, 3].map((colour) => woodOf(one, 0, copy({ colour })))).toEqual([0, 1, 2, 3]);
    expect([0, 1].map((colour) => woodOf(two, 0, copy({ colour })))).toEqual([0, 0]);
    expect([0, 1].map((colour) => woodOf(two, 1, copy({ colour })))).toEqual([1, 2]);
  });
});

describe('insideCopy', () => {
  it('finds a point where the copy was put', () => {
    const laid = copy({ mirrored: true, angle: 1.1, x: 4, y: -2 });
    expect(insideCopy(laid, piece, ...place(laid, 0.3, 0.8))).toBe(true);
    expect(insideCopy(laid, piece, ...place(laid, 1.2, 0.8))).toBe(false);
  });
});

describe('buildSolid', () => {
  it.each([false, true])('has a flat top that looks up (mirrored: %s)', (mirrored) => {
    const solid = buildSolid(square, mirrored);
    const [at, index] = [solid.getAttribute('position'), solid.getIndex()!];
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if ([a, b, c].some((corner) => at.getZ(corner) < THICK - 1e-6)) continue;
      const side = (p: number, q: number) => [at.getX(q) - at.getX(p), at.getY(q) - at.getY(p)];
      const [u, v] = [side(a, b), side(a, c)];
      const twice = u[0] * v[1] - u[1] * v[0];
      expect(twice).toBeGreaterThan(0);
      area += twice / 2;
    }
    expect(area).toBeGreaterThan(0.9);
    expect(area).toBeLessThan(1);
  });
});
