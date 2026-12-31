interface SuiteAudioCfg {
  sfxEnabled: boolean;
  sfxVolume: number;
  vibrationEnabled: boolean;
}

class SuiteAudioEngine {
  private ctx: AudioContext | null = null;
  private cfg: SuiteAudioCfg = {
    sfxEnabled: true,
    sfxVolume: 0.7,
    vibrationEnabled: true,
  };

  sync(cfg: SuiteAudioCfg) {
    this.cfg = cfg;
  }

  private ensureCtx(): AudioContext | null {
    if (!this.cfg.sfxEnabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur = 0.09, wave: OscillatorType = 'sine', delay = 0, volScale = 0.2) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    const peak = Math.max(0.01, Math.min(0.35, this.cfg.sfxVolume * volScale));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private buzz(ms: number) {
    if (!this.cfg.vibrationEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore
    }
  }

  tap() {
    this.tone(520, 0.055, 'triangle', 0, 0.14);
  }

  flip() {
    this.tone(360, 0.05, 'sine', 0, 0.12);
    this.tone(540, 0.055, 'triangle', 0.03, 0.1);
  }

  match() {
    this.tone(523.25, 0.1, 'triangle', 0, 0.2);
    this.tone(659.25, 0.12, 'triangle', 0.07, 0.22);
    this.tone(783.99, 0.18, 'sine', 0.14, 0.22);
    this.buzz(14);
  }

  clue() {
    this.tone(587.33, 0.09, 'sine', 0, 0.18);
    this.tone(880, 0.16, 'triangle', 0.07, 0.2);
    this.buzz(12);
  }

  lockClick() {
    this.tone(280, 0.04, 'square', 0, 0.08);
  }

  unlock() {
    this.tone(440, 0.09, 'triangle', 0, 0.2);
    this.tone(554.37, 0.1, 'triangle', 0.08, 0.2);
    this.tone(659.25, 0.12, 'triangle', 0.16, 0.22);
    this.tone(880, 0.24, 'sine', 0.24, 0.24);
    this.buzz(24);
  }

  hint() {
    this.tone(660, 0.1, 'sine', 0, 0.16);
    this.tone(990, 0.16, 'sine', 0.08, 0.14);
  }

  wrong() {
    this.tone(220, 0.14, 'sawtooth', 0, 0.11);
    this.tone(175, 0.2, 'sawtooth', 0.09, 0.1);
    this.buzz(28);
  }

  complete() {
    this.tone(523.25, 0.12, 'triangle', 0, 0.22);
    this.tone(659.25, 0.12, 'triangle', 0.09, 0.22);
    this.tone(783.99, 0.14, 'triangle', 0.18, 0.22);
    this.tone(1046.5, 0.34, 'sine', 0.28, 0.26);
    this.buzz(35);
  }
}

export const suiteAudio = new SuiteAudioEngine();
