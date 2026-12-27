import init, { strikeOffsets, Typewriter } from '../wasm/algorisco_web.js';

export interface Order {
  id: number;
  /** The photo, from 0 (black) to 255 (white), row by row. */
  photo: Uint8Array;
  wide: number;
  columns: number;
  ink: number;
  letters: string;
  /** Pictures of the letters, and the size of each one. */
  face: { wide: number; high: number; pictures: Uint8Array };
  /** Where the words come from. Without it, the letters are loose. */
  text?: string;
}

/** First the size of the sheet, and then its lines in order. */
export type Report =
  | { id: number; kind: 'start'; rows: number; offsets: Float32Array }
  | { id: number; kind: 'line'; row: number; text: string; strikes: Uint8Array };

const ready = init();
let latest = 0;

self.onmessage = async ({ data }: MessageEvent<Order>) => {
  const { id, photo, wide, columns, ink, letters, face, text } = data;
  latest = id;
  await ready;
  const machine = Typewriter.from(letters, face.wide, face.high, face.pictures);
  const sheet = machine?.sheet(photo, wide, columns, ink, text);
  const send = (report: Report) => self.postMessage(report);
  if (sheet) {
    send({ id, kind: 'start', rows: sheet.rows, offsets: strikeOffsets() });
    for (let row = 0; row < sheet.rows; row++) {
      send({ id, kind: 'line', row, text: sheet.line(row), strikes: sheet.strikes() });
      // Lets a newer order in.
      if (row % 4 === 3) await new Promise((next) => setTimeout(next));
      if (latest !== id) break;
    }
    sheet.free();
  }
  machine?.free();
};
