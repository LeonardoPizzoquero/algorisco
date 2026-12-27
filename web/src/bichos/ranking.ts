import { ANIMALS, boundsOf, pathOf, shapeOf, type Animal } from './animals.ts';
import { fill, type Language } from '../shared/language.ts';
import type { Words } from './i18n.ts';
import data from './ranking.json';

/** The silhouettes that lost the least on their way to a tile, best first. */
const BEST = data.best.map((one) => ({ animal: shapeOf(one), percent: one.percent }));
const PAIRS = data.pairs.map(({ ids, percent }) => ({
  animals: ids.map((id) => ANIMALS.find((animal) => animal.id === id)!),
  percent,
}));

function picture(animal: Animal): string {
  const { left, right, low, high } = boundsOf(animal.points);
  const scale = Math.min(60 / (right - left), 44 / (high - low));
  const path = pathOf(animal.points, scale, 32 - ((left + right) / 2) * scale, 24 + ((low + high) / 2) * scale);
  return `<svg viewBox="0 0 64 48" aria-hidden="true"><path d="${path}"/></svg>`;
}

/** The list of the best tiles and pairs. A click lays one of them on the floor. */
export class Ranking {
  readonly element = document.createElement('dialog');
  private readonly choose: (animals: Animal[]) => void;

  constructor(choose: (animals: Animal[]) => void) {
    this.choose = choose;
    this.element.className = 'ranking';
    this.element.setAttribute('aria-labelledby', 'ranking-title');
    this.element.addEventListener('click', (event) => {
      if (event.target === this.element) this.element.close();
    });
  }

  name(words: Words, language: Language) {
    const count = data.count.toLocaleString(language === 'pt' ? 'pt-BR' : 'en');
    this.element.innerHTML = `
      <div class="ranking-sheet">
        <button class="ranking-close" aria-label="${words.close}">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg>
        </button>
        <section><h2 id="ranking-title">${words.pairsTitle}</h2><p>${words.pairsNote}</p><ol></ol></section>
        <section><h2>${words.bestTitle}</h2><p>${fill(words.bestNote, { count })}</p><ol></ol></section>
      </div>`;
    const [pairs, best] = this.element.querySelectorAll('ol');
    pairs.append(
      ...PAIRS.map(({ animals, percent }) =>
        this.row(animals, animals.map((animal) => animal.name[language]).join(' + '), percent),
      ),
    );
    best.append(...BEST.map(({ animal, percent }) => this.row([animal], animal.name[language], percent)));
    this.element.querySelector<HTMLButtonElement>('.ranking-close')!.onclick = () => this.element.close();
  }

  open() {
    this.element.showModal();
  }

  private row(animals: Animal[], name: string, percent: number): HTMLLIElement {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.innerHTML = animals.map(picture).join('');
    const label = document.createElement('span');
    label.textContent = name;
    if (name === animals[0].latin) label.className = 'latin';
    const share = document.createElement('strong');
    share.textContent = `${percent}%`;
    button.append(label, share);
    button.onclick = () => {
      this.element.close();
      this.choose(animals);
    };
    item.append(button);
    return item;
  }
}
