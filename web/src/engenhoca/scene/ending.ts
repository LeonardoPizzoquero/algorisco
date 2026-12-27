import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  SphereGeometry,
} from 'three';
import { DROP, HIGH, HOLE, HOLES, ROOF, TANK, WIDE } from '../film.ts';
import { drawn, enamel } from './paint.ts';
import { ARM, box, brass, glass, iron, solid, steel, timber } from './toys.ts';

const PITCH = WIDE / HOLES;
const HALF = WIDE / 2;
/** Where the marbles are, in depth. */
const FRONT = 0.42;
const TIN = '#1d7f95';

/** A rectangle with round corners. */
function rounded(path: Path, x: number, y: number, wide: number, high: number, round: number) {
  path.moveTo(x + round, y);
  path.lineTo(x + wide - round, y);
  path.absarc(x + wide - round, y + round, round, -Math.PI / 2, 0);
  path.lineTo(x + wide, y + high - round);
  path.absarc(x + wide - round, y + high - round, round, 0, Math.PI / 2);
  path.lineTo(x + round, y + high);
  path.absarc(x + round, y + high - round, round, Math.PI / 2, Math.PI);
  path.lineTo(x, y + round);
  path.absarc(x + round, y + round, round, Math.PI, 1.5 * Math.PI);
}

const cut = (shape: Shape, depth: number, bevel = 0.04): BufferGeometry =>
  new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 });

/** The tank of marbles with its lever, and the frame below it. The origin is the middle of the tank's floor. */
export class Ending {
  readonly group = new Group();
  private readonly plate = new Group();
  private readonly plaque: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly side: number;

  constructor(side: number, title: string) {
    this.side = side;
    this.tank(title);
    this.shutter();
    this.frame();
    this.plaque = new Mesh(new PlaneGeometry(9.4, 1.5), new MeshStandardMaterial({ metalness: 0.85, roughness: 0.34 }));
    this.plaque.position.set(0, -DROP - 2.05, 0.34);
    this.plaque.receiveShadow = true;
    this.group.add(this.plaque, timber(9.7, 1.8, 1.2, 1, 0, -DROP - 2.05, -0.28));
    for (const x of [-4.45, 4.45]) {
      const screw = solid(new SphereGeometry(0.1, 16, 8, 0, 7, 0, 1.5), steel, x, -DROP - 2.05, 0.34);
      screw.rotation.x = Math.PI / 2;
      this.group.add(screw);
    }
    this.write('');
  }

  private tank(title: string) {
    const tin = enamel(TIN);
    const front = new Shape();
    rounded(front, -HALF - 0.3, 0.02, WIDE + 0.6, TANK, 0.35);
    // The window that shows how full it is, at the side of the lever.
    const [x, y, wide, high] = [this.side * 4.5 - 0.36, 1.7, 0.72, TANK - 3.4];
    const window = new Path();
    rounded(window, x, y, wide, high, 0.36);
    front.holes.push(window);
    this.group.add(solid(cut(front, 0.08), tin, 0, 0, FRONT));
    const ring = new Shape();
    rounded(ring, x - 0.16, y - 0.16, wide + 0.32, high + 0.32, 0.52);
    ring.holes.push(window);
    this.group.add(solid(cut(ring, 0.1, 0.03), brass, 0, 0, FRONT + 0.08));
    const pane = new Mesh(new PlaneGeometry(wide + 0.1, high + 0.1), glass);
    pane.position.set(x + wide / 2, y + high / 2, FRONT + 0.08);
    this.group.add(pane);
    for (let i = 1; i < 8; i++) this.group.add(box(0.2, 0.05, 0.05, iron, x - 0.36, y + (high * i) / 8, FRONT + 0.14));

    for (const at of [-1, 1]) this.group.add(box(0.14, TANK, 1.3, tin, at * (HALF + 0.2), TANK / 2, -0.2));
    const back = new Mesh(new PlaneGeometry(WIDE + 0.4, TANK), new MeshStandardMaterial({ color: '#0d3540' }));
    back.position.set(0, TANK / 2, -0.55);
    this.group.add(back);
    for (const at of [0.6, TANK / 2, TANK - 0.45]) {
      for (const [from, to] of this.around(x - 0.3, x + wide + 0.3)) {
        this.group.add(box(to - from, 0.34, 0.09, tin, (from + to) / 2, at, FRONT + 0.14));
      }
    }
    this.rivets(x - 0.3, x + wide + 0.3);

    const label = drawn(1024, 512, (pen) => {
      pen.fillStyle = '#fbf3df';
      pen.textAlign = 'center';
      pen.font = '150px "Bowlby One"';
      pen.fillText(title, 512, 250, 980);
      pen.lineWidth = 14;
      pen.strokeStyle = '#fbf3df';
      pen.beginPath();
      for (let i = 0; i < 7; i++) {
        pen.moveTo(188 + i * 108 + 40, 380);
        pen.arc(188 + i * 108, 380, 40, 0, 7);
      }
      pen.stroke();
      // Old paint: small chips.
      pen.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 500; i++) {
        pen.beginPath();
        pen.arc(Math.random() * 1024, Math.random() * 512, Math.random() * 3.4, 0, 7);
        pen.fill();
      }
    });
    const sign = new Mesh(
      new PlaneGeometry(8, 4),
      new MeshStandardMaterial({ map: label, transparent: true, roughness: 0.5 }),
    );
    sign.position.set(-this.side * 1.4, TANK * 0.72, FRONT + 0.125);
    sign.receiveShadow = true;
    this.group.add(sign);
  }

  /** The two parts of a band that goes around the window. */
  private around(left: number, right: number): [number, number][] {
    return [
      [-HALF - 0.28, left],
      [right, HALF + 0.28],
    ];
  }

  private rivets(left: number, right: number) {
    const spots: [number, number][] = [];
    for (const y of [0.6, TANK / 2, TANK - 0.45]) {
      for (let x = -HALF; x <= HALF + 0.01; x += 0.65) if (x < left - 0.1 || x > right + 0.1) spots.push([x, y]);
    }
    const rivets = new InstancedMesh(new SphereGeometry(0.075, 12, 8), steel, spots.length);
    const at = new Matrix4();
    spots.forEach(([x, y], i) => rivets.setMatrixAt(i, at.makeTranslation(x, y, FRONT + 0.19)));
    rivets.castShadow = true;
    this.group.add(rivets);
  }

  /** The holes in the floor, and the plate that slides under them. */
  private shutter() {
    const roof = new MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.9, roughness: 0.4 });
    for (let i = 0; i <= HOLES; i++) {
      const half = PITCH / 2 - HOLE;
      const [left, right] = [i === 0 ? 0 : -half, i === HOLES ? 0 : half];
      const shape = new Shape();
      shape.moveTo(left, 0);
      shape.lineTo(right, 0);
      if (right > 0 && left < 0) shape.lineTo(0, ROOF);
      else shape.lineTo(0, ROOF);
      this.group.add(solid(cut(shape, 0.9, 0.001), roof, i * PITCH - HALF, 0, -0.5));
      // Closed, the solid parts of the plate are under the holes.
      if (i < HOLES) this.plate.add(box(PITCH - 2 * HOLE + 0.04, 0.12, 0.8, steel, (i + 0.5) * PITCH - HALF, -0.1));
    }
    this.plate.add(box(WIDE + 0.5, 0.2, 0.08, steel, this.side * 0.25, -0.1, FRONT + 0.02));
    this.plate.add(box(0.5, 0.42, 0.1, steel, this.side * (HALF + 0.72), -0.16, -0.42));
    this.plate.add(box(0.8, 0.1, 0.1, steel, this.side * (HALF + 0.4), -0.05, -0.42));
    for (const at of [-1, 1]) this.group.add(box(0.5, 0.5, 0.16, iron, at * (HALF + 0.12), -0.12, FRONT + 0.14));
    this.group.add(this.plate);
  }

  private frame() {
    const [low, thick, deep] = [-DROP, 0.75, 1.35];
    const middle = low + HIGH / 2;
    const felt = new Mesh(
      new PlaneGeometry(WIDE + 0.2, HIGH + 0.4),
      new MeshStandardMaterial({ color: '#2a2420', roughness: 0.9 }),
    );
    felt.position.set(0, middle, -0.4);
    felt.receiveShadow = true;
    this.group.add(felt);
    this.group.add(timber(WIDE + 2 * thick, thick, deep, 1, 0, low - thick / 2, -0.12));
    for (const at of [-1, 1]) {
      this.group.add(timber(thick, HIGH + 0.5, deep, 1, at * (HALF + thick / 2), middle + 0.25, -0.12));
      // Clear walls lead the marbles from the tank to the frame.
      this.group.add(box(0.06, DROP - HIGH - 0.7, 0.9, glass, at * (HALF + 0.05), -(DROP - HIGH) / 2 - 0.05));
      const cap = solid(new CylinderGeometry(0.22, 0.28, 0.2, 24), brass, at * (HALF + thick / 2), low + HIGH + 0.6);
      this.group.add(cap);
    }
    const gold = new MeshPhysicalMaterial({ color: '#d9a441', metalness: 1, roughness: 0.3 });
    this.group.add(box(WIDE + 0.1, 0.08, 0.1, gold, 0, low + 0.02, 0.6));
    for (const at of [-1, 1]) this.group.add(box(0.08, HIGH + 0.4, 0.1, gold, at * HALF, middle + 0.2, 0.6));
    const pane = new Mesh(
      new PlaneGeometry(WIDE, HIGH),
      new MeshPhysicalMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.05,
        roughness: 0.05,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    pane.position.set(0, middle, 0.55);
    this.group.add(pane);
  }

  /** Engraves the message on the plaque. */
  write(message: string) {
    this.plaque.material.map?.dispose();
    const texture: CanvasTexture = drawn(1504, 240, (pen) => {
      const metal = pen.createLinearGradient(0, 0, 1504, 240);
      metal.addColorStop(0, '#e9bd62');
      metal.addColorStop(0.45, '#f7dc97');
      metal.addColorStop(1, '#cf9a3a');
      pen.fillStyle = metal;
      pen.fillRect(0, 0, 1504, 240);
      pen.strokeStyle = '#6b440f';
      pen.lineWidth = 5;
      pen.strokeRect(22, 22, 1460, 196);
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      let size = 104;
      do pen.font = `600 ${size}px "Cabin Variable", sans-serif`;
      while (pen.measureText(message).width > 1290 && (size -= 4) > 30);
      pen.fillStyle = '#fff1c9';
      pen.fillText(message, 752, 125);
      pen.fillStyle = '#4a2c06';
      pen.fillText(message, 752, 121);
    });
    this.plaque.material.map = texture;
    this.plaque.material.needsUpdate = true;
  }

  /** Slides the plate as the arm of the lever turns, from closed (0) to open (1). */
  open(turn: number, first: number) {
    const most = ARM * (Math.sin(Math.abs(first)) + Math.sin(0.42));
    const moved = ARM * (Math.sin(first) - Math.sin(turn)) * this.side;
    this.plate.position.x = this.side * Math.min(1, Math.max(0, moved / most)) * (PITCH / 2);
  }
}
