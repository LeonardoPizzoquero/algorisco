import {
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Part } from '../film.ts';
import { BARS, ENAMEL, enamel, grain, metal, pips, ruler } from './paint.ts';

/** The wall is behind the machine, and most things are this deep. */
export const WALL_AT = -0.95;
const FRONT = 0.5;
const DEEP = FRONT - WALL_AT;
/** The middle of a board that goes from the wall to the front. */
const MID = (FRONT + WALL_AT) / 2;
/** From the hinge of the lever to the plate of the tank. */
export const ARM = 1.22;

const brass = metal('#d9a441', 0.28);
const steel = metal('#c9ccd1', 0.32);
const iron = metal('#3b3d42', 0.45);
const rubber = new MeshStandardMaterial({ color: '#1d1b1c', roughness: 0.75 });
const paints = ENAMEL.map(enamel);
const bars = BARS.map(enamel);
const woods = [
  new MeshStandardMaterial({ map: grain('#c98d52', '#6d3a17', 3), roughness: 0.6 }),
  new MeshStandardMaterial({ map: grain('#a9683a', '#54260d', 11), roughness: 0.58 }),
  new MeshStandardMaterial({ map: grain('#deb07a', '#8f5a2b', 23), roughness: 0.62 }),
];
const glass = new MeshPhysicalMaterial({
  color: '#dff3ff',
  roughness: 0.08,
  transparent: true,
  opacity: 0.24,
  clearcoat: 1,
  depthWrite: false,
});

const pick = <T>(all: T[], tint: number) => all[tint % all.length];

function solid(geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A box with the middle of its depth at z. */
function box(wide: number, high: number, deep: number, material: Material | Material[], x = 0, y = 0, z = 0): Mesh {
  const round = Math.min(wide, high, deep) * 0.22;
  return solid(new RoundedBoxGeometry(wide, high, deep, 2, Math.min(round, 0.06)), material, x, y, z);
}

/** A cylinder that comes out of the wall. */
function pin(radius: number, from: number, to: number, material: Material, x = 0, y = 0, sides = 24): Mesh {
  const mesh = solid(new CylinderGeometry(radius, radius, to - from, sides), material, x, y, (from + to) / 2);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** A piece of wood whose lines run along its longer side. */
export function timber(wide: number, high: number, deep: number, wood: number, x: number, y: number, z: number): Mesh {
  const mesh = box(wide, high, deep, woods[wood], x, y, z);
  const { position, uv } = mesh.geometry.attributes;
  const up = high > wide;
  for (let i = 0; i < uv.count; i++) {
    const [along, across] = up ? [position.getY(i), position.getX(i)] : [position.getX(i), position.getY(i)];
    uv.setXY(i, along / 6 + x, (across + position.getZ(i)) / 2.4);
  }
  return mesh;
}

/** The picture of a board runs along it, at the same scale on every board. */
function board(part: Part, deep: number, material: MeshStandardMaterial, z = 0): Mesh {
  const mesh = box(part.wide * 2, part.high * 2, deep, material, 0, 0, z);
  const { position, normal, uv } = mesh.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const up = Math.abs(normal.getY(i)) > 0.7;
    const along = position.getX(i) / 4 + part.tint * 0.31;
    uv.setXY(i, along, (up ? position.getZ(i) : position.getY(i)) / 1.6 + part.tint * 0.17);
  }
  return mesh;
}

/** Two iron brackets, screwed to the wall, that hold a board from below. */
function brackets(part: Part, group: Group) {
  const count = part.wide > 1.4 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? 0 : (i - 0.5) * part.wide * 1.25;
    const under = -part.high;
    group.add(box(0.13, 0.62, 0.05, iron, x, under - 0.3, WALL_AT + 0.03));
    group.add(box(0.13, 0.045, DEEP * 0.95, iron, x, under - 0.025, WALL_AT + DEEP * 0.48));
    const arm = box(0.07, 0.045, 0.78, iron, x, under - 0.27, WALL_AT + 0.33);
    arm.rotation.x = -0.72;
    group.add(arm, pin(0.045, WALL_AT + 0.05, WALL_AT + 0.09, steel, x, under - 0.5, 12));
  }
}

const ballShape = new SphereGeometry(1, 32, 22);

/** A toy for each part. It stands where the part is on its body. */
export function toy(part: Part): Group {
  const group = new Group();
  const { wide, high, tint } = part;
  const paint = pick(paints, tint);
  switch (part.look) {
    case 'ball': {
      const ball = solid(ballShape, paint);
      ball.scale.setScalar(wide);
      // A stripe shows that it rolls.
      const stripe = solid(new TorusGeometry(wide * 0.985, wide * 0.085, 10, 48), paints[tint % 8 === 2 ? 0 : 2]);
      stripe.rotation.y = Math.PI / 2;
      group.add(ball, stripe);
      break;
    }
    case 'ruler': {
      const mark = new MeshStandardMaterial({ map: ruler(wide * 2), roughness: 0.45 });
      const side = new MeshStandardMaterial({ color: '#e0ab4f', roughness: 0.5 });
      group.add(box(wide * 2, high * 2, DEEP, [side, side, mark, side, mark, side], 0, 0, MID));
      if (wide > 1) brackets(part, group);
      break;
    }
    case 'shelf':
      group.add(high < 0.045 ? board(part, 0.5, pick(woods, tint)) : board(part, DEEP, pick(woods, tint), MID));
      if (high > 0.06) brackets(part, group);
      break;
    case 'stop':
      group.add(box(wide * 2, high * 2, DEEP, paint, 0, 0, MID));
      break;
    case 'domino': {
      const face = new MeshPhysicalMaterial({
        map: pips(ENAMEL[tint % 8], tint + part.body),
        roughness: 0.35,
        clearcoat: 0.8,
      });
      group.add(box(wide * 2, high * 2, 0.62, [face, face, paint, paint, paint, paint]));
      break;
    }
    case 'plank':
      group.add(board(part, 0.8, pick(woods, tint + 1)), pin(0.1, -0.5, 0.5, brass));
      break;
    case 'rim':
      group.add(box(wide * 2, high * 2, 0.62, steel));
      break;
    case 'stand': {
      const wedge = new Shape();
      wedge.moveTo(0, 0.56);
      wedge.lineTo(0.62, -0.5);
      wedge.lineTo(-0.62, -0.5);
      const settings = { depth: 0.62, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 };
      group.add(solid(new ExtrudeGeometry(wedge, settings), paint, 0, 0, -0.31));
      const shelf: Part = { ...part, wide: 0.95, high: 0.08 };
      const foot = new Group();
      foot.add(board(shelf, DEEP, pick(woods, tint), MID));
      brackets(shelf, foot);
      foot.position.y = -0.63;
      group.add(foot);
      break;
    }
    case 'nail': {
      group.add(pin(wide * 0.62, WALL_AT, 0.42, brass));
      const head = solid(new SphereGeometry(wide * 1.25, 20, 10, 0, 7, 0, 1.5), brass, 0, 0, 0.42);
      head.scale.z = 0.5;
      head.rotation.x = Math.PI / 2;
      group.add(head);
      break;
    }
    case 'tray':
      group.add(board(part, DEEP, pick(woods, tint), MID));
      break;
    case 'bar': {
      group.add(box(wide * 2, high * 2, 0.92, pick(bars, tint)));
      for (const x of [-0.33, 0.33]) {
        const screw = solid(new CylinderGeometry(0.055, 0.055, 0.04, 16), steel, x, high + 0.012, 0.3);
        group.add(screw, pin(0.035, WALL_AT, 0.2, iron, x * 0.6, -0.12, 10));
      }
      break;
    }
    case 'blade': {
      group.add(box(wide * 2, high * 2, 0.7, paint));
      for (const side of [-1, 1]) group.add(box(0.12, 0.3, 0.74, pick(paints, tint + 3), side * (wide - 0.06)));
      break;
    }
    case 'hub':
      group.add(pin(wide * 1.5, WALL_AT, WALL_AT + 0.16, iron), pin(wide * 0.6, WALL_AT, 0.6, steel));
      group.add(pin(wide, 0.52, 0.66, brass, 0, 0, 6));
      break;
    case 'car': {
      const body = new Shape();
      body.moveTo(-wide, -high * 0.7);
      body.lineTo(-wide, high * 0.5);
      body.quadraticCurveTo(-wide, high, -wide + 0.12, high);
      body.lineTo(wide - 0.22, high);
      body.quadraticCurveTo(wide, high * 0.8, wide, -high * 0.1);
      body.lineTo(wide, -high * 0.7);
      const settings = { depth: 0.62, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 };
      group.add(solid(new ExtrudeGeometry(body, settings), paint, 0, 0, -0.31));
      group.add(box(wide * 2 + 0.05, 0.05, 0.7, steel, 0, -high * 0.55));
      for (const z of [-0.2, 0.2]) {
        const lamp = solid(
          new SphereGeometry(0.06, 16, 12),
          new MeshStandardMaterial({ color: '#fff3c4' }),
          wide,
          0,
          z,
        );
        group.add(lamp);
      }
      break;
    }
    case 'cabin': {
      group.add(box(wide * 2, high * 2, 0.54, paint));
      const window = new MeshPhysicalMaterial({ color: '#a7dcf2', roughness: 0.1, clearcoat: 1 });
      for (const x of [-0.15, 0.15]) group.add(box(0.22, high * 1.15, 0.58, window, x, 0.01));
      group.add(box(wide * 2.02, high * 0.95, 0.42, window, 0, 0.01));
      break;
    }
    case 'tyre':
      for (const z of [-0.33, 0.33]) {
        group.add(pin(wide, z - 0.075, z + 0.075, rubber), pin(wide * 0.55, z - 0.085, z + 0.085, steel));
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2;
          const away = wide * 0.34;
          group.add(pin(0.018, z - 0.09, z + 0.09, iron, Math.cos(angle) * away, Math.sin(angle) * away, 8));
        }
      }
      break;
    case 'cord':
      group.add(solid(new CylinderGeometry(0.03, 0.03, high * 2, 10), new MeshStandardMaterial({ color: '#f7f1e1' })));
      break;
    case 'weight': {
      const weight = solid(ballShape, brass);
      weight.scale.setScalar(wide);
      group.add(weight, solid(new TorusGeometry(0.09, 0.028, 10, 24), iron, 0, wide + 0.05));
      break;
    }
    case 'shaft':
      group.add(box(wide * 2, 0.07, DEEP, glass, 0, 0, MID), box(wide * 2, 0.1, 0.06, brass, 0, 0, FRONT));
      break;
    case 'lever': {
      group.add(box(wide * 2, high * 2, 0.5, paints[0]));
      // The arm that goes up from the hinge to the plate of the tank.
      group.add(box(0.17, ARM, 0.2, paints[0], -part.x, ARM / 2, -0.42), pin(0.07, -0.62, -0.2, brass, -part.x, ARM));
      break;
    }
  }
  return group;
}

/** The painted boards behind the nails of a tray. */
export function trayBack(parts: Part[], start: Float32Array): Mesh | undefined {
  const sides = parts.filter(({ look }) => look === 'tray');
  if (sides.length === 0) return undefined;
  const ends = sides.flatMap(({ body, wide }) => {
    const [x, y, turn] = start.subarray(body * 3, body * 3 + 3);
    return [-1, 1].map((end) => [x + end * wide * Math.cos(turn), y + end * wide * Math.sin(turn)]);
  });
  const left = Math.min(...ends.map(([x]) => x));
  const right = Math.max(...ends.map(([x]) => x));
  const top = Math.max(...ends.map(([, y]) => y));
  const low = Math.min(...ends.map(([, y]) => y));
  const middle = (left + right) / 2;
  const shape = new Shape();
  shape.moveTo(left, top);
  shape.lineTo(right, top);
  shape.lineTo(right, low + 0.9);
  shape.lineTo(middle + 0.5, low);
  shape.lineTo(middle - 0.5, low);
  shape.lineTo(left, low + 0.9);
  return solid(
    new ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }),
    pick(paints, [1, 6, 3][sides[0].tint % 3]),
    0,
    0,
    WALL_AT + 0.02,
  );
}

export { box, brass, glass, iron, paints, pin, solid, steel, woods };
