import { describe, expect, it } from 'vitest';
import { PIECE_MM, toStl, toSvg } from './files.ts';

const square = Float32Array.from([0, 0, 1, 0, 1, 1, 0, 1]);
const piece = { outline: square, origin: square, likeness: 1, eyes: new Float32Array() };

describe('toSvg', () => {
  it('draws the near copies in millimetres', () => {
    const copies = [0, 1, 50].map((x) => ({ mirrored: false, angle: 0, x, y: 0, colour: x }));
    const drawing = toSvg({ pieces: [piece], copies }, (_, copy) => (copy.colour ? '#111' : '#222'));
    expect(drawing).toContain(`width="${(2 * PIECE_MM).toFixed(2)}mm"`);
    expect(drawing.match(/<path/g)).toHaveLength(2);
    expect(drawing).toContain('fill="#222" d="M0.00 60.00L60.00 60.00L60.00 0.00L0.00 0.00Z"');
  });
});

describe('toStl', () => {
  it('is a closed solid: every side of a triangle belongs to two of them', async () => {
    const file = new DataView(await toStl(square).arrayBuffer());
    const count = file.getUint32(80, true);
    expect(file.byteLength).toBe(84 + 50 * count);
    const sides = new Map<string, number>();
    let volume = 0;
    for (let i = 0; i < count; i++) {
      const corners = [0, 1, 2].map((j) => [0, 1, 2].map((k) => file.getFloat32(96 + 50 * i + 12 * j + 4 * k, true)));
      const names = corners.map((corner) => corner.map((n) => n.toFixed(3)).join());
      names.forEach((name, j) => {
        const next = names[(j + 1) % 3];
        sides.set(`${name}>${next}`, (sides.get(`${name}>${next}`) ?? 0) + 1);
      });
      const [[a, b, c], [d, e, f], [g, h, k]] = corners;
      volume += (a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g)) / 6;
    }
    for (const [side, times] of sides) {
      expect(times).toBe(1);
      expect(sides.get(side.split('>').reverse().join('>'))).toBe(1);
    }
    expect(volume / PIECE_MM ** 3).toBeCloseTo(0.17, 2);
  });
});
