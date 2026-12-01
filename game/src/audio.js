// Sound for Emberkeeper: every note is synthesised with WebAudio —
// no audio files, no samples. Short square/triangle blips for events and
// a slow two-note lantern drone under play. The context is created lazily
// on the first user gesture, as browsers require.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  }

  tone(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  collect(combo) {
    // Pitch climbs with the combo so a long chain sounds like a run up a ladder.
    const base = 520 + Math.min(combo, 24) * 22;
    this.tone(base, 0.09, 'square', 0.07);
    this.tone(base * 1.5, 0.12, 'square', 0.05, null, 0.05);
  }

  graze() {
    this.tone(1180, 0.06, 'sawtooth', 0.035, 1560);
  }

  hurt() {
    this.tone(220, 0.28, 'sawtooth', 0.11, 55);
    this.tone(110, 0.34, 'triangle', 0.1, 40, 0.03);
  }

  waveStart() {
    this.tone(392, 0.1, 'square', 0.06);
    this.tone(523, 0.1, 'square', 0.06, null, 0.09);
    this.tone(659, 0.16, 'square', 0.07, null, 0.18);
  }

  waveClear() {
    this.tone(659, 0.09, 'triangle', 0.08);
    this.tone(784, 0.09, 'triangle', 0.08, null, 0.08);
    this.tone(988, 0.2, 'triangle', 0.09, null, 0.16);
  }

  gameOver() {
    this.tone(392, 0.22, 'triangle', 0.09);
    this.tone(330, 0.22, 'triangle', 0.09, null, 0.2);
    this.tone(262, 0.42, 'triangle', 0.1, null, 0.4);
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    // A slow minor arpeggio, quiet enough to sit under the blips.
    const notes = [196, 247, 294, 392, 294, 247];
    this.musicTimer = window.setInterval(() => {
      const f = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      this.tone(f, 0.34, 'triangle', 0.028);
      if (this.musicStep % 4 === 0) this.tone(f / 2, 0.5, 'sine', 0.03);
    }, 340);
  }

  stopMusic() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}
