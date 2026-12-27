import { Color, DynamicDrawUsage, InstancedMesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { HIGH, WIDE, type Rain } from '../film.ts';

/** Gives the colour of the picture at a place: from the left and from the top, both from 0 to 1. */
export type Picture = (x: number, y: number) => [number, number, number];

/** The marbles. They fall first, and only then is it known which part of the picture each one shows. */
export class Marbles {
  readonly mesh: InstancedMesh;
  readonly seconds: number;
  private readonly rain: Rain;
  private readonly frames: number;
  private shown = -1;

  constructor(rain: Rain, fine: boolean) {
    this.rain = rain;
    const count = rain.radii.length;
    this.frames = rain.film.length / count / 2;
    this.seconds = (this.frames - 1) / 30;
    const material = new MeshStandardMaterial({ roughness: 0.22, metalness: 0, envMapIntensity: 1.5 });
    this.mesh = new InstancedMesh(new SphereGeometry(1, fine ? 14 : 9, fine ? 10 : 6), material, count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    const matrix = this.mesh.instanceMatrix.array;
    for (let i = 0; i < count; i++) {
      const size = rain.radii[i] * 1.03;
      matrix[i * 16] = matrix[i * 16 + 5] = matrix[i * 16 + 10] = size;
      matrix[i * 16 + 15] = 1;
      // Not all at the same depth, as in a real box.
      matrix[i * 16 + 14] = 0.05 * Math.sin(i * 12.9);
      this.mesh.setColorAt(i, new Color('#9aa3a8'));
    }
    this.show(0);
  }

  paint(picture: Picture) {
    const { film, radii } = this.rain;
    const end = film.length - radii.length * 2;
    const colour = new Color();
    for (let i = 0; i < radii.length; i++) {
      const [x, y] = [film[end + 2 * i] / WIDE, 1 - film[end + 2 * i + 1] / (HIGH - 0.25)];
      const [r, g, b] = picture(x, Math.max(0, y));
      this.mesh.setColorAt(i, colour.setRGB(r / 255, g / 255, b / 255, 'srgb'));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  /** Puts them where they are after this many seconds of rain. */
  show(seconds: number) {
    const { film, radii } = this.rain;
    const at = Math.min(this.frames - 1, Math.max(0, seconds * 30));
    if (at === this.shown) return;
    this.shown = at;
    const frame = Math.min(this.frames - 2, Math.floor(at));
    const part = at - frame;
    const [here, next] = [frame * radii.length * 2, (frame + 1) * radii.length * 2];
    const matrix = this.mesh.instanceMatrix.array;
    for (let i = 0; i < radii.length; i++) {
      const [x, y] = [film[here + 2 * i], film[here + 2 * i + 1]];
      matrix[i * 16 + 12] = x + (film[next + 2 * i] - x) * part;
      matrix[i * 16 + 13] = y + (film[next + 2 * i + 1] - y) * part;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
