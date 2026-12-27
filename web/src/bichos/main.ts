import '@fontsource-variable/gabarito';
import './style.css';
import { ANIMALS, type Animal } from './animals.ts';
import { Cutter } from './cutter.ts';
import { save } from '../shared/save.ts';
import { PIECE_MM, toStl, toSvg } from './files.ts';
import { WoodenFloor } from './floor/floor.ts';
import { readCopies, woodOf, type Layout } from './floor/layout.ts';
import { WOODS, type Wood, type WoodId } from './floor/wood.ts';
import { chosenLanguage, fill, rememberLanguage } from '../shared/language.ts';
import { WOOD_NAMES, WORDS } from './i18n.ts';
import first from './first.json';
import { Paper } from './paper.ts';
import { readPicture } from './picture.ts';
import { Ranking } from './ranking.ts';
import { Ruler } from './ruler.ts';
import { countVisits } from '../shared/visits.ts';
import type { Drawing } from './worker.ts';

const SETS: Wood<WoodId>[][] = [
  [WOODS.ivorywood, WOODS.purpleheart, WOODS.satinwood, WOODS.jatoba],
  [WOODS.satinwood, WOODS.rosewood, WOODS.brazilwood, WOODS.ivorywood],
  [WOODS.peroba, WOODS.imbuia, WOODS.ivorywood, WOODS.brazilwood],
  [WOODS.ivorywood, WOODS.imbuia, WOODS.jatoba, WOODS.satinwood],
];
/** How far the floor goes beyond the window. */
const REACH = 7.5;

interface Shown extends Drawing {
  id: string;
  name: { pt: string; en: string };
  by?: string | null;
  source?: string;
}

let language = chosenLanguage();
let words = WORDS[language];
let woods = 0;
let two = false;
let chosen: Shown[] = [];
let layout: Layout | undefined;
let state: 'working' | 'none' | 'done' | 'choose' | 'badImage' = 'working';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <section class="plate intro">
    <a class="home" href="/">algorisco</a>
    <h1></h1>
    <p class="about"></p>
    <p class="status" role="status"></p>
    <div class="modes" role="group">
      <button data-do="one"></button>
      <button data-do="two"></button>
    </div>
    <div class="actions">
      <button data-do="draw"></button>
      <button data-do="upload"></button>
      <button data-do="woods"></button>
      <button data-do="download" popovertarget="download"></button>
      <button data-do="ranking"></button>
      <a class="code" href="https://github.com/LeonardoPizzoquero/algorisco"></a>
    </div>
    <p class="credits"></p>
    <input type="file" accept="image/*" hidden />
  </section>
  <div id="download" popover class="plate files">
    <button data-file="png"><strong></strong><span></span></button>
    <button data-file="svg"><strong></strong><span></span></button>
    <button data-file="stl"><strong></strong><span></span></button>
  </div>
  <label class="plate fit">
    <span data-word="silhouette"></span>
    <input type="range" min="0" max="1" step="0.01" value="1" />
    <span data-word="fits"></span>
  </label>
  <button class="plate language" data-do="language"></button>`;
const one = <T extends Element>(selector: string) => app.querySelector<T>(selector)!;
const button = (name: string) => one<HTMLButtonElement>(`[data-do="${name}"]`);
const picker = one<HTMLInputElement>('input[type="file"]');
const slider = one<HTMLInputElement>('input[type="range"]');

const cutter = new Cutter();
const ruler = new Ruler(pick);
const paper = new Paper((points) => own({ points, eyes: new Float32Array() }));
const ranking = new Ranking((animals) => {
  two = animals.length === 2;
  chosen = animals;
  cut();
  if (ANIMALS.includes(animals[0])) ruler.show(animals[0]);
});
app.append(ruler.element, paper.element, ranking.element);

let floor: WoodenFloor | undefined;
try {
  floor = new WoodenFloor(document.querySelector<HTMLCanvasElement>('#floor')!, SETS[woods]);
} catch {
  document.body.classList.add('flat');
}

function own(drawing: Drawing) {
  choose({ ...drawing, id: 'yours', name: { pt: WORDS.pt.yours, en: WORDS.en.yours } });
}

function pick(animal: Animal) {
  choose(animal);
}

function choose(shape: Shown) {
  if (!two) chosen = [shape];
  else if (chosen.some((other) => other.id === shape.id)) chosen = [shape];
  else chosen = [...chosen.slice(-1), shape];
  cut();
}

const find = (id: string) => ANIMALS.find((animal) => animal.id === id);

/** Asks for the floor of the chosen shapes, and lays it. */
function cut() {
  layout = undefined;
  state = two && chosen.length < 2 ? 'choose' : 'working';
  const asked = chosen;
  if (state === 'working') {
    const shapes = asked.map(({ points, eyes, picture }) => ({ points, eyes, picture }));
    void cutter.cut(shapes, REACH).then((found) => {
      if (chosen !== asked || state !== 'working') return;
      layout = found;
      state = found ? 'done' : asked.some((shape) => shape.picture) ? 'badImage' : 'none';
      if (found) floor?.lay(found);
      describe();
    });
  }
  remember();
  describe();
}

/** Keeps the chosen animals in the address, so that it can be shared. */
function remember() {
  const address = new URL(location.href);
  const known = chosen.every((shape) => shape.source) && chosen.length === (two ? 2 : 1);
  if (known) address.searchParams.set('bicho', chosen.map((shape) => shape.id).join());
  else address.searchParams.delete('bicho');
  history.replaceState(null, '', address.href.replaceAll('%2C', ','));
}

function describe() {
  const name = (i: number) => chosen[i]?.name[language] ?? '';
  const percent = (i: number) => Math.round((layout?.pieces[i]?.likeness ?? 0) * 100);
  const status = one('.status');
  if (state === 'done' && layout) {
    status.textContent =
      layout.pieces.length === 1
        ? fill(words.alike, { name: name(0), percent: percent(0) })
        : fill(words.alikeTwo, { first: name(0), one: percent(0), second: name(1), two: percent(1) });
  } else status.textContent = state === 'done' ? '' : words[state];
  button('one').ariaPressed = String(!two);
  button('two').ariaPressed = String(two);
  button('download').disabled = !layout;
  ruler.mark(chosen as Animal[]);
  credit();
}

function credit() {
  const line = one<HTMLElement>('.credits');
  const shape = chosen.findLast((other) => other.source);
  line.hidden = !shape;
  if (!shape) return;
  const [before, after] = (shape.by ? fill(words.credits, { by: shape.by }) : words.creditsUnknown).split('{phylopic}');
  const link = document.createElement('a');
  link.href = `https://www.phylopic.org/images/${shape.source}`;
  link.textContent = 'PhyloPic';
  line.replaceChildren(before, link, after);
}

function speak() {
  words = WORDS[language];
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
  document.title = words.title;
  one('h1').textContent = words.title;
  one('.about').textContent = words.intro;
  for (const name of ['one', 'two', 'draw', 'upload', 'woods', 'download', 'ranking', 'language'] as const) {
    button(name).textContent = words[name];
  }
  for (const name of ['png', 'svg', 'stl'] as const) {
    one(`[data-file="${name}"] strong`).textContent = words[name];
    one(`[data-file="${name}"] span`).textContent = words[`${name}Note`];
  }
  app.querySelectorAll<HTMLElement>('[data-word]').forEach((element) => {
    element.textContent = words[element.dataset.word as 'fits' | 'silhouette'];
  });
  slider.ariaLabel = words.fitLabel;
  one('.code').textContent = words.code;
  ranking.name(words, language);
  if (!floor) app.dataset.flat = words.noWebgl;
  ruler.name(words, language);
  paper.name(words);
  nameWoods();
  describe();
}

function nameWoods() {
  button('woods').title = SETS[woods].map((wood) => WOOD_NAMES[language][wood.id]).join(', ');
}

const ACTIONS: Record<string, () => void> = {
  one: () => {
    if (!two) return;
    two = false;
    chosen = chosen.slice(-1);
    cut();
  },
  two: () => {
    if (two) return;
    two = true;
    cut();
  },
  draw: () => paper.open(),
  ranking: () => ranking.open(),
  upload: () => picker.click(),
  woods: () => {
    woods = (woods + 1) % SETS.length;
    floor?.paint(SETS[woods]);
    nameWoods();
  },
  language: () => {
    language = language === 'pt' ? 'en' : 'pt';
    rememberLanguage(language);
    speak();
  },
};

app.addEventListener('click', (event) => {
  const target = event.target as Element;
  ACTIONS[target.closest<HTMLElement>('[data-do]')?.dataset.do ?? '']?.();
  const file = target.closest<HTMLElement>('[data-file]')?.dataset.file;
  if (file) void download(file);
});

async function download(kind: string) {
  if (!layout) return;
  const name = chosen.map((shape) => shape.id).join('-');
  if (kind === 'png') {
    const picture = await floor?.picture();
    if (picture) save(picture, `${name}.png`);
  } else if (kind === 'svg') {
    const laid = layout;
    const drawing = toSvg(laid, (piece, copy) => SETS[woods][woodOf(laid, piece, copy)].light);
    save(new Blob([drawing], { type: 'image/svg+xml' }), `${name}-${PIECE_MM}mm.svg`);
  } else {
    layout.pieces.forEach((piece, i) => save(toStl(piece.outline), `${chosen[i].id}-${PIECE_MM}mm.stl`));
  }
}

slider.addEventListener('input', () => floor?.setFit(slider.valueAsNumber));

async function upload(file: Blob | undefined | null) {
  if (!file) return;
  try {
    own({ points: new Float32Array(), eyes: new Float32Array(), picture: await readPicture(file) });
  } catch {
    state = 'badImage';
    describe();
  }
}
picker.addEventListener('change', () => {
  void upload(picker.files?.[0]);
  picker.value = '';
});
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  void upload(event.dataTransfer?.files[0]);
});

/** The floor that the page brings along. */
function layFirst() {
  two = true;
  chosen = first.ids.map((id) => find(id)!);
  layout = {
    pieces: first.pieces.map(({ outline, origin, likeness, eyes }) => ({
      outline: Float32Array.from(outline),
      origin: Float32Array.from(origin),
      likeness,
      eyes: Float32Array.from(eyes),
    })),
    copies: readCopies(Float32Array.from(first.moves), Uint8Array.from(first.colours)),
  };
  state = 'done';
  floor?.lay(layout);
  describe();
}

speak();
const asked = new URLSearchParams(location.search).get('bicho')?.split(',') ?? [];
const known = asked.flatMap((id) => find(id) ?? []).slice(0, 2);
if (known.length === 0) layFirst();
else {
  two = known.length === 2;
  chosen = known;
  cut();
}
ruler.show(chosen[0] as Animal);
countVisits();
