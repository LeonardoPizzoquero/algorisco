import type { Copy, Piece } from './layout.ts';

const circles = new WeakMap<Piece, number>();

function farthest(piece: Piece): number {
  let found = circles.get(piece);
  if (found === undefined) {
    found = 0;
    for (let i = 0; i < piece.outline.length; i += 2) {
      found = Math.max(found, Math.hypot(piece.outline[i], piece.outline[i + 1]));
    }
    circles.set(piece, found);
  }
  return found;
}

export function insideCopy(copy: Copy, piece: Piece, x: number, y: number): boolean {
  const [dx, dy] = [x - copy.x, y - copy.y];
  if (Math.hypot(dx, dy) > farthest(piece)) return false;
  const [cos, sin] = [Math.cos(copy.angle), Math.sin(copy.angle)];
  const [px, turned] = [cos * dx + sin * dy, cos * dy - sin * dx];
  const py = copy.mirrored ? -turned : turned;
  const { outline } = piece;
  let odd = false;
  for (let i = 0, j = outline.length - 2; i < outline.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [outline[i], outline[i + 1], outline[j], outline[j + 1]];
    if (ay > py !== by > py && ax + ((py - ay) / (by - ay)) * (bx - ax) > px) odd = !odd;
  }
  return odd;
}
