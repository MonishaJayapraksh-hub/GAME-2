/**
 * Lightweight Web Audio synthesizer for Fresnel Planimeter sound effects.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastTick = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration, type = 'sine', gainVal = 0.06, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  traceTick() {
    const now = performance.now();
    if (now - this.lastTick < 95) return;
    this.lastTick = now;
    this.tone(520 + Math.random() * 80, 0.04, 'triangle', 0.018);
  }

  closeLoop() {
    this.tone(440, 0.14, 'sine', 0.05);
    this.tone(660, 0.22, 'sine', 0.045, 0.07);
  }

  win() {
    this.tone(523.25, 0.25, 'sine', 0.055, 0);
    this.tone(659.25, 0.25, 'sine', 0.055, 0.09);
    this.tone(783.99, 0.42, 'sine', 0.06, 0.18);
  }

  lose() {
    this.tone(185, 0.35, 'sawtooth', 0.03, 0);
    this.tone(138.59, 0.45, 'sawtooth', 0.03, 0.12);
  }

  reset() {
    this.tone(320, 0.08, 'sine', 0.03);
  }
}

export const sound = new SoundEngine();
