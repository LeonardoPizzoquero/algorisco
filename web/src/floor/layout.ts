/** One shape of a floor: its outline as x and y of each point, and the silhouette it came from. */
export interface Piece {
  outline: Float32Array;
  /** Point by point, where the outline was before it was bent. */
  origin: Float32Array;
  /** Shared area over joint area with the silhouette, from 0 to 1. */
  likeness: number;
  /** Five numbers for each eye: x and y on the silhouette, x and y on the outline, and the size. */
  eyes: Float32Array;
}

export interface Copy {
  mirrored: boolean;
  /** The angle in radians. The shape is mirrored first (y changes sign), then turned, then moved. */
  angle: number;
  x: number;
  y: number;
  /** Counted from zero. Neighbours have different ones. */
  colour: number;
}

/** One or two shapes that cover the plane together, and where the copies go, nearest first. */
export interface Layout {
  pieces: Piece[];
  copies: Copy[];
}

export const NUMBERS_PER_MOVE = 5;

export function readCopies(moves: Float32Array, colours: Uint8Array): Copy[] {
  return Array.from(colours, (colour, i) => {
    const [mirrored, cos, sin, x, y] = moves.subarray(i * NUMBERS_PER_MOVE, (i + 1) * NUMBERS_PER_MOVE);
    return { mirrored: mirrored === 1, angle: Math.atan2(sin, cos), x, y, colour };
  });
}

/** The outline part of the way between the silhouette (0) and the piece that fits (1). */
export function between(piece: Piece, fit: number, into = new Float32Array(piece.outline.length)): Float32Array {
  for (let i = 0; i < into.length; i++) into[i] = piece.origin[i] + (piece.outline[i] - piece.origin[i]) * fit;
  return into;
}

/** Where a point of a copy lies on the floor. */
export function place(copy: Copy, x: number, y: number): [number, number] {
  const [cos, sin, flipped] = [Math.cos(copy.angle), Math.sin(copy.angle), copy.mirrored ? -y : y];
  return [cos * x - sin * flipped + copy.x, sin * x + cos * flipped + copy.y];
}

export function likeness(layout: Layout): number {
  return Math.min(...layout.pieces.map((piece) => piece.likeness));
}

export function middle(points: Float32Array): [number, number] {
  let [x, y] = [0, 0];
  for (let i = 0; i < points.length; i += 2) {
    x += points[i];
    y += points[i + 1];
  }
  return [(2 * x) / points.length, (2 * y) / points.length];
}

/** Woods in a set: as many as one shape ever needs colours. */
const WOODS_IN_SET = 4;

/** Which wood of the set a copy is made of: with two shapes, each one has its own. */
export function woodOf(layout: Layout, piece: number, copy: Copy): number {
  if (layout.pieces.length === 1) return copy.colour % WOODS_IN_SET;
  return piece === 0 ? 0 : 1 + (copy.colour % 2);
}
