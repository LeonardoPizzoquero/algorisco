import '@fontsource/anton/latin-400.css';
import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource-variable/cabin';
import './style.css';
import { chosenLanguage, rememberLanguage } from '../shared/language.ts';
import { countVisits } from '../shared/visits.ts';
import { WORDS, type Words } from './i18n.ts';
import { LONGEST, pack, unpack, type Gift } from './link.ts';
import { photoPicture, shrink, wordsPicture } from './picture.ts';
import { Stage } from './scene/stage.ts';
import { Band } from './sound.ts';
import type { Report } from './worker.ts';

let language = chosenLanguage();
let words = WORDS[language];

/** `make`: writing a gift. `gift`: a link was opened. `run`: the machine moves. `end`: the picture is ready. */
type Mode = 'make' | 'gift' | 'run' | 'end';

const received = location.hash.startsWith('#r=') ? unpack(location.hash.slice(3)) : undefined;
const broken = location.hash.startsWith('#r=') && !received;
const gift: Gift = received ?? { seed: Math.floor(Math.random() * 2 ** 32), message: '' };
/** Whether the machine that is on the wall came in a link. */
let opened = received !== undefined;
let mode: Mode = opened ? 'gift' : 'make';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <canvas></canvas>
  <form class="tag" autocomplete="off">
    <a class="home" href="/" data-word="tools"></a>
    <h1 data-word="title"></h1>
    <p data-word="about"></p>
    <label for="message" data-word="message"></label>
    <textarea id="message" rows="2" maxlength="${LONGEST}"></textarea>
    <div class="photo">
      <img alt="" hidden />
      <button type="button" data-do="photo"></button>
      <button type="button" data-do="noPhoto" data-word="noPhoto" hidden></button>
      <input type="file" accept="image/*" hidden />
    </div>
    <p class="note" role="status"></p>
    <div class="blocks">
      <button type="button" class="block red" data-do="try" data-word="try"></button>
      <button type="button" class="block" data-do="another" data-word="another"></button>
      <button type="submit" class="block blue"></button>
    </div>
    <footer>
      <a href="https://github.com/LeonardoPizzoquero/algorisco" data-word="code"></a>
      <button type="button" data-do="language" data-word="language"></button>
    </footer>
  </form>
  <section class="card">
    <p data-word="gift"></p>
    <button class="block red" data-do="release" data-word="release"></button>
  </section>
  <nav class="run">
    <button class="block" data-do="stop" data-word="stop"></button>
    <button class="block" data-do="skip" data-word="skip"></button>
    <button class="block" data-do="sound" data-word="sound" aria-pressed="true"></button>
  </nav>
  <nav class="end">
    <button class="block" data-do="again" data-word="again"></button>
    <button class="block red" data-do="mine"></button>
  </nav>`;

const one = <T extends Element>(selector: string) => app.querySelector<T>(selector)!;
const canvas = one<HTMLCanvasElement>('canvas');
const tag = one<HTMLFormElement>('.tag');
const field = one<HTMLTextAreaElement>('textarea');
const picker = one<HTMLInputElement>('input[type="file"]');
const thumb = one<HTMLImageElement>('.photo img');
const note = one<HTMLElement>('.note');
const band = new Band();
const phone = matchMedia('(max-width: 860px)');
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

let stage: Stage | undefined;
try {
  stage = new Stage(canvas, {
    sound: (sound) => band.hit(sound),
    rain: (seconds) => band.pour(seconds),
    end: () => {
      band.cheer();
      go('end');
    },
  });
} catch {
  app.dataset.flat = words.noScene;
}

worker.onmessage = ({ data }: MessageEvent<Report>) => {
  if (data.kind === 'film') {
    if (data.film.seed === gift.seed) stage?.load(data.film);
  } else stage?.pour(data.rain);
};

/** What the marbles will show: the photo, or the message in large letters. */
async function dress() {
  const message = gift.message.trim() || words.example;
  const picture = gift.photo ? await photoPicture(gift.photo) : await wordsPicture(message);
  stage?.show(picture, message);
}

function build() {
  worker.postMessage(gift.seed);
}

const address = () => `${location.origin}${location.pathname}#r=${pack({ ...gift, message: gift.message.trim() })}`;

function go(next: Mode) {
  mode = next;
  app.dataset.mode = mode;
  fit();
}

/** Tells the stage which part of the window is free. */
function fit() {
  const box = tag.getBoundingClientRect();
  if (mode !== 'make') stage?.margin(0, mode === 'gift' ? one('.card').getBoundingClientRect().height + 20 : 84);
  else if (phone.matches) stage?.margin(0, box.height);
  else stage?.margin(box.right, 0);
}

function describe() {
  const { photo } = gift;
  one('[data-do="photo"]').textContent = photo ? words.otherPhoto : words.photo;
  one<HTMLElement>('[data-do="noPhoto"]').hidden = !photo;
  thumb.hidden = !photo;
  one('[data-do="mine"]').textContent = opened ? words.mine : words.stop;
  one('[type="submit"]').textContent = 'share' in navigator && phone.matches ? words.send : words.copy;
  field.placeholder = words.example;
  note.textContent = broken && !gift.message ? words.badLink : photo ? words.small : '';
}

function speak() {
  words = WORDS[language];
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
  document.title = words.title;
  app.querySelectorAll<HTMLElement>('[data-word]').forEach((element) => {
    element.textContent = words[element.dataset.word as keyof Words];
  });
  if (stage) stage.tankTitle = words.tank;
  describe();
}

async function take(file: Blob | null | undefined) {
  if (!file) return;
  try {
    gift.photo = await shrink(file);
    if (thumb.src) URL.revokeObjectURL(thumb.src);
    thumb.src = URL.createObjectURL(new Blob([gift.photo as BlobPart]));
    describe();
    await dress();
  } catch {
    note.textContent = words.badPhoto;
  }
}

function play() {
  band.start();
  go('run');
  stage?.play();
}

const ACTIONS: Record<string, () => void> = {
  photo: () => picker.click(),
  noPhoto: () => {
    gift.photo = undefined;
    describe();
    void dress();
  },
  try: play,
  release: play,
  again: play,
  another: () => {
    gift.seed = Math.floor(Math.random() * 2 ** 32);
    build();
  },
  stop: () => {
    band.stop();
    stage?.rewind();
    go(opened ? 'gift' : 'make');
  },
  skip: () => stage?.skip(),
  sound: () => {
    band.on = !band.on;
    one('[data-do="sound"]').ariaPressed = String(band.on);
    if (band.on) band.start();
    else band.stop();
  },
  mine: () => {
    if (opened) {
      // A new machine for a new message.
      opened = false;
      history.replaceState(null, '', location.pathname);
      Object.assign(gift, { seed: Math.floor(Math.random() * 2 ** 32), message: '', photo: undefined });
      build();
      void dress();
    } else stage?.rewind();
    describe();
    go('make');
  },
  language: () => {
    language = language === 'pt' ? 'en' : 'pt';
    rememberLanguage(language);
    speak();
    build();
    if (!gift.message) void dress();
  },
};

app.addEventListener('click', (event) => {
  const action = (event.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
  if (action) ACTIONS[action]?.();
});

let typing: ReturnType<typeof setTimeout> | undefined;
field.addEventListener('input', () => {
  gift.message = field.value.replace(/\s+/g, ' ');
  clearTimeout(typing);
  typing = setTimeout(() => void dress(), 250);
});

tag.addEventListener('submit', async (event) => {
  event.preventDefault();
  const url = address();
  const button = one<HTMLElement>('[type="submit"]');
  if ('share' in navigator && phone.matches) {
    await navigator.share({ title: words.title, text: words.gift, url }).catch(() => undefined);
    return;
  }
  await navigator.clipboard.writeText(url);
  button.textContent = words.copied;
  setTimeout(describe, 1600);
});

picker.addEventListener('change', () => {
  void take(picker.files?.[0]);
  picker.value = '';
});
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  if (mode === 'make') void take(event.dataTransfer?.files[0]);
});
// Another gift, opened in the same tab.
addEventListener('hashchange', () => location.reload());
new ResizeObserver(fit).observe(tag);
addEventListener('resize', fit);

speak();
go(mode);
build();
void dress();
countVisits();

if (import.meta.env.DEV) Object.assign(window, { stage, gift, dress, go, take });
