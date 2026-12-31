import { AudioCueSpec, GameSettings } from '../types/game';

class QuizAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private isUnlocked = false;
  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private vibrationEnabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncSettings(settings: GameSettings): void {
    this.sfxEnabled = settings.sfxEnabled;
    this.musicEnabled = settings.musicEnabled;
    this.sfxVolume = settings.sfxVolume;
    this.musicVolume = settings.musicVolume;
    this.vibrationEnabled = settings.vibrationEnabled;

    if (this.musicEnabled && this.isUnlocked) {
      this.startMusic();
    } else if (!this.musicEnabled) {
      this.stopMusic();
    }
  }

  public unlock(): void {
    this.isUnlocked = true;
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled) {
      this.startMusic();
    }
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported vibration errors
      }
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainAmount = 0.14,
    startOffset = 0,
    slideToFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainAmount, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playAudioCue(spec: AudioCueSpec): void {
    this.unlock();
    const v = 0.22;
    const gapSec = (spec.gapMs ?? 250) / 1000;
    const wave = spec.wave ?? 'triangle';
    spec.notes.forEach((freq, idx) => {
      const dur = spec.durations?.[idx] ?? 0.16;
      this.playTone(freq, dur, wave, v, idx * gapSec);
    });
  }

  public playClick(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    this.playTone(540, 0.075, 'triangle', 0.12 * this.sfxVolume, 0, 720);
  }

  public playQuizzyTap(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.13 * this.sfxVolume;
    this.playTone(587.33, 0.09, 'sine', v, 0, 880);
    this.playTone(880, 0.12, 'triangle', v * 0.8, 0.07, 1174.66);
    this.vibrate(18);
  }

  public playLaugh(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.12 * this.sfxVolume;
    [660, 780, 660, 880].forEach((n, i) => {
      this.playTone(n, 0.08, 'sine', v, i * 0.085, n * 1.15);
    });
    this.vibrate([15, 30, 15]);
  }

  public playCoin(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.14 * this.sfxVolume;
    this.playTone(987.77, 0.09, 'sine', v, 0);
    this.playTone(1318.51, 0.22, 'sine', v, 0.075);
    this.vibrate(20);
  }

  public playChestOpen(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.16 * this.sfxVolume;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.playTone(n, 0.24, 'triangle', v, i * 0.07);
    });
    this.vibrate([25, 30, 45]);
  }

  public playBossHit(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.18 * this.sfxVolume;
    this.playTone(220, 0.14, 'sawtooth', v * 0.8, 0, 90);
    this.playTone(660, 0.16, 'triangle', v, 0.05, 880);
    this.vibrate([35, 25, 35]);
  }

  public playCorrect(streak = 1): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.16 * this.sfxVolume;
    const boost = Math.min(streak - 1, 4) * 35;
    this.playTone(523.25 + boost, 0.14, 'triangle', v, 0);
    this.playTone(659.25 + boost, 0.14, 'triangle', v, 0.075);
    this.playTone(783.99 + boost, 0.22, 'sine', v * 1.1, 0.15);
    this.playTone(1046.5 + boost, 0.3, 'sine', v * 0.9, 0.23);
    this.vibrate([25, 35, 35]);
  }

  public playWrong(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.14 * this.sfxVolume;
    this.playTone(300, 0.18, 'sawtooth', v * 0.65, 0, 235);
    this.playTone(220, 0.26, 'triangle', v * 0.9, 0.12, 165);
    this.vibrate([60, 40, 60]);
  }

  public playTick(urgent = false): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = (urgent ? 0.09 : 0.05) * this.sfxVolume;
    this.playTone(urgent ? 940 : 680, 0.05, 'sine', v);
  }

  public playPowerup(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.13 * this.sfxVolume;
    this.playTone(440, 0.1, 'sine', v, 0);
    this.playTone(659.25, 0.1, 'triangle', v, 0.06);
    this.playTone(880, 0.16, 'sine', v, 0.12);
    this.playTone(1318.5, 0.24, 'sine', v * 0.7, 0.18);
    this.vibrate(25);
  }

  public playVictory(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.15 * this.sfxVolume;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
    const durs = [0.14, 0.14, 0.14, 0.22, 0.14, 0.45];
    notes.forEach((n, idx) => {
      this.playTone(n, durs[idx], 'triangle', v, times[idx]);
    });
    this.vibrate([40, 50, 40, 50, 80]);
  }

  public startMusic(): void {
    if (this.musicTimer !== null || !this.musicEnabled || this.musicVolume <= 0) return;
    const melody = [
      261.63, 329.63, 392.0, 493.88,
      392.0, 329.63, 293.66, 392.0,
      220.0, 261.63, 329.63, 392.0,
      293.66, 349.23, 440.0, 392.0,
    ];
    const bass = [
      130.81, 0, 196.0, 0,
      146.83, 0, 196.0, 0,
      110.0, 0, 164.81, 0,
      146.83, 0, 174.61, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || this.musicVolume <= 0 || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const step = this.musicStep % melody.length;
      const vol = 0.052 * this.musicVolume;
      this.playTone(melody[step], 0.36, 'sine', vol);
      if (bass[step] > 0) {
        this.playTone(bass[step], 0.42, 'triangle', vol * 0.6);
      }
      this.musicStep += 1;
    }, 390);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new QuizAudioEngine();
