// LUMEN DRIFT — SoundEngine. Every sound is synthesised with WebAudio:
// no audio files, no network, nothing to load. A tiny bass-pulse loop keeps
// the arcade hum going while the game runs.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Browsers only let audio start after a user gesture; call from the first
  // key/click handler and it becomes a no-op afterwards.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone({ freq = 440, freqEnd = null, dur = 0.12, type = 'square', vol = 0.2, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.25, delay = 0, low = 400 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone({ freq: 880, freqEnd: 220, dur: 0.08, type: 'square', vol: 0.08 }); }
  enemyDie() {
    this.noise({ dur: 0.22, vol: 0.22, low: 900 });
    this.tone({ freq: 320, freqEnd: 60, dur: 0.22, type: 'sawtooth', vol: 0.14 });
  }
  playerDie() {
    this.noise({ dur: 0.6, vol: 0.3, low: 600 });
    this.tone({ freq: 220, freqEnd: 30, dur: 0.6, type: 'sawtooth', vol: 0.2 });
  }
  pickup() { this.tone({ freq: 660, dur: 0.07, type: 'sine', vol: 0.16 }); this.tone({ freq: 990, dur: 0.1, type: 'sine', vol: 0.16, delay: 0.06 }); }
  overcharge() {
    this.tone({ freq: 523, dur: 0.09, type: 'triangle', vol: 0.2 });
    this.tone({ freq: 659, dur: 0.09, type: 'triangle', vol: 0.2, delay: 0.08 });
    this.tone({ freq: 784, dur: 0.16, type: 'triangle', vol: 0.2, delay: 0.16 });
  }
  dash() { this.noise({ dur: 0.12, vol: 0.12, low: 2400 }); }
  waveHorn() {
    this.tone({ freq: 196, dur: 0.3, type: 'triangle', vol: 0.2 });
    this.tone({ freq: 294, dur: 0.4, type: 'triangle', vol: 0.2, delay: 0.18 });
  }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.14, type: 'triangle', vol: 0.16, delay: i * 0.09 }));
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.18, delay: i * 0.22 }));
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 0, 55, 0, 65.4, 0, 49, 0, 55, 0, 55, 0, 73.4, 65.4, 49, 58.3];
    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const f = bass[this.musicStep % bass.length];
      this.musicStep++;
      if (f) this.tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.09 });
    }, 170);
  }

  stopMusic() {
    if (this.musicTimer) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
