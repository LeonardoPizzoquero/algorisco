import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';

/** Thickness of a piece, where its area is one, and the width of its rounded edge. */
export const THICK = 0.17;
const EDGE = 0.016;
/** Steps of the rounded edge: how far in and how far down, as parts of EDGE. */
const PROFILE = [
  [1, 0],
  [0.55, 0.12],
  [0.18, 0.45],
  [0, 1],
];

/**
 * A slab with the given outline: a flat top with a rounded edge, and sides down to z = 0.
 * `mirrored` flips y, for copies that lie face down.
 */
export function buildSolid(outline: Float32Array, mirrored: boolean, geometry = new BufferGeometry()): BufferGeometry {
  const count = outline.length / 2;
  const at = (i: number) => {
    const j = 2 * (((mirrored ? -i : i) + count) % count);
    return new Vector2(outline[j], mirrored ? -outline[j + 1] : outline[j + 1]);
  };
  const ring = Array.from({ length: count }, (_, i) => at(i));
  const inward = ring.map((point, i) => {
    const before = ring[(i + count - 1) % count];
    const after = ring[(i + 1) % count];
    const [a, b] = [point.clone().sub(before).normalize(), after.clone().sub(point).normalize()];
    const lean = new Vector2(-(a.y + b.y), a.x + b.x);
    const size = lean.length();
    if (size < 1e-6) return new Vector2(-a.y, a.x);
    // A sharp corner needs a longer step to keep the edge equally wide, but not an endless one.
    return lean.divideScalar(size).multiplyScalar(Math.min(1.6, 2 / size));
  });
  const rings = PROFILE.map(([into, down]) => ({ into: into * EDGE, z: THICK - down * EDGE }));
  rings.push({ into: 0, z: 0 });
  const positions: number[] = [];
  const normals: number[] = [];
  const slopes = [
    [0, 1],
    [-0.35, 0.94],
    [-0.8, 0.6],
    [-1, 0],
    [-1, 0],
  ];
  const top = ring.map((point, i) => point.clone().addScaledVector(inward[i], rings[0].into));
  rings.forEach(({ into, z }, r) => {
    ring.forEach((point, i) => {
      positions.push(point.x + inward[i].x * into, point.y + inward[i].y * into, z);
      const size = inward[i].length();
      const [side, up] = slopes[r];
      normals.push((inward[i].x / size) * side, (inward[i].y / size) * side, up);
    });
  });
  const index: number[] = ShapeUtils.triangulateShape(top, []).flat();
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      const [a, b, c, d] = [r * count + i, r * count + next, (r + 1) * count + i, (r + 1) * count + next];
      index.push(a, c, b, b, c, d);
    }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
