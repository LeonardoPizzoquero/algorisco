/** The clatter of the machine, made from noise. Silent until it is turned on. */
export class Clatter {
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  private last = 0;
  on = false;

  toggle(): boolean {
    this.on = !this.on;
    if (this.on && !this.context) {
      this.context = new AudioContext();
      this.noise = this.context.createBuffer(1, this.context.sampleRate * 0.05, this.context.sampleRate);
      const wave = this.noise.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * Math.exp((-7 * i) / wave.length);
    }
    void this.context?.resume();
    return this.on;
  }

  key() {
    if (!this.on || !this.context || !this.noise || this.context.currentTime - this.last < 0.035) return;
    this.last = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = 0.75 + Math.random() * 0.5;
    const body = this.context.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.value = 1700 + Math.random() * 900;
    const volume = this.context.createGain();
    volume.gain.value = 0.35;
    source.connect(body).connect(volume).connect(this.context.destination);
    source.start();
  }

  bell() {
    if (!this.on || !this.context) return;
    const tone = this.context.createOscillator();
    tone.frequency.value = 2100;
    const volume = this.context.createGain();
    volume.gain.setValueAtTime(0.18, this.context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + 1.2);
    tone.connect(volume).connect(this.context.destination);
    tone.start();
    tone.stop(this.context.currentTime + 1.3);
  }
}
