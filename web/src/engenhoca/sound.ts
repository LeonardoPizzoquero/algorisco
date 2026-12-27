import type { Look, Sound } from './film.ts';

/** The notes of the xylophone, from the first bar. */
const NOTES = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349.3, 2637];
const METAL: Look[] = ['nail', 'rim', 'hub', 'lever'];

/** The knocks of the machine, made when they are needed: no recordings. */
export class Band {
  private context: AudioContext | undefined;
  private hiss: AudioBuffer | undefined;
  on = true;

  /** Browsers let a page make sounds only after a click. */
  start() {
    if (!this.context) {
      this.context = new AudioContext();
      this.hiss = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const wave = this.hiss.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    void this.context.resume();
  }

  stop() {
    void this.context?.suspend();
  }

  private tone(pitch: number, force: number, long: number, shape: OscillatorType = 'sine', later = 0) {
    const { context } = this;
    if (!context) return;
    const at = context.currentTime + later;
    const voice = context.createOscillator();
    voice.type = shape;
    voice.frequency.value = pitch;
    const volume = context.createGain();
    volume.gain.setValueAtTime(force, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
    voice.connect(volume).connect(context.destination);
    voice.start(at);
    voice.stop(at + long);
  }

  private knock(pitch: number, force: number, long: number, narrow = 2) {
    const { context, hiss } = this;
    if (!context || !hiss) return;
    const source = context.createBufferSource();
    source.buffer = hiss;
    const body = context.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.value = pitch;
    body.Q.value = narrow;
    const volume = context.createGain();
    volume.gain.setValueAtTime(force, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + long);
    source.connect(body).connect(volume).connect(context.destination);
    source.start(0, Math.random() * 0.8, long);
  }

  hit({ look, force, tint }: Sound) {
    if (!this.on) return;
    if (look === 'bar') {
      const note = NOTES[tint % NOTES.length];
      this.tone(note, 0.1 + 0.16 * force, 0.9);
      this.tone(note * 3.01, 0.05 * force, 0.18);
      this.knock(3200, 0.12 * force, 0.03);
    } else if (look === 'domino') {
      this.knock(1500 + 90 * (tint % 8), 0.5, 0.05, 5);
      this.tone(420 + 20 * (tint % 8), 0.07, 0.05, 'triangle');
    } else if (look === 'weight') {
      this.tone(660, 0.1 * force + 0.05, 0.7);
      this.tone(1720, 0.05, 0.35);
    } else if (METAL.includes(look)) {
      this.tone(1900 + 130 * (tint % 6), 0.05 + 0.07 * force, 0.16);
      this.knock(4200, 0.12 * force, 0.03);
    } else {
      // Wood.
      this.knock(700, 0.25 + 0.6 * force, 0.07, 3);
      this.tone(150 + 60 * force, 0.18 * force + 0.05, 0.09, 'triangle');
    }
  }

  /** Thousands of marbles on glass, for this many seconds. */
  pour(seconds: number) {
    const { context, hiss } = this;
    if (!this.on || !context || !hiss) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const body = context.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.setValueAtTime(5200, now);
    body.frequency.linearRampToValueAtTime(3000, now + seconds);
    body.Q.value = 0.7;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.11, now + 1.2);
    volume.gain.setValueAtTime(0.11, now + seconds * 0.62);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + seconds * 0.95);
    source.connect(body).connect(volume).connect(context.destination);
    source.start();
    source.stop(now + seconds);
    for (let at = 0.3; at < seconds * 0.85; at += 0.012 + Math.random() * 0.03) {
      this.tone(2400 + Math.random() * 3200, 0.012 + Math.random() * 0.02, 0.05, 'sine', at);
    }
  }

  /** The picture is ready. */
  cheer() {
    if (!this.on) return;
    [0, 2, 3, 5].forEach((note, i) => this.tone(NOTES[note], 0.16, 1.4, 'sine', i * 0.13));
  }
}
