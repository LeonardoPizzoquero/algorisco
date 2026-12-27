import { CylinderGeometry, ExtrudeGeometry, Group, Path, Shape, TorusGeometry } from 'three';
import { chance } from './paint.ts';
import { box, brass, iron, paints, pin, solid, steel, timber, WALL_AT } from './toys.ts';

/** Tools hang from nails at both sides of the machine. The origin of each one is its nail. */
const flat = (shape: Shape, deep: number) =>
  new ExtrudeGeometry(shape, { depth: deep, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });

function hammer(): Group {
  const group = new Group();
  group.add(timber(0.34, 3.4, 0.3, 0, 0, -1.9, 0), box(1.3, 0.5, 0.46, steel, 0.1, -0.05));
  const claw = new Shape();
  claw.moveTo(-0.5, 0.2);
  claw.quadraticCurveTo(-1.1, 0.15, -1.25, -0.35);
  claw.quadraticCurveTo(-0.9, -0.15, -0.5, -0.28);
  group.add(solid(flat(claw, 0.34), steel, 0, -0.05, -0.17));
  return group;
}

function screwdriver(tint: number): Group {
  const group = new Group();
  const handle = solid(new CylinderGeometry(0.26, 0.3, 1.5, 8), paints[tint], 0, -0.6);
  group.add(handle, solid(new CylinderGeometry(0.17, 0.2, 0.2, 16), iron, 0, -1.4));
  group.add(solid(new CylinderGeometry(0.08, 0.08, 1.9, 16), steel, 0, -2.4), box(0.22, 0.3, 0.06, steel, 0, -3.4));
  return group;
}

function spanner(): Group {
  const shape = new Shape();
  shape.moveTo(-0.2, -2.6);
  shape.lineTo(-0.2, -0.7);
  shape.absarc(0, -0.2, 0.55, 1.25 * Math.PI, 0.62 * Math.PI, true);
  shape.lineTo(-0.12, -0.12);
  shape.lineTo(0.12, -0.12);
  shape.lineTo(0.17, 0.32);
  shape.absarc(0, -0.2, 0.55, 0.38 * Math.PI, -0.25 * Math.PI, true);
  shape.lineTo(0.2, -2.6);
  shape.absarc(0, -3, 0.45, 0.35 * Math.PI, 0.65 * Math.PI, true);
  const hole = new Path();
  hole.absarc(0, -3, 0.23, 0, 7);
  shape.holes.push(hole);
  const group = new Group();
  group.add(solid(flat(shape, 0.12), steel, 0, 0, -0.06));
  group.scale.setScalar(1.15);
  return group;
}

function brush(tint: number): Group {
  const group = new Group();
  const handle = new Shape();
  handle.moveTo(-0.14, 0.1);
  handle.quadraticCurveTo(0, 0.3, 0.14, 0.1);
  handle.quadraticCurveTo(0.12, -1, 0.42, -1.5);
  handle.lineTo(-0.42, -1.5);
  handle.quadraticCurveTo(-0.12, -1, -0.14, 0.1);
  group.add(solid(flat(handle, 0.16), paints[tint], 0, 0, -0.08), box(0.95, 0.45, 0.3, brass, 0, -1.72));
  for (let i = 0; i < 9; i++) {
    const long = 0.85 + 0.12 * chance(i);
    group.add(box(0.1, long, 0.24, iron, -0.4 + i * 0.1, -1.92 - long / 2));
  }
  return group;
}

function tape(tint: number): Group {
  const group = new Group();
  group.add(solid(new TorusGeometry(0.62, 0.2, 14, 40), paints[tint], 0, -0.55));
  group.add(solid(new TorusGeometry(0.4, 0.05, 10, 36), brass, 0, -0.55));
  return group;
}

/** A wall of tools, always the same, beside the way of the ball. */
export function tools(): Group {
  const all = new Group();
  const makers = [hammer, screwdriver, spanner, brush, tape];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const group = makers[(i * 3 + Math.floor(i / 5)) % makers.length]([0, 1, 3, 4, 5, 6, 7][i % 7]);
    group.position.set(side * (9.9 + 2.6 * chance(i * 1.3)), 1.5 - i * 3.35, WALL_AT + 0.3);
    group.rotation.z = (chance(i * 7.7) - 0.5) * 0.09;
    const nail = pin(0.07, WALL_AT, 0.05, iron, group.position.x, group.position.y);
    all.add(group, nail);
  }
  return all;
}
