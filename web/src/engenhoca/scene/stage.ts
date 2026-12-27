import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DROP, HIGH, type Film, type Rain, type Sound, WIDE } from '../film.ts';
import { Ending } from './ending.ts';
import { Marbles, type Picture } from './marbles.ts';
import { pegboard, WALL } from './paint.ts';
import { tools } from './tools.ts';
import { box, brass, iron, paints, pin, toy, trayBack, WALL_AT } from './toys.ts';

const VIEW = 26;
/** Frames in a second of the film. */
const PACE = 60;
/** Seconds from the trapdoor to the fall, and from the lever to the rain. */
const HOLD = 0.12;
const LEVER = 0.12;

/** Boards, which look the same after half a turn, but for what holds them. */
const FLAT = ['ruler', 'shelf', 'bar'];

export interface Listener {
  /** The ball hits something. */
  sound(sound: Sound): void;
  /** The marbles start to fall, for this many seconds. */
  rain(seconds: number): void;
  /** The picture is ready. */
  end(): void;
}

/** What the camera looks at, and how much of the scene has to fit. */
interface Shot {
  x: number;
  y: number;
  wide: number;
  high: number;
}

/** The wall with the machine, and the camera that follows the ball. */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(VIEW, 1, 1, 200);
  private readonly light = new DirectionalLight('#fff0d8', 2.5);
  private readonly canvas: HTMLCanvasElement;
  private readonly listener: Listener;
  private readonly wall: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private machine: Group | undefined;
  private bodies = new Map<number, Group>();
  private film: Film | undefined;
  private ending: Ending | undefined;
  private marbles: Marbles | undefined;
  private trap = new Group();
  private picture: Picture | undefined;
  private message = '';
  /** Seconds since the start of the machine. */
  private time = 0;
  private running = false;
  private rained = false;
  private heard = 0;
  private last = 0;
  private awake = false;
  private at: Shot = { x: 0, y: -2.5, wide: 10, high: 13 };
  /** The part of the window that is under the panel, in pixels. */
  private inset = { left: 0, bottom: 0 };
  tankTitle = '';

  constructor(canvas: HTMLCanvasElement, listener: Listener) {
    this.canvas = canvas;
    this.listener = listener;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    maker.dispose();
    this.scene.background = new Color(WALL);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.radius = 5;
    this.light.shadow.normalBias = 0.03;
    this.light.shadow.camera.near = 1;
    this.light.shadow.camera.far = 60;
    this.scene.add(this.light, this.light.target, new HemisphereLight('#fff6e0', '#d99a2b', 0.5));
    const texture = pegboard();
    texture.repeat.set(20, 40);
    this.wall = new Mesh(
      new PlaneGeometry(80, 160),
      new MeshStandardMaterial({ map: texture, roughness: 0.55, envMapIntensity: 0.6 }),
    );
    this.wall.position.set(0, -40, WALL_AT);
    this.wall.receiveShadow = true;
    this.scene.add(this.wall);
    this.trap.add(box(1.05, 0.09, 0.8, paints[0], 0.52, 0), pin(0.07, WALL_AT, 0.5, brass));
    this.trap.position.set(-0.52, -0.33, 0);
    const post = box(0.12, 1.1, 0.8, paints[0], 0.62, 0.05);
    this.scene.add(tools());
    this.scene.add(this.trap, post, pin(0.05, WALL_AT, 0.45, iron, 0.62, 0.3));
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  /** Builds the machine of a film, and waits at its start. */
  load(film: Film) {
    this.film = film;
    if (this.machine) {
      this.scene.remove(this.machine);
      this.machine.traverse((thing) => {
        if (thing instanceof Mesh) thing.geometry.dispose();
      });
    }
    this.machine = new Group();
    this.bodies.clear();
    for (const part of film.parts) {
      let body = this.bodies.get(part.body);
      if (!body) {
        body = new Group();
        const [x, y, turn] = film.start.subarray(part.body * 3, part.body * 3 + 3);
        body.position.set(x, y, 0);
        body.rotation.z = turn;
        this.bodies.set(part.body, body);
        this.machine.add(body);
      }
      const thing = toy(part);
      thing.position.set(part.x, part.y, 0);
      // A board that goes to the left would be upside down.
      const turned = Math.cos(film.start[part.body * 3 + 2] + part.turn) < -0.01 && FLAT.includes(part.look);
      thing.rotation.z = part.turn + (turned ? Math.PI : 0);
      body.add(thing);
    }
    const back = trayBack(film.parts, film.start);
    if (back) this.machine.add(back);
    this.ending = new Ending(film.side, this.tankTitle);
    this.ending.group.position.y = film.floor;
    this.ending.write(this.message);
    this.machine.add(this.ending.group);
    this.scene.add(this.machine);
    this.marbles?.dispose();
    if (this.marbles) this.scene.remove(this.marbles.mesh);
    this.marbles = undefined;
    this.rewind();
  }

  /** Fills the tank. */
  pour(rain: Rain) {
    if (!this.film || rain.seed !== this.film.seed) return;
    this.marbles = new Marbles(rain, this.canvas.clientWidth > 860);
    this.marbles.mesh.position.set(-WIDE / 2, this.film.floor - DROP, 0);
    if (this.picture) this.marbles.paint(this.picture);
    this.scene.add(this.marbles.mesh);
    this.wake();
  }

  /** Chooses what the marbles show and what the plaque says. */
  show(picture: Picture, message: string) {
    this.picture = picture;
    this.message = message;
    this.marbles?.paint(picture);
    this.ending?.write(message);
    this.wake();
  }

  rewind() {
    this.time = 0;
    this.heard = 0;
    this.running = this.rained = false;
    this.pose(0);
    this.at = this.shot();
    this.wake();
  }

  play() {
    if (!this.film) return;
    if (this.time > 0) this.rewind();
    this.running = true;
    this.wake();
  }

  /** Goes to the moment before the lever, or to the end when it is already there. */
  skip() {
    if (!this.film) return;
    const lever = this.film.leader.length / PACE - 1.2;
    if (this.time < lever) this.seek(lever);
  }

  seek(seconds: number) {
    this.time = seconds;
    this.heard = this.film?.sounds.findIndex(({ frame }) => frame > seconds * PACE) ?? 0;
    if (this.heard < 0) this.heard = Infinity;
    this.pose(seconds);
    this.at = this.shot();
    this.wake();
  }

  margin(left: number, bottom: number) {
    this.inset = { left, bottom };
    this.resize();
  }

  private get opened(): number {
    return (this.film?.leader.length ?? 0) / PACE;
  }

  /** Puts every body where it is at this time. */
  private pose(time: number) {
    const { film } = this;
    if (!film) return;
    const count = film.moving.length;
    const last = film.leader.length - 1;
    const at = Math.min(last, Math.max(0, time - HOLD) * PACE);
    const frame = Math.min(last - 1, Math.floor(at));
    const part = at - frame;
    film.moving.forEach((body, i) => {
      const here = (frame * count + i) * 3;
      const next = here + count * 3;
      const group = this.bodies.get(body);
      if (!group) return;
      const [x, y, turn] = [film.film[here], film.film[here + 1], film.film[here + 2]];
      // The short way around.
      const turned = Math.atan2(Math.sin(film.film[next + 2] - turn), Math.cos(film.film[next + 2] - turn));
      group.position.set(x + (film.film[next] - x) * part, y + (film.film[next + 1] - y) * part, 0);
      group.rotation.z = turn + turned * part;
    });
    this.trap.rotation.z = time > 0 ? -Math.min(1.45, (time / HOLD) * 1.45) : 0;
    const lever = this.bodies.get(film.lever);
    if (lever) {
      // The film ends when the lever opens the tank; it goes on a little more.
      const after = Math.min(1, Math.max(0, time - HOLD - this.opened) / 0.12);
      lever.rotation.z -= film.side * 0.16 * after;
      this.ending?.open(lever.rotation.z, film.start[film.lever * 3 + 2]);
    }
    this.marbles?.show(time - HOLD - this.opened - LEVER);
  }

  /** What the camera should look at now. */
  private shot(): Shot {
    const { film } = this;
    if (!film) return this.at;
    const time = this.time - HOLD;
    if (time >= this.opened) {
      const rain = time - this.opened - LEVER;
      const fall = Math.min(1, Math.max(0, rain / 2.6));
      const soft = fall * fall * (3 - 2 * fall);
      const end = film.floor - DROP + HIGH / 2 - 1.1;
      return { x: 0, y: film.floor - 3 + (end - film.floor + 3) * soft, wide: 15.6, high: 14 + 7.6 * soft };
    }
    const leader = film.leader[Math.max(0, Math.floor(time * PACE))];
    const { x, y } = this.bodies.get(leader)!.position;
    // Beside the tank, show the window with the marbles too.
    const beside = y < film.floor + 19 ? 1 : 0;
    return {
      x: beside ? film.side * 5.2 : x * 0.75,
      y: y - 1.7,
      wide: beside ? 9.6 : 9.4,
      high: 12.4,
    };
  }

  private frame = (now: number) => {
    if (!this.awake) return;
    const step = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.running) this.advance(step);
    const shot = this.shot();
    const follow = 1 - Math.exp(-step * (this.running && this.time - HOLD < this.opened ? 5.5 : 2.6));
    let moved = 0;
    for (const key of ['x', 'y', 'wide', 'high'] as const) {
      const change = (shot[key] - this.at[key]) * follow;
      this.at[key] += change;
      moved += Math.abs(change);
    }
    this.draw();
    if (this.running || moved > 1e-3) requestAnimationFrame(this.frame);
    else this.awake = false;
  };

  private advance(step: number) {
    const { film } = this;
    if (!film) return;
    const lever = HOLD + this.opened;
    this.time += step;
    // The marbles may not be ready on a slow device.
    if (!this.marbles) this.time = Math.min(this.time, lever - 0.01);
    while (this.heard < film.sounds.length && film.sounds[this.heard].frame <= (this.time - HOLD) * PACE) {
      this.listener.sound(film.sounds[this.heard++]);
    }
    if (this.marbles && this.time > lever + LEVER) {
      if (!this.rained) {
        this.rained = true;
        this.listener.rain(this.marbles.seconds);
      }
      if (this.time > lever + LEVER + this.marbles.seconds) {
        this.running = false;
        this.listener.end();
      }
    }
    this.pose(this.time);
  }

  private wake() {
    if (this.awake) return;
    this.awake = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private resize() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide || !high) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(wide, high, false);
    this.wake();
  }

  draw() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    const { left, bottom } = this.inset;
    const [free, tall] = [wide - left, high - bottom];
    const { camera, at } = this;
    camera.aspect = wide / high;
    camera.setViewOffset(wide, high, -left / 2, bottom / 2, wide, high);
    const half = Math.tan((VIEW * Math.PI) / 360);
    // How far it has to be for the shot to fit in the free part of the window.
    const away = Math.max((at.high / 2 / half) * (high / tall), (at.wide / 2 / half / camera.aspect) * (wide / free));
    const lean = new Vector3(0.05 - at.x * 0.012, 0.17, 1).normalize();
    camera.position.set(at.x + lean.x * away, at.y + lean.y * away, lean.z * away);
    camera.lookAt(at.x, at.y, 0);
    camera.updateProjectionMatrix();
    const reach = Math.max(at.high, at.wide * 1.2) * 0.75 + 2;
    const view = this.light.shadow.camera;
    [view.left, view.right, view.top, view.bottom] = [-reach, reach, reach, -reach];
    view.updateProjectionMatrix();
    this.light.target.position.set(at.x, at.y, 0);
    this.light.position.set(at.x - 9, at.y + 13, 20);
    this.renderer.render(this.scene, camera);
  }
}
