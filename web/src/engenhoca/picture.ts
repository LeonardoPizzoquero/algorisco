import { HIGH, WIDE } from './film.ts';
import type { Picture } from './scene/marbles.ts';

/** A little more than one point for each marble: more would not be seen. */
const ACROSS = 72;
const DOWN = Math.round((ACROSS * HIGH) / WIDE);
/** The height of a line, in sizes of its letters. */
const LINE = 1.12;
/** The most bytes of a photo, so that the link still fits in a message. */
const MOST = 2400;

function sheet(wide: number, high: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('no canvas');
  return { canvas, pen };
}

function read(canvas: HTMLCanvasElement): Picture {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
  return (x, y) => {
    const column = Math.min(width - 1, Math.floor(x * width));
    const row = Math.min(height - 1, Math.floor(y * height));
    const at = (row * width + column) * 4;
    return [data[at], data[at + 1], data[at + 2]];
  };
}

/** Cuts the middle of a photo and makes it small enough for a link. */
export async function shrink(file: Blob): Promise<Uint8Array> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.max(ACROSS / image.width, DOWN / image.height);
  // By halves, or the small picture would be full of noise.
  let { canvas, pen } = sheet(ACROSS * 4, DOWN * 4);
  pen.imageSmoothingQuality = 'high';
  const [wide, high] = [image.width * scale * 4, image.height * scale * 4];
  // Faces are more often above the middle.
  pen.drawImage(image, (canvas.width - wide) / 2, (canvas.height - high) * 0.35, wide, high);
  image.close();
  for (let i = 0; i < 2; i++) {
    const smaller = sheet(canvas.width / 2, canvas.height / 2);
    smaller.pen.imageSmoothingQuality = 'high';
    smaller.pen.drawImage(canvas, 0, 0, canvas.width / 2, canvas.height / 2);
    ({ canvas, pen } = smaller);
  }
  let best: Uint8Array | undefined;
  for (const quality of [0.86, 0.74, 0.62, 0.5, 0.38, 0.25]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality));
    // Some browsers cannot write WebP and give a PNG instead.
    const small =
      blob?.type === 'image/webp'
        ? blob
        : await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (!small) break;
    best = new Uint8Array(await small.arrayBuffer());
    if (best.length <= MOST) break;
  }
  if (!best) throw new Error('no picture');
  return best;
}

/** The picture of a photo that came in a link. */
export async function photoPicture(photo: Uint8Array): Promise<Picture> {
  const image = await createImageBitmap(new Blob([photo as BlobPart]));
  const { canvas, pen } = sheet(image.width, image.height);
  pen.drawImage(image, 0, 0);
  image.close();
  return read(canvas);
}

/** Breaks words into lines so that the letters can be as large as possible. */
export function linesOf(message: string, measure: (line: string) => number, ratio: number): string[] {
  const words = message.trim().split(/\s+/);
  let best = [message];
  let largest = 0;
  // Every way to break up to eight words, or a line for each few words when there are more.
  const ways = words.length <= 9 ? 1 << (words.length - 1) : 0;
  const tries: string[][] = [];
  for (let way = 0; way < ways; way++) {
    const lines = [words[0]];
    for (let i = 1; i < words.length; i++) {
      if (way & (1 << (i - 1))) lines.push(words[i]);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    tries.push(lines);
  }
  for (let most = 1; tries.length === 0 || most <= words.length; most++) {
    if (ways) break;
    const lines: string[] = [];
    for (let i = 0; i < words.length; i += most) lines.push(words.slice(i, i + most).join(' '));
    tries.push(lines);
  }
  for (const lines of tries) {
    const size = Math.min(1 / Math.max(...lines.map(measure)), ratio / (lines.length * LINE));
    if (size > largest) [best, largest] = [lines, size];
  }
  return best;
}

/** The message itself, in large letters, for when there is no photo. */
export async function wordsPicture(message: string): Promise<Picture> {
  const text = message.toUpperCase();
  await document.fonts.load('100px Anton', text);
  const { canvas, pen } = sheet(ACROSS * 4, DOWN * 4);
  const { width, height } = canvas;
  pen.fillStyle = '#1f6fb5';
  pen.fillRect(0, 0, width, height);
  // Rays from below, as on old boxes of toys.
  pen.fillStyle = '#2f8bd6';
  for (let i = 0; i < 9; i++) {
    const [from, to] = [(i / 9) * Math.PI, ((i + 0.5) / 9) * Math.PI];
    pen.beginPath();
    pen.moveTo(width / 2, height * 1.05);
    pen.lineTo(width / 2 + Math.cos(from) * 900, height * 1.05 - Math.sin(from) * 900);
    pen.lineTo(width / 2 + Math.cos(to) * 900, height * 1.05 - Math.sin(to) * 900);
    pen.fill();
  }
  pen.font = '100px Anton';
  const lines = linesOf(text, (line) => pen.measureText(line).width / 100 / (width * 0.89), 0.9 * height);
  const wide = Math.max(...lines.map((line) => pen.measureText(line).width));
  const size = Math.min(((width * 0.89) / wide) * 100, (height * 0.9) / (lines.length * LINE));
  // Taller letters are easier to read when each one is only a few marbles wide.
  const stretch = Math.min(1.45, (height * 0.9) / (lines.length * LINE * size));
  pen.font = `${size}px Anton`;
  pen.letterSpacing = `${size * 0.03}px`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  const colours = ['#ffd21f', '#ffffff', '#ff7a4d'];
  lines.forEach((line, i) => {
    const y = height / 2 + (i - (lines.length - 1) / 2) * size * LINE * stretch;
    pen.setTransform(1, 0, 0, stretch, width / 2, y + size * 0.07 * stretch);
    pen.strokeStyle = '#0d2b4d';
    pen.lineWidth = size * 0.07;
    pen.strokeText(line, 0, 0);
    pen.fillStyle = colours[i % 3];
    pen.fillText(line, 0, 0);
    pen.setTransform(1, 0, 0, 1, 0, 0);
  });
  return read(canvas);
}
