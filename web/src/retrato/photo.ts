/** Photos are read at this size, in pixels on the longer side. */
const SIZE = 900;

export interface Photo {
  /** From 0 (black) to 255 (white), row by row. */
  grey: Uint8Array;
  wide: number;
}

/** The light of each pixel. Clear pixels are white, like the paper. */
export function greyOf(pixels: Uint8ClampedArray): Uint8Array {
  return Uint8Array.from({ length: pixels.length / 4 }, (_, i) => {
    const [red, green, blue, solid] = pixels.subarray(4 * i, 4 * i + 4);
    const light = 0.299 * red + 0.587 * green + 0.114 * blue;
    return Math.round(255 + ((light - 255) * solid) / 255);
  });
}

export async function readPhoto(file: Blob): Promise<Photo> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, SIZE / Math.max(image.width, image.height));
  const [wide, high] = [image.width, image.height].map((side) => Math.max(1, Math.round(side * scale)));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no canvas');
  context.drawImage(image, 0, 0, wide, high);
  return { grey: greyOf(context.getImageData(0, 0, wide, high).data), wide };
}
