import { ANIMALS, boundsOf, pathOf, type Animal } from './animals.ts';
import type { Language } from '../shared/language.ts';
import type { Words } from './i18n.ts';

const HOLE = 74;
const GAP = 34;
const TOP = 34;
const HIGH = 148;
const TICK = 7;
const SVG = 'http://www.w3.org/2000/svg';

function svg(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** Light through the plastic, and the blur of the shadow that its edges leave on the floor. */
const LIGHT = `
  <linearGradient id="plastic" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1fb167" stop-opacity="0.86" />
    <stop offset="0.12" stop-color="#0b7a45" stop-opacity="0.83" />
    <stop offset="0.7" stop-color="#075c36" stop-opacity="0.87" />
    <stop offset="1" stop-color="#054a2c" stop-opacity="0.93" />
  </linearGradient>
  <pattern id="scratches" width="560" height="560" patternUnits="userSpaceOnUse">
    <image href="/materiais/riscos.webp" width="560" height="560" />
  </pattern>
  <filter id="soft" filterUnits="userSpaceOnUse" x="0" y="-10" width="100%" height="${HIGH + 20}">
    <feGaussianBlur stdDeviation="2.6" />
  </filter>`;

/** A drawing template made of clear plastic: the animals are holes that show the floor. */
export class Ruler {
  readonly element = document.createElement('nav');
  private readonly track = document.createElement('div');
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly traces = new Map<string, SVGElement>();
  private readonly arrows: HTMLButtonElement[];

  constructor(pick: (animal: Animal) => void) {
    this.element.className = 'ruler';
    this.track.className = 'ruler-track';
    this.arrows = [-1, 1].map((side) => {
      const button = document.createElement('button');
      button.className = side < 0 ? 'ruler-arrow back' : 'ruler-arrow';
      button.innerHTML = '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8"/></svg>';
      button.onclick = () => this.track.scrollBy({ left: side * this.track.clientWidth * 0.8, behavior: 'smooth' });
      return button;
    });
    this.element.append(this.arrows[0], this.track, this.arrows[1]);
    this.build(pick);
    this.track.addEventListener(
      'wheel',
      (event) => {
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        event.preventDefault();
        this.track.scrollLeft += event.deltaY;
      },
      { passive: false },
    );
    this.track.addEventListener('scroll', () => this.updateArrows(), { passive: true });
    new ResizeObserver(() => this.updateArrows()).observe(this.track);
  }

  private build(pick: (animal: Animal) => void) {
    let x = GAP;
    const holes = ANIMALS.map((animal) => {
      const { left, right, low, high } = boundsOf(animal.points);
      const scale = Math.min(HOLE / (high - low), 118 / (right - left));
      const wide = Math.max((right - left) * scale, 58);
      const middle = x + wide / 2;
      const path = pathOf(
        animal.points,
        scale,
        middle - ((left + right) / 2) * scale,
        TOP + HOLE / 2 + ((low + high) / 2) * scale,
      );
      const hole = { animal, x, wide, middle, path };
      x += wide + GAP;
      return hole;
    });
    const wide = Math.ceil(x);
    const sheet = svg('svg', { width: wide, height: HIGH, viewBox: `0 0 ${wide} ${HIGH}`, 'aria-hidden': 'true' });
    const defs = svg('defs', {});
    defs.innerHTML = LIGHT;
    const edges = holes.map((hole) => hole.path).join('');
    const plate = `M0 0H${wide}V${HIGH}H0Z${edges}`;
    // The light comes from the upper left, so that the shadow of an edge falls inside the hole.
    sheet.append(
      defs,
      svg('path', { class: 'cast', d: plate, transform: 'translate(5 8)', filter: 'url(#soft)' }),
      svg('path', { class: 'plastic', d: plate }),
      svg('path', { class: 'scratches', d: plate }),
      svg('path', { class: 'glint', d: `M0 1H${wide}` }),
      svg('path', { class: 'depth', d: edges, transform: 'translate(1.1 1.5)' }),
    );
    let ticks = '';
    for (let i = 0; i * TICK < wide; i++) ticks += `M${i * TICK + 0.5} 0v${i % 10 === 0 ? 15 : i % 5 === 0 ? 11 : 6}`;
    sheet.append(svg('path', { class: 'ticks', d: ticks }));
    for (let i = 1; i * TICK * 10 < wide; i++) {
      const number = svg('text', { class: 'number', x: i * TICK * 10 + 3, y: 16 });
      number.textContent = String(i);
      sheet.append(number);
    }
    for (const { animal, path } of holes) {
      sheet.append(svg('path', { class: 'rim', d: path }));
      const trace = svg('path', { class: 'trace', d: path, pathLength: 1 });
      this.traces.set(animal.id, trace);
      sheet.append(trace);
    }
    this.track.append(sheet);
    for (const { animal, x: left, wide: size } of holes) {
      const button = document.createElement('button');
      button.className = 'hole';
      button.style.left = `${left - GAP / 2}px`;
      button.style.width = `${size + GAP}px`;
      button.onclick = () => pick(animal);
      this.buttons.set(animal.id, button);
      this.track.append(button);
    }
  }

  private updateArrows() {
    const { scrollLeft, clientWidth, scrollWidth } = this.track;
    this.arrows[0].hidden = scrollLeft < 8;
    this.arrows[1].hidden = scrollLeft + clientWidth > scrollWidth - 8;
  }

  name(words: Words, language: Language) {
    this.element.setAttribute('aria-label', words.ruler);
    this.arrows[0].ariaLabel = words.before;
    this.arrows[1].ariaLabel = words.after;
    for (const animal of ANIMALS) this.buttons.get(animal.id)!.textContent = animal.name[language];
  }

  mark(chosen: Animal[]) {
    const ids = new Set(chosen.map((animal) => animal.id));
    for (const [id, button] of this.buttons) {
      button.ariaPressed = String(ids.has(id));
      this.traces.get(id)!.classList.toggle('drawn', ids.has(id));
    }
  }

  show(animal: Animal) {
    const button = this.buttons.get(animal.id)!;
    this.track.scrollTo({ left: button.offsetLeft - this.track.clientWidth / 2 + button.offsetWidth / 2 });
  }
}
