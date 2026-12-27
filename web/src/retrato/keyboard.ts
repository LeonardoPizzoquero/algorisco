/** Places of the keys in the picture of the machine: top and height of each row, then left and width of each key. */
const ROWS: { top: number; high: number; keys: [number, number][] }[] = [
  { top: 579, high: 75, keys: [228, 312, 396, 480, 564, 648, 731, 814, 897, 980, 1065, 1151].map((x) => [x, 72]) },
  {
    top: 667,
    high: 75,
    keys: [183, 265, 349, 433, 516, 603, 689, 774, 861, 943, 1030, 1115, 1194].map((x) => [x, 73]),
  },
  {
    top: 754,
    high: 77,
    keys: [
      [175, 92],
      ...[277, 366, 452, 540, 629, 718, 805, 892, 978, 1065].map((x): [number, number] => [x, 74]),
      [1150, 102],
    ],
  },
  {
    top: 841,
    high: 83,
    keys: [
      [212, 100],
      ...[320, 404, 491, 577, 666, 756, 845, 932, 1017].map((x): [number, number] => [x, 76]),
      [1108, 115],
    ],
  },
  { top: 939, high: 80, keys: [[283, 868]] },
];
const KEYS = ROWS.flatMap(({ top, high, keys }) => keys.map(([left, wide]) => ({ left, top, wide, high })));
const TOP = 570;
const SIZE = [1412, 460] as const;
/** How far a key goes down, in pixels of the picture, and for how long, in milliseconds. */
const DEEP = 9;
const HOLD = 70;

/** Moves the keys of the photographed machine. */
export class Keyboard {
  readonly canvas = document.createElement('canvas');
  private readonly context: CanvasRenderingContext2D;
  private readonly machine: HTMLImageElement;
  private since = 0;

  constructor(machine: HTMLImageElement) {
    this.machine = machine;
    this.canvas.className = 'pressed';
    [this.canvas.width, this.canvas.height] = SIZE;
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    this.context = context;
  }

  /** Two fingers go down somewhere else, if the last two have been there long enough. */
  press(now: number) {
    if (now - this.since < HOLD || !this.machine.complete) return;
    this.since = now;
    this.rest();
    for (let finger = 0; finger < 2; finger++) this.down(KEYS[Math.floor(Math.random() * KEYS.length)]);
  }

  rest() {
    this.context.clearRect(0, 0, ...SIZE);
  }

  private down({ left, top, wide, high }: (typeof KEYS)[number]) {
    const { context } = this;
    context.save();
    context.beginPath();
    context.roundRect(left, top - TOP, wide, high, 18);
    context.fillStyle = '#0b0a0b';
    context.fill();
    context.clip();
    context.filter = 'brightness(0.72)';
    context.drawImage(this.machine, left, top, wide, high, left, top - TOP + DEEP, wide, high);
    context.restore();
  }
}
