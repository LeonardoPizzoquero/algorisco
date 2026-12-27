import { CanvasTexture, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

/** Enamel of old toys. */
export const ENAMEL = ['#d42a1e', '#1f6fb5', '#f7f1e1', '#23905a', '#e8622a', '#7d3a8c', '#15a0a8', '#e23d6d'];
/** The bars of a toy xylophone, from the longest to the shortest. */
export const BARS = ['#d42a1e', '#ee7722', '#f5c518', '#4bab3f', '#1b9fc4', '#3654b0', '#8a3c98', '#e0457b'];
export const WALL = '#f3b61f';

type Drawing = CanvasRenderingContext2D;

export function drawn(wide: number, high: number, draw: (pen: Drawing) => void, repeat = false): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('no canvas');
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** A number from 0 to 1 that is always the same for the same place. */
export function chance(at: number): number {
  const value = Math.sin(at * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export const enamel = (colour: string) =>
  new MeshPhysicalMaterial({ color: colour, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.18 });

export const metal = (colour: string, roughness = 0.3) =>
  new MeshStandardMaterial({ color: colour, metalness: 1, roughness });

/** Boards cut along the grain. */
export function grain(light: string, dark: string, seed: number): CanvasTexture {
  return drawn(
    512,
    256,
    (pen) => {
      pen.fillStyle = light;
      pen.fillRect(0, 0, 512, 256);
      pen.strokeStyle = dark;
      for (let i = 0; i < 130; i++) {
        const y = chance(seed + i) * 256;
        pen.globalAlpha = 0.05 + 0.2 * chance(seed + i * 3.7);
        pen.lineWidth = 0.6 + 2.6 * chance(seed + i * 9.1);
        pen.beginPath();
        // The two ends meet, so that the drawing can repeat.
        const bend = (chance(seed + i * 5.3) - 0.5) * 26;
        pen.moveTo(0, y);
        pen.bezierCurveTo(170, y + bend, 340, y + bend, 512, y);
        pen.stroke();
      }
      pen.globalAlpha = 0.35;
      for (let i = 0; i < 260; i++) {
        const x = chance(seed + i * 1.9) * 512;
        pen.lineWidth = 0.7;
        pen.beginPath();
        pen.moveTo(x, chance(seed + i * 4.4) * 256);
        pen.lineTo(x + 5 + 14 * chance(seed + i), chance(seed + i * 4.4) * 256);
        pen.stroke();
      }
    },
    true,
  );
}

/** The wall: painted hardboard with holes, one in each unit. */
export function pegboard(): CanvasTexture {
  return drawn(
    512,
    512,
    (pen) => {
      pen.fillStyle = WALL;
      pen.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) {
        pen.globalAlpha = 0.05;
        pen.fillStyle = chance(i) > 0.5 ? '#ffffff' : '#a86400';
        pen.beginPath();
        pen.arc(chance(i * 1.7) * 512, chance(i * 2.9) * 512, 1 + 5 * chance(i * 3.1), 0, 7);
        pen.fill();
      }
      pen.globalAlpha = 1;
      for (let i = 0; i < 16; i++) {
        const [x, y] = [64 + 128 * (i % 4), 64 + 128 * Math.floor(i / 4)];
        const hole = pen.createLinearGradient(x, y - 11, x, y + 11);
        hole.addColorStop(0, '#2a1700');
        hole.addColorStop(1, '#6a3f00');
        pen.fillStyle = '#ffd566';
        pen.beginPath();
        pen.arc(x + 0.8, y + 2.4, 11.5, 0, 7);
        pen.fill();
        pen.fillStyle = hole;
        pen.beginPath();
        pen.arc(x, y, 11, 0, 7);
        pen.fill();
      }
    },
    true,
  );
}

/** The top of a ruler: a line for each tenth, and a number for each unit. */
export function ruler(long: number): CanvasTexture {
  const unit = 128;
  return drawn(Math.min(4096, Math.ceil(long * unit)), 128, (pen) => {
    const scale = pen.canvas.width / long;
    const wood = pen.createLinearGradient(0, 0, 0, 128);
    wood.addColorStop(0, '#f3cd7a');
    wood.addColorStop(1, '#e2ad4e');
    pen.fillStyle = wood;
    pen.fillRect(0, 0, pen.canvas.width, 128);
    pen.fillStyle = pen.strokeStyle = '#3a1d08';
    pen.lineWidth = 3;
    for (let i = 0; i <= long * 10; i++) {
      const x = (i / 10) * scale;
      pen.beginPath();
      pen.moveTo(x, 128);
      pen.lineTo(x, 128 - (i % 10 === 0 ? 56 : i % 5 === 0 ? 42 : 27));
      pen.stroke();
    }
    pen.font = '700 44px "Cabin Variable", sans-serif';
    for (let i = 1; i < long; i++) pen.fillText(String(i), i * scale + 6, 62);
  });
}

/** The six dots or fewer of half of a domino, twice. */
export function pips(paint: string, seed: number): CanvasTexture {
  const DOTS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  return drawn(96, 192, (pen) => {
    pen.fillStyle = paint;
    pen.fillRect(0, 0, 96, 192);
    pen.fillStyle = paint === ENAMEL[2] ? '#221a14' : '#fff8e6';
    pen.fillRect(12, 94, 72, 4);
    for (const half of [0, 1]) {
      for (const dot of DOTS[Math.floor(chance(seed + half * 7) * 6)]) {
        pen.beginPath();
        pen.arc(24 + 24 * (dot % 3), 22 + 25 * Math.floor(dot / 3) + 98 * half, 9, 0, 7);
        pen.fill();
      }
    }
  });
}
