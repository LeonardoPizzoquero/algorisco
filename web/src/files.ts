import { pathOf } from './animals.ts';
import { place, type Copy, type Layout } from './floor/layout.ts';
import { buildSolid } from './floor/solid.ts';

/** The side of a square as large as a piece, in millimetres. */
export const PIECE_MM = 60;
/** Copies on the sheet for laser cutting, before the ones that stick out are left out. */
const SHEET = 2.4;

function outlineOf(copy: Copy, outline: Float32Array): Float32Array {
  const laid = new Float32Array(outline.length);
  for (let i = 0; i < outline.length; i += 2) [laid[i], laid[i + 1]] = place(copy, outline[i], outline[i + 1]);
  return laid;
}

/** The pieces around the middle of the floor as one drawing in millimetres, filled with `colours`. */
export function toSvg(layout: Layout, colourOf: (piece: number, copy: Copy) => string): string {
  const near = layout.copies.filter((copy) => Math.max(Math.abs(copy.x), Math.abs(copy.y)) <= SHEET);
  const shapes = near.flatMap((copy) =>
    layout.pieces.map((piece, i) => ({ colour: colourOf(i, copy), points: outlineOf(copy, piece.outline) })),
  );
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { points } of shapes) {
    for (let i = 0; i < points.length; i += 2) {
      [left, right] = [Math.min(left, points[i]), Math.max(right, points[i])];
      [low, high] = [Math.min(low, points[i + 1]), Math.max(high, points[i + 1])];
    }
  }
  const [wide, tall] = [(right - left) * PIECE_MM, (high - low) * PIECE_MM].map((size) => size.toFixed(2));
  const paths = shapes.map(({ colour, points }) => {
    const path = pathOf(points, PIECE_MM, -left * PIECE_MM, high * PIECE_MM);
    return `<path fill="${colour}" d="${path}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}mm" height="${tall}mm" viewBox="0 0 ${wide} ${tall}" stroke="#000" stroke-width="0.1">\n${paths.join('\n')}\n</svg>\n`;
}

/** One piece as a closed solid in binary STL, in millimetres. */
export function toStl(outline: Float32Array): Blob {
  const solid = buildSolid(outline, false);
  const [at, index] = [solid.getAttribute('position'), solid.getIndex()!];
  const count = outline.length / 2;
  const triangles: number[][] = [];
  for (let i = 0; i < index.count; i += 3) triangles.push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
  // The floor never shows the bottom, so it is added here: the top again, seen from below.
  const top = triangles.filter((corners) => corners.every((corner) => corner < count));
  const last = at.count - count;
  for (const [a, b, c] of top) triangles.push([a + last, c + last, b + last]);
  const file = new DataView(new ArrayBuffer(84 + 50 * triangles.length));
  file.setUint32(80, triangles.length, true);
  triangles.forEach((corners, i) => {
    corners.forEach((corner, j) => {
      [at.getX(corner), at.getY(corner), at.getZ(corner)].forEach((value, k) =>
        file.setFloat32(84 + 50 * i + 12 + 12 * j + 4 * k, value * PIECE_MM, true),
      );
    });
  });
  solid.dispose();
  return new Blob([file], { type: 'model/stl' });
}

export function save(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
