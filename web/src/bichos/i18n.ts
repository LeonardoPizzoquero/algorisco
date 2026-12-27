import type { WoodId } from './floor/wood.ts';

const pt = {
  title: 'Bichos que se encaixam',
  intro:
    'Escolha um bicho na régua. O contorno muda o mínimo possível até as cópias cobrirem o piso sem deixar buraco.',
  choose: 'Escolha o segundo bicho',
  working: 'Cortando a peça…',
  none: 'Essas formas não se encaixaram. Tente outras.',
  alike: '{name}: {percent}% igual à silhueta',
  alikeTwo: '{first} {one}%, {second} {two}% iguais às silhuetas',
  yours: 'Seu desenho',
  one: 'Um bicho',
  two: 'Dois bichos',
  draw: 'Desenhar o meu',
  upload: 'Enviar imagem',
  woods: 'Trocar madeiras',
  download: 'Baixar',
  ranking: 'Ranking',
  silhouette: 'Silhueta',
  fits: 'Encaixe',
  fitLabel: 'Da silhueta à peça que encaixa',
  ruler: 'Bichos',
  before: 'Bichos anteriores',
  after: 'Mais bichos',
  png: 'Imagem',
  pngNote: 'PNG do piso como está na tela',
  svg: 'Corte a laser',
  svgNote: 'SVG com as peças lado a lado, 60 mm cada',
  stl: 'Impressora 3D',
  stlNote: 'STL de uma peça, 60 mm',
  paperTitle: 'Desenhe o contorno sem tirar o lápis do papel',
  erase: 'Apagar',
  cut: 'Cortar e montar',
  close: 'Fechar',
  badImage: 'Não encontrei uma forma nessa imagem. Funciona melhor com um objeto só, em fundo liso.',
  noWebgl: 'Este navegador não conseguiu abrir a cena em 3D.',
  bestTitle: 'Os que melhor se encaixam',
  bestNote: 'Entre {count} silhuetas de animais, plantas e micróbios, só as de contorno recortado.',
  pairsTitle: 'Os melhores pares',
  pairsNote: 'Dois bichos diferentes, um cercando o outro.',
  credits: 'Silhuetas de domínio público do {phylopic}. Desenho de {by}.',
  creditsUnknown: 'Silhuetas de domínio público do {phylopic}. Autor deste desenho não informado.',
  code: 'Código aberto',
  language: 'English',
};

export type Words = typeof pt;

const en: Words = {
  title: 'Animals that interlock',
  intro:
    'Pick an animal on the ruler. Its outline changes as little as possible until the copies cover the floor without a gap.',
  choose: 'Pick the second animal',
  working: 'Cutting the piece…',
  none: 'Those shapes do not fit together. Try others.',
  alike: '{name}: {percent}% like the silhouette',
  alikeTwo: '{first} {one}%, {second} {two}% like the silhouettes',
  yours: 'Your drawing',
  one: 'One animal',
  two: 'Two animals',
  draw: 'Draw my own',
  upload: 'Upload an image',
  woods: 'Change woods',
  download: 'Download',
  ranking: 'Ranking',
  silhouette: 'Silhouette',
  fits: 'Fit',
  fitLabel: 'From the silhouette to the piece that fits',
  ruler: 'Animals',
  before: 'Previous animals',
  after: 'More animals',
  png: 'Picture',
  pngNote: 'PNG of the floor as it is on the screen',
  svg: 'Laser cutting',
  svgNote: 'SVG with the pieces side by side, 60 mm each',
  stl: '3D printing',
  stlNote: 'STL of one piece, 60 mm',
  paperTitle: 'Draw the outline without lifting the pencil',
  erase: 'Erase',
  cut: 'Cut and lay',
  close: 'Close',
  badImage: 'No shape found in that image. A single object on a plain background works best.',
  noWebgl: 'This browser could not open the 3D scene.',
  bestTitle: 'The best fits',
  bestNote: 'Among {count} silhouettes of animals, plants and microbes, only those with a jagged outline.',
  pairsTitle: 'The best pairs',
  pairsNote: 'Two different animals, each surrounded by the other.',
  credits: 'Public domain silhouettes from {phylopic}. This one was drawn by {by}.',
  creditsUnknown: 'Public domain silhouettes from {phylopic}. The author of this one is not known.',
  code: 'Source code',
  language: 'Português',
};

export const WORDS = { pt, en };
export type Language = keyof typeof WORDS;

export const WOOD_NAMES: Record<Language, Record<WoodId, string>> = {
  pt: {
    ivorywood: 'pau-marfim',
    purpleheart: 'roxinho',
    brazilwood: 'pau-brasil',
    imbuia: 'imbuia',
    satinwood: 'pau-amarelo',
    rosewood: 'jacarandá',
    jatoba: 'jatobá',
    peroba: 'peroba-rosa',
  },
  en: {
    ivorywood: 'ivorywood',
    purpleheart: 'purpleheart',
    brazilwood: 'brazilwood',
    imbuia: 'imbuia',
    satinwood: 'Brazilian satinwood',
    rosewood: 'rosewood',
    jatoba: 'jatoba',
    peroba: 'peroba rosa',
  },
};

/** Puts values where the words have {names}. */
export function fill(words: string, values: Record<string, string | number>): string {
  return words.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

const KEY = 'language';

export function chosenLanguage(): Language {
  const asked = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(KEY) ?? navigator.language;
  return asked.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export function rememberLanguage(language: Language) {
  localStorage.setItem(KEY, language);
}
