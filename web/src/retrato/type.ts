/** The face of the machine: Courier Prime, whose letters are 0.6 of its size wide. */
const FACE = '"Courier Prime"';
const WIDTH = 0.6;
/** Height of a line and place of its baseline, in widths of a letter. */
export const LINE = 1.62;
const BASE = 1.27;
/** Letters of blank paper around the text. */
const MARGIN = 5;
export const PAPER = '#fbfaf3';

export const RIBBONS = { black: '#201d2b', red: '#b01a16', blue: '#1b3f9c' };
export type Ribbon = keyof typeof RIBBONS;

export async function loadFace(letters: string) {
  await document.fonts.load(`40px ${FACE}`, letters);
}

function pen(wide: number, high: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no canvas');
  return context;
}

function write(context: CanvasRenderingContext2D, letter: string, wide: number, x: number, y: number) {
  context.font = `${wide / WIDTH}px ${FACE}`;
  context.fillText(letter, x, y + BASE * wide);
}

/** Small pictures of the letters, for the engine to compare with the photo. */
export function picturesOf(letters: string, wide: number) {
  const high = Math.round(wide * LINE);
  const all = [...letters];
  const pictures = new Uint8Array(wide * high * all.length);
  const context = pen(wide, high);
  all.forEach((letter, i) => {
    context.clearRect(0, 0, wide, high);
    write(context, letter, wide, 0, 0);
    const { data } = context.getImageData(0, 0, wide, high);
    for (let j = 0; j < wide * high; j++) pictures[i * wide * high + j] = data[4 * j + 3];
  });
  return { wide, high, pictures };
}

/** The paper: letters are struck on it one by one. */
export class Paper {
  readonly canvas = document.createElement('canvas');
  /** Width of a letter and height of a line, in pixels of the canvas. */
  readonly cell: number;
  readonly line: number;
  private readonly context: CanvasRenderingContext2D;
  private readonly stamps = new Map<string, HTMLCanvasElement>();
  private readonly offsets: Float32Array;

  readonly columns: number;
  readonly rows: number;

  constructor(columns: number, rows: number, offsets: Float32Array) {
    this.columns = columns;
    this.rows = rows;
    this.offsets = offsets;
    this.cell = Math.max(10, Math.min(18, Math.round(2000 / columns)));
    this.line = this.cell * LINE;
    this.canvas.width = Math.round((columns + 2 * MARGIN) * this.cell);
    this.canvas.height = Math.round(rows * this.line + 2 * MARGIN * this.cell);
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    this.context = context;
    context.fillStyle = PAPER;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** A blank sheet of the same size. */
  clean(): Paper {
    return new Paper(this.columns, this.rows, this.offsets);
  }

  /** The part of the paper that is out of the machine when this line is being typed. */
  outside(row: number): number {
    return Math.min(1, (MARGIN * this.cell + (row + 1) * this.line) / this.canvas.height);
  }

  private stamp(letter: string, ribbon: Ribbon): HTMLCanvasElement {
    const key = ribbon + letter;
    let stamp = this.stamps.get(key);
    if (!stamp) {
      const context = pen(this.cell * 2, Math.ceil(this.line) + this.cell);
      context.fillStyle = RIBBONS[ribbon];
      write(context, letter, this.cell, this.cell / 2, 0);
      stamp = context.canvas;
      this.stamps.set(key, stamp);
    }
    return stamp;
  }

  strike(row: number, column: number, letter: string, strikes: number, ribbon: Ribbon) {
    const stamp = this.stamp(letter, ribbon);
    // No two strikes of a real machine leave the same ink in the same place.
    const loose = () => (Math.random() - 0.5) * 0.05 * this.cell;
    for (let i = 0; i < strikes; i++) {
      this.context.globalAlpha = 0.8 + Math.random() * 0.2;
      this.context.drawImage(
        stamp,
        (MARGIN + column - 0.5 + this.offsets[2 * i]) * this.cell + loose(),
        MARGIN * this.cell + row * this.line + this.offsets[2 * i + 1] * this.cell + loose(),
      );
    }
    this.context.globalAlpha = 1;
  }
}
