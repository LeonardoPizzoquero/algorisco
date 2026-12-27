import data from './animals.json';
import type { Language } from '../shared/language.ts';
import type { Drawing } from './worker.ts';

export interface Animal extends Drawing {
  id: string;
  name: Record<Language, string>;
  latin: string;
  /** Who drew it, when that is known. */
  by: string | null;
  /** Its number at PhyloPic. */
  source: string;
}

const thousandths = (numbers: number[]) => Float32Array.from(numbers, (n) => n / 1000);

/** How a shape is written in the data files: thousandths, and the same name twice where only the Latin one is used. */
interface Written {
  id: string;
  pt: string;
  en: string;
  latin: string;
  by: string | null;
  source: string;
  eyes: number[];
  points: number[];
}

export function shapeOf({ id, pt, en, latin, by, source, eyes, points }: Written): Animal {
  return { id, name: { pt, en }, latin, by, source, eyes: thousandths(eyes), points: thousandths(points) };
}

export const ANIMALS: Animal[] = data.map(shapeOf);

/** An SVG path of an outline. y points up in the outline and down in the path. */
export function pathOf(points: Float32Array, scale = 1, x = 0, y = 0): string {
  let path = '';
  for (let i = 0; i < points.length; i += 2) {
    path += `${i ? 'L' : 'M'}${(x + points[i] * scale).toFixed(2)} ${(y - points[i + 1] * scale).toFixed(2)}`;
  }
  return `${path}Z`;
}

export function boundsOf(points: Float32Array) {
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    left = Math.min(left, points[i]);
    right = Math.max(right, points[i]);
    low = Math.min(low, points[i + 1]);
    high = Math.max(high, points[i + 1]);
  }
  return { left, right, low, high };
}
