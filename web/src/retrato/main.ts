import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './style.css';
import { chosenLanguage, fill, rememberLanguage } from '../shared/language.ts';
import { save } from '../shared/save.ts';
import { countVisits } from '../shared/visits.ts';
import { ASCII, differentWords, lettersOf, PHOTOS, VOLUMES } from './books.ts';
import { WORDS } from './i18n.ts';
import { readPhoto, type Photo } from './photo.ts';
import { Clatter } from './sound.ts';
import { loadFace, Paper, picturesOf, RIBBONS, type Ribbon } from './type.ts';
import type { Order, Report } from './worker.ts';

/** Width of a letter, in pixels, in the pictures that the engine compares. */
const SMALL = 8;
/** Seconds to type a sheet, whatever its size. */
const TYPING = 9;
const LEAST_WORDS = 25;

let language = chosenLanguage();
let words = WORDS[language];
let photo: Photo | undefined;
let photoName = '';
/** A volume, `own` or `loose`. */
let book = 'dom-casmurro';
let ownText = '';
let ribbon: Ribbon = 'black';
let order = 0;
let paper: Paper | undefined;
let lines: { text: string; strikes: Uint8Array }[] = [];
let typed = { row: 0, column: 0 };
let typing = false;
/** When the last letters were struck. */
let struck = 0;
let trouble: 'badPicture' | 'badBook' | undefined;

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <header>
    <h1></h1>
    <p data-word="about"></p>
    <section class="photos">
      <h2 data-word="photos"></h2>
      <div class="prints">
        ${PHOTOS.map(
          ({ id, name }) =>
            `<button class="print" data-photo="${id}" aria-label="${name}"><img src="/retrato/fotos/${id}.jpg" alt="" width="64" height="80" /></button>`,
        ).join('')}
      </div>
      <button class="own-photo" data-do="upload" data-word="upload"></button>
      <input type="file" accept="image/*" hidden />
    </section>
  </header>
  <div class="slot"><div class="sheet"></div></div>
  <section class="shelf">
    <h2 data-word="books"></h2>
    ${VOLUMES.map(
      ({ id, title, author, cloth, ink }, i) =>
        `<button class="volume" data-book="${id}" style="--cloth:${cloth};--ink:${ink};--in:${(i * 37) % 5}"><strong>${title}</strong><span>${author}</span></button>`,
    ).join('')}
    <button class="volume pages" data-do="own"><strong data-word="ownText"></strong><span data-word="ownNote"></span></button>
    <button class="volume pages" data-book="loose"><strong data-word="loose"></strong><span data-word="looseNote"></span></button>
  </section>
  <section class="machine">
    <div class="platen"></div>
    <label class="spool"><input type="range" name="columns" min="70" max="170" step="5" value="140" /><i></i><span data-word="columns"></span></label>
    <p class="status" role="status"></p>
    <label class="spool"><input type="range" name="ink" min="0.6" max="1.5" step="0.05" value="1" /><i></i><span data-word="ink"></span></label>
    <div class="keys">
      <button data-do="sound" aria-pressed="false" data-word="sound"></button>
      <button data-do="ribbon"></button>
      <button data-do="picture" data-word="picture"></button>
      <button data-do="copy" data-word="copy"></button>
      <button data-do="text" data-word="text"></button>
    </div>
  </section>
  <footer>
    <span data-word="credits"></span>
    <a href="https://github.com/LeonardoPizzoquero/algorisco" data-word="code"></a>
    <a href="/" data-word="tools"></a>
    <button data-do="language" data-word="language"></button>
  </footer>
  <canvas class="loupe" hidden></canvas>
  <dialog class="letter" aria-labelledby="letter-title">
    <form method="dialog">
      <h2 id="letter-title" data-word="dialogTitle"></h2>
      <p data-word="dialogNote"></p>
      <textarea rows="9" aria-labelledby="letter-title"></textarea>
      <p class="few" role="alert"></p>
      <div><button value="close" data-word="close"></button><button value="use" class="main" data-word="use"></button></div>
    </form>
  </dialog>`;

const one = <T extends Element>(selector: string) => app.querySelector<T>(selector)!;
const sheet = one<HTMLElement>('.sheet');
const slot = one<HTMLElement>('.slot');
const loupe = one<HTMLCanvasElement>('.loupe');
const status = one<HTMLElement>('.status');
const letter = one<HTMLDialogElement>('.letter');
const draft = one<HTMLTextAreaElement>('textarea');
const picker = one<HTMLInputElement>('input[type="file"]');
const columns = one<HTMLInputElement>('[name="columns"]');
const ink = one<HTMLInputElement>('[name="ink"]');
const clatter = new Clatter();
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const steady = matchMedia('(prefers-reduced-motion: reduce)');

const shelf = new Map<string, Promise<string>>();
function openBook(id: string): Promise<string> {
  let text = shelf.get(id);
  if (!text) {
    text = fetch(`/retrato/livros/${id}.txt`).then((answer) => {
      if (!answer.ok || answer.headers.get('content-type')?.includes('html')) throw new Error(id);
      return answer.text();
    });
    text.catch(() => shelf.delete(id));
    shelf.set(id, text);
  }
  return text;
}

/** Starts a new sheet with the photo and the book on the desk. */
async function type() {
  const id = ++order;
  // On a phone, the photos and the books are below the machine.
  if (slot.getBoundingClientRect().bottom < 200) slot.scrollIntoView({ behavior: 'smooth', block: 'end' });
  trouble = undefined;
  describe();
  if (!photo) return;
  const { grey, wide } = photo;
  try {
    const text = book === 'loose' ? undefined : book === 'own' ? ownText : await openBook(book);
    const letters = text === undefined ? ASCII : lettersOf(text);
    await loadFace(letters);
    if (id !== order) return;
    worker.postMessage({
      id,
      photo: grey,
      wide,
      columns: columns.valueAsNumber,
      ink: ink.valueAsNumber,
      letters,
      face: picturesOf(letters, SMALL),
      text,
    } satisfies Order);
  } catch {
    if (id !== order) return;
    trouble = 'badBook';
    describe();
  }
}

worker.onmessage = ({ data }: MessageEvent<Report>) => {
  if (data.id !== order) return;
  if (data.kind === 'start') {
    paper = new Paper(columns.valueAsNumber, data.rows, data.offsets);
    lines = [];
    typed = { row: 0, column: 0 };
    sheet.replaceChildren(paper.canvas);
    paper.canvas.setAttribute('aria-label', words.sheet);
    paper.canvas.setAttribute('role', 'img');
    fit();
    if (!typing) requestAnimationFrame(frame);
    typing = true;
    struck = performance.now();
    describe();
  } else lines[data.row] = data;
};

/** Makes the whole sheet fit above the machine. */
function fit() {
  if (!paper) return;
  const { width, height } = paper.canvas;
  const scale = Math.min(slot.clientWidth / width, slot.clientHeight / height);
  sheet.style.width = `${width * scale}px`;
  sheet.style.height = `${height * scale}px`;
  raise();
}

/** Puts the line that is being typed at the edge of the machine. */
function raise() {
  if (!paper) return;
  const outside = typing ? paper.outside(typed.row) : 1;
  sheet.style.translate = `0 ${(1 - outside) * 100}%`;
}

/** Types as many letters as this moment allows. */
function strike(most: number) {
  if (!paper) return;
  let left = most;
  while (left > 0 && typed.row < paper.rows) {
    const line = lines[typed.row];
    if (!line) return;
    const key = [...line.text][typed.column];
    if (key === undefined) {
      typed = { row: typed.row + 1, column: 0 };
      continue;
    }
    const strikes = line.strikes[typed.column];
    if (strikes > 0) {
      paper.strike(typed.row, typed.column, key, strikes, ribbon);
      clatter.key();
      left--;
    } else left -= 0.2;
    typed.column++;
  }
}

function frame() {
  if (!paper) return;
  const now = performance.now();
  const speed = (paper.rows * paper.columns * 0.6) / (TYPING * 1000);
  strike(steady.matches ? Infinity : speed * (now - struck));
  struck = now;
  if (typed.row >= paper.rows) {
    typing = false;
    clatter.bell();
    describe();
  } else requestAnimationFrame(frame);
  raise();
}

const text = () => lines.map((line) => line.text.trimEnd()).join('\n');

function describe() {
  const volume = VOLUMES.find((one) => one.id === book);
  status.classList.toggle('bad', trouble !== undefined);
  if (trouble) status.textContent = words[trouble];
  else if (typing || !paper) status.textContent = typing ? `${words.typing} ${words.finish}` : words.typing;
  else if (book === 'loose') {
    const letters = text().replace(/\s/g, '').length;
    status.textContent = fill(words.doneLoose, { letters: letters.toLocaleString(document.documentElement.lang) });
  } else {
    const all = text().split(/\s+/).filter(Boolean);
    status.textContent = fill(volume ? words.done : words.doneOwn, {
      words: all.length.toLocaleString(document.documentElement.lang),
      different: new Set(all).size.toLocaleString(document.documentElement.lang),
      book: volume?.title ?? '',
    });
    status.textContent += ` ${matchMedia('(hover: hover)').matches ? words.read : words.readTouch}`;
  }
  app.querySelectorAll<HTMLElement>('[data-photo]').forEach((print) => {
    print.ariaPressed = String(print.dataset.photo === photoName);
  });
  app.querySelectorAll<HTMLElement>('.volume').forEach((one) => {
    one.ariaPressed = String((one.dataset.book ?? 'own') === book);
  });
  for (const name of ['picture', 'copy', 'text']) {
    one<HTMLButtonElement>(`[data-do="${name}"]`).disabled = typing || !paper;
  }
  one<HTMLElement>('[data-do="ribbon"]').innerHTML =
    `${fill(words.ribbon, { colour: words.ribbons[ribbon] })}<i style="background:${RIBBONS[ribbon]}"></i>`;
  for (const dial of [columns, ink]) {
    const turn = (dial.valueAsNumber - Number(dial.min)) / (Number(dial.max) - Number(dial.min));
    dial.parentElement!.style.setProperty('--turn', `${turn * 270 - 135}deg`);
  }
}

function speak() {
  words = WORDS[language];
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
  document.title = words.title;
  one('h1').textContent = words.title;
  app.querySelectorAll<HTMLElement>('[data-word]').forEach((element) => {
    element.textContent = words[element.dataset.word as Exclude<keyof typeof words, 'ribbons'>];
  });
  draft.placeholder = words.ownNote;
  describe();
}

async function show(file: Blob | undefined | null, name: string) {
  if (!file) return;
  try {
    photo = await readPhoto(file);
    photoName = name;
    void type();
  } catch {
    trouble = 'badPicture';
    describe();
  }
}

async function showPrint(id: string) {
  const answer = await fetch(`/retrato/fotos/${id}.jpg`);
  await show(await answer.blob(), id);
}

const ACTIONS: Record<string, () => void> = {
  upload: () => picker.click(),
  own: () => {
    draft.value = ownText;
    one('.few').textContent = '';
    letter.showModal();
  },
  sound: () => {
    one<HTMLElement>('[data-do="sound"]').ariaPressed = String(clatter.toggle());
  },
  ribbon: () => {
    const all = Object.keys(RIBBONS) as Ribbon[];
    ribbon = all[(all.indexOf(ribbon) + 1) % all.length];
    if (paper && !typing) again();
    describe();
  },
  picture: () => paper?.canvas.toBlob((blob) => blob && save(blob, `${photoName || 'retrato'}.png`)),
  text: () => save(new Blob([`${text()}\n`], { type: 'text/plain' }), `${photoName || 'retrato'}.txt`),
  copy: () => {
    const key = one<HTMLElement>('[data-do="copy"]');
    void navigator.clipboard.writeText(text()).then(() => {
      key.textContent = words.copied;
      setTimeout(() => (key.textContent = words.copy), 1500);
    });
  },
  language: () => {
    language = language === 'pt' ? 'en' : 'pt';
    rememberLanguage(language);
    speak();
  },
};

/** Types the same lines on a clean sheet, at once, with the ribbon that is in the machine now. */
function again() {
  if (!paper) return;
  const old = paper;
  paper = old.clean();
  sheet.replaceChildren(paper.canvas);
  typed = { row: 0, column: 0 };
  strike(Infinity);
}

app.addEventListener('click', (event) => {
  const target = (event.target as Element).closest<HTMLElement>('[data-do],[data-photo],[data-book]');
  if (!target) return;
  const { do: action, photo: print, book: volume } = target.dataset;
  if (action) ACTIONS[action]?.();
  if (print) void showPrint(print);
  if (volume) {
    book = volume;
    void type();
  }
});

letter.addEventListener('submit', (event) => {
  if ((event.submitter as HTMLButtonElement | null)?.value !== 'use') return;
  if (differentWords(draft.value) < LEAST_WORDS) {
    event.preventDefault();
    one('.few').textContent = fill(words.dialogFew, { least: LEAST_WORDS });
    return;
  }
  ownText = draft.value;
  book = 'own';
  void type();
});

picker.addEventListener('change', () => {
  void show(picker.files?.[0], '');
  picker.value = '';
});
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  void show(event.dataTransfer?.files[0], '');
});
for (const dial of [columns, ink]) {
  dial.addEventListener('input', describe);
  dial.addEventListener('change', () => void type());
}

/** The glass shows the paper as large as it was typed. */
function look(event: PointerEvent) {
  if (!paper || typing) return;
  const box = paper.canvas.getBoundingClientRect();
  const size = loupe.clientWidth || 230;
  const scale = devicePixelRatio;
  loupe.hidden = false;
  loupe.width = loupe.height = size * scale;
  const context = loupe.getContext('2d')!;
  const zoom = 1.15 * scale;
  const [x, y] = [event.clientX - box.left, event.clientY - box.top].map(
    (at) => (at * paper!.canvas.width) / box.width,
  );
  context.fillStyle = '#a9b8ea';
  context.fillRect(0, 0, loupe.width, loupe.height);
  context.setTransform(zoom, 0, 0, zoom, loupe.width / 2 - x * zoom, loupe.height / 2 - y * zoom);
  context.drawImage(paper.canvas, 0, 0);
  // Above the finger, so that it does not hide the words.
  const lift = event.pointerType === 'mouse' ? 0 : size * 0.7;
  loupe.style.translate = `${event.clientX - size / 2}px ${Math.max(4, event.clientY - size / 2 - lift)}px`;
}
sheet.addEventListener('pointermove', look);
sheet.addEventListener('pointerdown', (event) => {
  if (typing) strike(Infinity);
  else look(event);
});
for (const name of ['pointerleave', 'pointerup', 'pointercancel'] as const) {
  sheet.addEventListener(name, (event) => {
    if (name !== 'pointerup' || event.pointerType !== 'mouse') loupe.hidden = true;
  });
}

new ResizeObserver(fit).observe(slot);
speak();
void showPrint('machado');
countVisits();
