import type { Words } from './i18n.ts';

/** Points closer than this, in pixels, are the same place of the pencil. */
const STEP = 3;

/** A sheet of paper over the floor, to draw an outline on. */
export class Paper {
  readonly element = document.createElement('dialog');
  private readonly canvas = document.createElement('canvas');
  private readonly title = document.createElement('h2');
  private readonly erase = document.createElement('button');
  private readonly cut = document.createElement('button');
  private readonly close = document.createElement('button');
  private line: [number, number][] = [];
  private drawing = false;

  constructor(done: (points: Float32Array) => void) {
    this.element.className = 'paper';
    this.title.id = 'paper-title';
    this.element.setAttribute('aria-labelledby', this.title.id);
    this.close.className = 'paper-close';
    this.close.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg>';
    const actions = document.createElement('div');
    actions.append(this.erase, this.cut);
    this.element.append(this.title, this.close, this.canvas, actions);
    this.cut.className = 'main';
    this.erase.onclick = () => this.clear();
    this.close.onclick = () => this.element.close();
    this.cut.onclick = () => {
      const points = this.points();
      this.element.close();
      done(points);
    };
    this.canvas.addEventListener('pointerdown', (event) => {
      this.canvas.setPointerCapture(event.pointerId);
      this.line = [];
      this.drawing = true;
      this.add(event);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.drawing) return;
      const between = event.getCoalescedEvents?.() ?? [];
      for (const point of between.length > 0 ? between : [event]) this.add(point);
    });
    for (const name of ['pointerup', 'pointercancel'] as const) {
      this.canvas.addEventListener(name, () => {
        this.drawing = false;
        this.paint();
      });
    }
  }

  name(words: Words) {
    this.title.textContent = words.paperTitle;
    this.erase.textContent = words.erase;
    this.cut.textContent = words.cut;
    this.close.ariaLabel = words.close;
  }

  open() {
    this.element.showModal();
    const { clientWidth, clientHeight } = this.canvas;
    this.canvas.width = clientWidth * devicePixelRatio;
    this.canvas.height = clientHeight * devicePixelRatio;
    this.clear();
  }

  private clear() {
    this.line = [];
    this.paint();
  }

  private add(event: PointerEvent) {
    const box = this.canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const last = this.line.at(-1);
    if (last && Math.hypot(last[0] - x, last[1] - y) < STEP) return;
    this.line.push([x, y]);
    this.paint();
  }

  private paint() {
    const pen = this.canvas.getContext('2d');
    this.cut.disabled = this.line.length < 12 || this.drawing;
    if (!pen) return;
    pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.line.length < 2) return;
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = '#2d2a28';
    pen.beginPath();
    this.line.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    if (!this.drawing) {
      pen.closePath();
      pen.fillStyle = 'rgb(45 42 40 / 0.14)';
      pen.fill();
    }
    pen.lineWidth = 2.6;
    pen.stroke();
  }

  private points(): Float32Array {
    return Float32Array.from(this.line.flatMap(([x, y]) => [x, -y]));
  }
}
