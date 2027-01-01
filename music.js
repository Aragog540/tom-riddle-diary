/* =====================================================================
   music.js — Enchanted Candlelit Celesta Waltz (Original Web Audio Score)
   - Original eerie 3/4 gothic music-box melody in E minor / harmonic minor
   - Synthesized bell-like celesta overtones + warm low string pad
   - Procedural cavernous hall reverb (ConvolverNode)
   - Zero external MP3s, instant load, subtle fade-in & toggle
   ===================================================================== */

// Frequencies (Hz) in E natural/harmonic minor
const N = {
  E2: 82.41, B2: 123.47, C3: 130.81, D3: 146.83, DS3: 155.56,
  E3: 164.81, FS3: 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, DS4: 311.13, E4: 329.63, F4: 349.23,
  FS4: 369.99, G4: 392.0, GS4: 415.3, A4: 440.0, AS4: 466.16,
  B4: 493.88, C5: 523.25, D5: 587.33, DS5: 622.25, E5: 659.25,
  FS5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
};

// Original delicate 3/4 waltz motif (beats: 0.5 = eighth, 1 = quarter, 2 = half, 3 = dotted half)
// Atmospheric dark-academia mystery — dreamy, fragile, antique music-box feel.
const MELODY_PHRASES = [
  // Phrase A — quiet wondering
  [
    [N.B4, 1.5], [N.E5, 0.5], [N.G5, 1.0],
    [N.FS5, 2.0], [N.E5, 1.0],
    [N.B4, 1.0], [N.C5, 1.0], [N.A4, 1.0],
    [N.B4, 3.0],
  ],
  // Phrase B — bittersweet turn
  [
    [N.B4, 1.0], [N.E5, 1.0], [N.G5, 0.5], [N.FS5, 0.5],
    [N.E5, 2.0], [N.B5, 1.0],
    [N.A5, 2.0], [N.FS5, 1.0],
    [N.DS5, 2.0], [N.B4, 1.0],
  ],
  // Phrase C — whisper answer
  [
    [N.E5, 1.5], [N.G5, 0.5], [N.FS5, 1.0],
    [N.E5, 1.5], [N.B4, 0.5], [N.C5, 1.0],
    [N.A4, 1.5], [N.B4, 0.5], [N.C5, 1.0],
    [N.B4, 3.0],
  ],
  // Phrase D — quiet candlelit resolution
  [
    [N.G4, 1.0], [N.B4, 1.0], [N.E5, 1.0],
    [N.DS5, 1.5], [N.E5, 0.5], [N.FS5, 1.0],
    [N.E5, 1.5], [N.C5, 0.5], [N.A4, 1.0],
    [N.B4, 3.0],
  ],
];

// Gentle bass drone chords matching each phrase
const PAD_CHORDS = [
  [N.E3, N.B3, N.G4],
  [N.C3, N.G3, N.E4],
  [N.A3, N.E4, N.C5],
  [N.B2, N.FS3, N.DS4],
];

export class EnchantedMusicBox {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.running = false;
    this.muted = true;
    this.timer = null;
    this.phraseIdx = 0;
    this.beatSeconds = 0.62; // ~97 BPM gentle floating waltz
  }

  init(audioCtx) {
    if (this.ctx) return;
    this.ctx = audioCtx;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;

    // Warm low-pass softener so bells sound antique and intimate, never harsh
    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = "lowpass";
    toneFilter.frequency.value = 2600;

    // Procedural stone-hall reverb impulse
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._createImpulse(2.9, 2.6);

    const wet = this.ctx.createGain();
    wet.gain.value = 0.52;
    const dry = this.ctx.createGain();
    dry.gain.value = 0.62;

    toneFilter.connect(dry);
    toneFilter.connect(this.reverb);
    this.reverb.connect(wet);
    dry.connect(this.master);
    wet.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.inputNode = toneFilter;
  }

  _createImpulse(durationSec, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.6;
      }
    }
    return impulse;
  }

  playCelestaNote(freq, startTime, durationSec, volume = 0.14) {
    // Fundamental sine (warm bell core)
    const osc1 = this.ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, startTime);

    // Subtle music-box tine harmonic (octave + tiny shimmer detune)
    const osc2 = this.ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2.002, startTime);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.0, startTime);
    overtoneGain.gain.linearRampToValueAtTime(volume * 0.24, startTime + 0.012);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.min(durationSec * 0.8, 1.35));

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.018);
    env.gain.exponentialRampToValueAtTime(volume * 0.36, startTime + 0.24);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + durationSec + 1.15);

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(this.inputNode);
    env.connect(this.inputNode);

    const stopAt = startTime + durationSec + 1.3;
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  playWarmPad(freqs, startTime, durationSec) {
    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 620;
    padFilter.connect(this.inputNode);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.032, startTime + 1.4);
    env.gain.setValueAtTime(0.032, startTime + Math.max(1.6, durationSec - 1.5));
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + durationSec + 1.4);
    env.connect(padFilter);

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, startTime);
      osc.detune.value = (idx - 1) * 5;
      osc.connect(env);
      osc.start(startTime);
      osc.stop(startTime + durationSec + 1.6);
    });
  }

  _scheduleNextPhrase() {
    if (!this.running || !this.ctx) return;

    const phrase = MELODY_PHRASES[this.phraseIdx % MELODY_PHRASES.length];
    const chord = PAD_CHORDS[this.phraseIdx % PAD_CHORDS.length];
    const now = this.ctx.currentTime + 0.08;

    let offset = 0;
    let totalDur = 0;
    for (const [freq, beats] of phrase) {
      const dur = beats * this.beatSeconds;
      this.playCelestaNote(freq, now + offset, dur, 0.13);
      // Soft delicate lower harmony accent on downbeats
      if (offset === 0) {
        this.playCelestaNote(freq * 0.5, now + offset, dur * 1.3, 0.075);
      }
      offset += dur;
      totalDur += dur;
    }

    this.playWarmPad(chord, now, totalDur);
    this.phraseIdx++;

    // Gentle pause between phrases so it breathes like a real music box
    this.timer = setTimeout(() => this._scheduleNextPhrase(), (totalDur + 0.45) * 1000);
  }

  setEnabled(enabled) {
    this.muted = !enabled;
    if (!this.ctx || !this.master) return;

    if (enabled) {
      if (!this.running) {
        this.running = true;
        this._scheduleNextPhrase();
      }
      this.master.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.9);
    } else {
      this.master.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.45);
    }
  }
}
