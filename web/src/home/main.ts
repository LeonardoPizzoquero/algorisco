import '@fontsource-variable/gabarito';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import '../shared/tape.css';
import './style.css';
import { chosenLanguage, rememberLanguage } from '../shared/language.ts';
import { countVisits } from '../shared/visits.ts';

const pt = {
  title: 'algorisco: arte feita por algoritmos',
  about: 'Um ateliê de arte feita por algoritmos.',
  animals: 'Bichos que se encaixam',
  animalsNote: 'Uma silhueta vira peça e cobre o piso sem deixar buraco.',
  portrait: 'Retrato datilografado',
  portraitNote: 'Uma foto escrita só com as palavras de um livro.',
  contraption: 'Engenhoca',
  contraptionNote: 'Mande um recado por uma máquina maluca, com a sua foto no final.',
  code: 'Código aberto',
  language: 'English',
};
const WORDS = {
  pt,
  en: {
    title: 'algorisco: art made by algorithms',
    about: 'A studio of art made by algorithms.',
    animals: 'Animals that interlock',
    animalsNote: 'A silhouette becomes a piece and covers the floor without a gap.',
    portrait: 'Typewritten portrait',
    portraitNote: 'A photo written only with the words of a book.',
    contraption: 'Contraption',
    contraptionNote: 'Send a message through a crazy machine, with your photo at the end.',
    code: 'Source code',
    language: 'Português',
  } satisfies typeof pt,
};

let language = chosenLanguage();

function speak() {
  const words = WORDS[language];
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
  document.title = words.title;
  document.querySelectorAll<HTMLElement>('[data-word]').forEach((element) => {
    element.textContent = words[element.dataset.word as keyof typeof pt];
  });
}

document.querySelector('button')!.onclick = () => {
  language = language === 'pt' ? 'en' : 'pt';
  rememberLanguage(language);
  speak();
};
speak();
countVisits();
