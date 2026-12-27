/** A book on the shelf. The words are in public/retrato/livros. */
export interface Volume {
  id: string;
  title: string;
  author: string;
  /** Cloth of the cover, and the ink of the title on it. */
  cloth: string;
  ink: string;
}

export const VOLUMES: Volume[] = [
  { id: 'dom-casmurro', title: 'Dom Casmurro', author: 'Machado de Assis', cloth: '#1d4d43', ink: '#f3d98b' },
  { id: 'bras-cubas', title: 'Brás Cubas', author: 'Machado de Assis', cloth: '#2b2a33', ink: '#e7e2d6' },
  { id: 'iracema', title: 'Iracema', author: 'José de Alencar', cloth: '#e7b43a', ink: '#3a2410' },
  { id: 'lusiadas', title: 'Os Lusíadas', author: 'Luís de Camões', cloth: '#234a8c', ink: '#f6efe0' },
  { id: 'alice', title: 'Alice in Wonderland', author: 'Lewis Carroll', cloth: '#f2f0e8', ink: '#b3221c' },
  { id: 'sherlock', title: 'Sherlock Holmes', author: 'Arthur Conan Doyle', cloth: '#7a4a2a', ink: '#f7e3b5' },
  { id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', cloth: '#5d7f4f', ink: '#10160c' },
];

export const PHOTOS = [
  { id: 'machado', name: 'Machado de Assis', book: 'dom-casmurro' },
  { id: 'chiquinha', name: 'Chiquinha Gonzaga', book: 'iracema' },
  { id: 'santos-dumont', name: 'Santos Dumont', book: 'bras-cubas' },
  { id: 'mona-lisa', name: 'Mona Lisa', book: 'lusiadas' },
];

/** Every character of ASCII that leaves ink, for the sheets without words. */
export const ASCII = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join('');

/** The different letters of a text, in lower case, and the hyphen. */
export function lettersOf(text: string): string {
  const letters = new Set(text.toLowerCase().match(/\p{L}/gu) ?? []);
  return [...letters].sort().join('') + '-';
}

export function differentWords(text: string): number {
  return new Set(text.toLowerCase().match(/\p{L}+(?:-\p{L}+)*/gu) ?? []).size;
}
