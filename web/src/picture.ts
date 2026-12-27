/** Pictures are read at this size, in pixels on the longer side. */
const SIZE = 420;

/**
 * Which pixels belong to the subject: the solid ones when the picture has a clear background, or
 * else the ones that differ from its border.
 */
export function subject(pixels: Uint8ClampedArray, wide: number): Uint8Array {
  const count = pixels.length / 4;
  const high = count / wide;
  const cells = new Uint8Array(count);
  let clear = 0;
  for (let i = 0; i < count; i++) if (pixels[4 * i + 3] < 100) clear++;
  if (clear > count * 0.02) return cells.map((_, i) => (pixels[4 * i + 3] >= 100 ? 1 : 0));
  const border: number[] = [];
  for (let x = 0; x < wide; x++) border.push(x, (high - 1) * wide + x);
  for (let y = 0; y < high; y++) border.push(y * wide, y * wide + wide - 1);
  const back = [0, 1, 2].map((channel) => {
    const values = border.map((i) => pixels[4 * i + channel]).sort((a, b) => a - b);
    return values[values.length >> 1];
  });
  const away = Float32Array.from({ length: count }, (_, i) =>
    Math.hypot(pixels[4 * i] - back[0], pixels[4 * i + 1] - back[1], pixels[4 * i + 2] - back[2]),
  );
  const limit = split(away);
  return cells.map((_, i) => (away[i] > limit ? 1 : 0));
}

/** The value that best splits the numbers into two groups (Otsu's method). */
function split(values: Float32Array): number {
  const most = Math.max(
    1,
    values.reduce((a, b) => Math.max(a, b), 0),
  );
  const bins = new Float64Array(128);
  values.forEach((value) => bins[Math.min(127, Math.floor((value / most) * 128))]++);
  const whole = bins.reduce((sum, many, i) => sum + many * i, 0);
  let [best, limit, below, sum] = [-1, 0, 0, 0];
  for (let i = 0; i < 128; i++) {
    below += bins[i];
    sum += bins[i] * i;
    const above = values.length - below;
    if (below === 0 || above === 0) continue;
    const spread = below * above * (sum / below - (whole - sum) / above) ** 2;
    if (spread > best) [best, limit] = [spread, i];
  }
  return ((limit + 1) / 128) * most;
}

export async function readPicture(file: Blob): Promise<{ cells: Uint8Array; wide: number }> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, SIZE / Math.max(image.width, image.height));
  const [wide, high] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('no canvas');
  pen.drawImage(image, 0, 0, wide, high);
  return { cells: subject(pen.getImageData(0, 0, wide, high).data, wide), wide };
}
