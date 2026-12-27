import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { between, middle, woodOf, type Copy, type Layout, type Piece } from './layout.ts';
import { insideCopy } from './hit.ts';
import { buildSolid, THICK } from './solid.ts';
import { WoodMaterial, type Wood } from './wood.ts';

const TILT = 0.3;
const VIEW = 27;
const FALL = 5;
/** Milliseconds between a piece and one that is one step further from the middle. */
const WAVE = 85;

interface Lifted {
  copy: number;
  /** How far the hand moved it, how high it is, and what it is going back to. */
  x: number;
  y: number;
  z: number;
  held: boolean;
}

/** The copies of one shape that face the same side. */
interface Batch {
  piece: number;
  mirrored: boolean;
  copies: number[];
  mesh: InstancedMesh;
  wood: InstancedBufferAttribute;
}

interface Laid {
  layout: Layout;
  batches: Batch[];
  materials: WoodMaterial[];
  centres: [number, number][];
  born: number;
  /** When it started to leave. */
  left?: number;
}

const steady = matchMedia('(prefers-reduced-motion: reduce)');

function random(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** A floor of wooden pieces. The hand can lift one piece at a time. */
export class WoodenFloor {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(VIEW, 1, 0.1, 200);
  private readonly light = new DirectionalLight('#ffe9cc', 2.5);
  private readonly ray = new Raycaster();
  private laid: Laid[] = [];
  private woods: Wood[];
  private fit = 1;
  private wantedFit = 1;
  private hover = -1;
  private glow = new Map<number, number>();
  private lifted: Lifted[] = [];
  private grip: { x: number; y: number } | undefined;
  private lean = new Vector2();
  private wantedLean = new Vector2();
  private last = 0;
  private asleep = true;
  /** How many units of the floor fit across the shorter side of the window. */
  span = 5.2;

  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, woods: Wood[]) {
    this.canvas = canvas;
    this.woods = woods;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(new RoomEnvironment(), 0.05).texture;
    this.scene.environmentIntensity = 0.16;
    maker.dispose();
    this.scene.background = new Color('#120d0a');
    this.light.position.set(-7, 6.5, 9);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.radius = 4;
    this.light.shadow.normalBias = 0.012;
    this.scene.add(this.light, this.light.target, new HemisphereLight('#cfdcff', '#2a1a10', 0.35));
    const board = new Mesh(new PlaneGeometry(80, 80), new MeshStandardMaterial({ color: '#1a120d', roughness: 0.95 }));
    board.receiveShadow = true;
    this.scene.add(board);
    canvas.addEventListener('pointermove', (event) => this.move(event));
    canvas.addEventListener('pointerdown', (event) => this.take(event));
    for (const name of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(name, () => this.drop());
    canvas.addEventListener('pointerleave', () => this.point(-1));
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  get layout(): Layout | undefined {
    return this.laid.at(-1)?.layout;
  }

  /** Replaces the floor. `quietly`: the new pieces are there at once. */
  lay(layout: Layout, quietly = false) {
    const now = performance.now();
    this.drop();
    this.lifted = [];
    this.glow.clear();
    this.hover = -1;
    for (const old of this.laid) old.left ??= now;
    if (quietly || steady.matches) this.laid.splice(0).forEach((old) => this.remove(old));
    const materials = layout.pieces.map((piece) => {
      const material = new WoodMaterial();
      material.paint(this.woods);
      lookFrom(material, piece, this.fit);
      return material;
    });
    const batches: Batch[] = [];
    layout.pieces.forEach((_, piece) => {
      for (const mirrored of [false, true]) {
        const copies = layout.copies.flatMap((copy, i) => (copy.mirrored === mirrored ? [i] : []));
        if (copies.length === 0) continue;
        const geometry = buildSolid(between(layout.pieces[piece], this.fit), mirrored);
        const wood = new InstancedBufferAttribute(new Float32Array(copies.length * 4), 4);
        copies.forEach((index, slot) => {
          const seed = random(index * 2 + piece + 1);
          wood.setXYZW(
            slot,
            woodOf(layout, piece, layout.copies[index]) + (mirrored ? 8 : 0),
            seed,
            (random(index + 50) - 0.5) * 0.5,
            0,
          );
        });
        geometry.setAttribute('aWood', wood);
        const mesh = new InstancedMesh(geometry, materials[piece], copies.length);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        batches.push({ piece, mirrored, copies, mesh, wood });
      }
    });
    const centres = layout.copies.map((copy): [number, number] => [copy.x, copy.y]);
    const born = quietly || steady.matches ? -1e9 : now + (this.laid.length > 0 ? 180 : 0);
    this.laid.push({ layout, batches, materials, centres, born });
    this.wake();
  }

  paint(woods: Wood[]) {
    this.woods = woods;
    this.laid.forEach((laid) => laid.materials.forEach((material) => material.paint(woods)));
    this.wake();
  }

  /** 0: the bare silhouettes. 1: the pieces that fit. */
  setFit(fit: number) {
    this.wantedFit = fit;
    this.wake();
  }

  /** The floor as a picture, `scale` times as large as on the screen. */
  async picture(scale = 2): Promise<Blob | null> {
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(ratio * scale);
    this.renderer.render(this.scene, this.camera);
    const blob = await new Promise<Blob | null>((done) => this.canvas.toBlob(done, 'image/png'));
    this.renderer.setPixelRatio(ratio);
    this.wake();
    return blob;
  }

  private resize() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (wide === 0 || high === 0) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(wide, high, false);
    this.camera.aspect = wide / high;
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  private aim() {
    const short = Math.min(1, this.camera.aspect);
    const away = this.span / 2 / Math.tan((VIEW * Math.PI) / 360) / short;
    const tilt = TILT + this.lean.y * 0.07;
    const turn = this.lean.x * 0.09;
    this.camera.position.set(Math.sin(turn) * away * 0.6, -Math.sin(tilt) * away, Math.cos(tilt) * away);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    const reach = Math.max(this.camera.aspect, 1) * this.span * 0.85;
    const box = this.light.shadow.camera;
    if (box.right !== reach) {
      box.left = box.bottom = -reach;
      box.right = box.top = reach;
      box.near = 1;
      box.far = 40;
      box.updateProjectionMatrix();
    }
  }

  private ground(event: PointerEvent, z = THICK): Vector3 | null {
    const box = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    this.wantedLean.set(x, y);
    this.ray.setFromCamera(new Vector2(x, y), this.camera);
    return this.ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -z), new Vector3());
  }

  private find(at: Vector3 | null): number {
    const laid = this.laid.at(-1);
    if (!at || !laid) return -1;
    const { copies, pieces } = laid.layout;
    for (let i = 0; i < copies.length; i++) {
      for (let p = 0; p < pieces.length; p++) {
        if (insideCopy(copies[i], pieces[p], at.x, at.y)) return i * pieces.length + p;
      }
    }
    return -1;
  }

  private point(copy: number) {
    if (copy !== this.hover) {
      this.hover = copy;
      this.canvas.style.cursor = copy >= 0 ? 'grab' : '';
    }
    this.wake();
  }

  private move(event: PointerEvent) {
    const held = this.lifted.find((piece) => piece.held);
    if (held && this.grip) {
      const at = this.ground(event, THICK + 0.5);
      if (at) [held.x, held.y] = [at.x - this.grip.x, at.y - this.grip.y];
      this.wake();
      return;
    }
    if (event.pointerType === 'mouse') this.point(this.find(this.ground(event)));
  }

  private take(event: PointerEvent) {
    const copy = this.find(this.ground(event));
    const at = this.ground(event, THICK + 0.5);
    if (copy < 0 || !at) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.canvas.style.cursor = 'grabbing';
    this.lifted = this.lifted.filter((piece) => piece.copy !== copy);
    this.lifted.push({ copy, x: 0, y: 0, z: 0, held: true });
    this.grip = { x: at.x, y: at.y };
    this.wake();
  }

  private drop() {
    this.lifted.forEach((piece) => (piece.held = false));
    this.grip = undefined;
    this.canvas.style.cursor = this.hover >= 0 ? 'grab' : '';
    this.wake();
  }

  private remove(laid: Laid) {
    for (const { mesh } of laid.batches) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    laid.materials.forEach((material) => material.dispose());
  }

  private wake() {
    if (!this.asleep) return;
    this.asleep = false;
    this.last = performance.now();
    requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number) {
    const passed = Math.min(50, Math.max(0, now - this.last));
    this.last = now;
    const near = (from: number, to: number, speed: number) => {
      const next = to + (from - to) * Math.exp(-passed / speed);
      return Math.abs(next - to) < 1e-3 ? to : next;
    };
    let busy = false;
    const fit = near(this.fit, this.wantedFit, 70);
    busy ||= this.fit !== this.wantedFit;
    if (fit !== this.fit) {
      this.fit = fit;
      this.laid.forEach((laid) => {
        laid.materials.forEach((material, i) => lookFrom(material, laid.layout.pieces[i], fit));
        for (const { piece, mirrored, mesh, wood } of laid.batches) {
          buildSolid(between(laid.layout.pieces[piece], fit), mirrored, mesh.geometry).setAttribute('aWood', wood);
        }
      });
    }
    this.lean.x = near(this.lean.x, this.wantedLean.x, 220);
    this.lean.y = near(this.lean.y, this.wantedLean.y, 220);
    busy ||= !this.lean.equals(this.wantedLean);
    if (this.hover >= 0 && !this.glow.has(this.hover)) this.glow.set(this.hover, 0);
    for (const [copy, value] of this.glow) {
      const next = near(value, copy === this.hover ? 1 : 0, 90);
      busy ||= next !== value || (copy === this.hover && next !== 1);
      if (next === 0) this.glow.delete(copy);
      else this.glow.set(copy, next);
    }
    for (const piece of this.lifted) {
      piece.z = near(piece.z, piece.held ? 0.5 : Math.min(0.5, Math.hypot(piece.x, piece.y) * 2), piece.held ? 70 : 60);
      if (!piece.held) {
        piece.x = near(piece.x, 0, 110);
        piece.y = near(piece.y, 0, 110);
      }
      busy = true;
    }
    this.lifted = this.lifted.filter((piece) => piece.held || piece.z > 0);
    this.laid = this.laid.filter((laid) => {
      const state = this.settle(laid, now);
      busy ||= state !== 'still';
      if (state === 'gone') this.remove(laid);
      return state !== 'gone';
    });
    this.aim();
    this.renderer.render(this.scene, this.camera);
    if (busy) requestAnimationFrame((next) => this.frame(next));
    else this.asleep = true;
  }

  /** Puts every copy where it belongs at this moment. */
  private settle(laid: Laid, now: number): 'moving' | 'still' | 'gone' {
    const [matrix, spin, at, size] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
    const up = new Vector3(0, 0, 1);
    const wobble = new Quaternion();
    const current = laid === this.laid.at(-1);
    // Bare silhouettes may overlap a little, so they do not lie at the same height.
    const loose = 1 - this.fit;
    let state: 'moving' | 'still' | 'gone' = laid.left === undefined ? 'still' : 'gone';
    for (const { piece, copies, mesh, wood } of laid.batches) {
      copies.forEach((index, slot) => {
        const copy = laid.layout.copies[index];
        const away = Math.hypot(...laid.centres[index]);
        const since = now - laid.born - away * WAVE - random(index + piece * 7) * 90;
        const [height, sway] = fallen(since);
        if (since < 900) state = 'moving';
        let scale = since < 0 ? 0 : 1;
        if (laid.left !== undefined) {
          const gone = Math.min(1, Math.max(0, (now - laid.left - away * WAVE * 0.8) / 220));
          scale *= 1 - gone * gone;
          if (gone < 1) state = 'moving';
        }
        const id = index * laid.layout.pieces.length + piece;
        const glow = current ? (this.glow.get(id) ?? 0) : 0;
        const lift = current ? this.lifted.find((other) => other.copy === id) : undefined;
        spin.setFromAxisAngle(up, copy.angle);
        const side = random(index + 9) * Math.PI * 2;
        wobble.setFromAxisAngle(new Vector3(Math.cos(side), Math.sin(side), 0), sway * 0.5);
        spin.premultiply(wobble);
        at.set(
          copy.x + (lift?.x ?? 0),
          copy.y + (lift?.y ?? 0),
          height + glow * 0.045 + loose * (piece * 0.012 + copy.colour * 0.008) + (lift?.z ?? 0),
        );
        size.setScalar(Math.max(scale, 1e-4));
        if (scale < 1) {
          // Shrinks towards the middle of the piece, not towards the origin of its coordinates.
          const [x, y] = middleOf(laid.layout, piece, copy);
          at.x += x * (1 - scale);
          at.y += y * (1 - scale);
        }
        mesh.setMatrixAt(slot, matrix.compose(at, spin, size));
        wood.setW(slot, glow);
      });
      mesh.instanceMatrix.needsUpdate = true;
      wood.needsUpdate = true;
    }
    return state;
  }
}

/** Puts the eyes where they belong while the outline is on its way. */
function lookFrom(material: WoodMaterial, { eyes }: Piece, fit: number) {
  material.shared.uEyes.value.forEach((eye, i) => {
    if (eyes.length < 5 * (i + 1)) return;
    const [x, y, toX, toY, size] = eyes.subarray(5 * i);
    eye.set(x + (toX - x) * fit, y + (toY - y) * fit, size);
  });
}

/** Height above the floor and sway of a piece, some milliseconds after it was let go. */
function fallen(since: number): [height: number, sway: number] {
  if (since < 0) return [FALL, 0];
  const falling = 330;
  if (since < falling) {
    const part = since / falling;
    return [FALL * (1 - part * part), (1 - part) * 0.9];
  }
  const after = (since - falling) / 1000;
  const bounce = Math.exp(-after * 11);
  return [Math.abs(Math.sin(after * 17)) * 0.1 * bounce, Math.sin(after * 26) * 0.05 * bounce];
}

const middles = new WeakMap<Layout, [number, number][]>();

/** The middle of a piece of this copy, counted from the place of the copy. */
function middleOf(layout: Layout, piece: number, copy: Copy): [number, number] {
  let found = middles.get(layout);
  if (!found) middles.set(layout, (found = layout.pieces.map((one) => middle(one.outline))));
  const [x, y] = found[piece];
  const [cos, sin, flipped] = [Math.cos(copy.angle), Math.sin(copy.angle), copy.mirrored ? -y : y];
  return [cos * x - sin * flipped, sin * x + cos * flipped];
}
