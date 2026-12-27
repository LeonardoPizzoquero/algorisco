/** What travels in a link: which machine, what it says, and a small photo. Nothing is kept on a server. */
export interface Gift {
  seed: number;
  message: string;
  /** A small picture file, as the browser saved it. */
  photo?: Uint8Array;
}

export const LONGEST = 60;
const VERSION = 1;

const toText = (bytes: Uint8Array) => {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};

const toBytes = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));

/** Packs a gift: version, seed, length of the message, message, photo. */
export function pack({ seed, message, photo }: Gift): string {
  const words = new TextEncoder().encode([...message].slice(0, LONGEST).join(''));
  const bytes = new Uint8Array(6 + words.length + (photo?.length ?? 0));
  bytes[0] = VERSION;
  new DataView(bytes.buffer).setUint32(1, seed);
  bytes[5] = words.length;
  bytes.set(words, 6);
  if (photo) bytes.set(photo, 6 + words.length);
  return toText(bytes);
}

/** Opens a gift, or gives nothing when the link is broken. */
export function unpack(text: string): Gift | undefined {
  try {
    const bytes = toBytes(text);
    if (bytes[0] !== VERSION || bytes.length < 6 + bytes[5]) return undefined;
    const end = 6 + bytes[5];
    return {
      seed: new DataView(bytes.buffer).getUint32(1),
      message: new TextDecoder().decode(bytes.subarray(6, end)),
      photo: bytes.length > end ? bytes.slice(end) : undefined,
    };
  } catch {
    return undefined;
  }
}
