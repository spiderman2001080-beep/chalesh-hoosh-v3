import { VazhehMusicStyle } from '../types/vazheh';

/**
 * Lightweight, battery-friendly Web Audio synthesizer dedicated to VazhehChin.
 * Each of the 8 worlds has its own musical scale, tempo, timbre, and bass pattern.
 * Respects app-wide separate music/SFX toggles & volumes.
 */

interface StyleProfile {
  notes: number[];
  bass: number[];
  wave: OscillatorType;
  bassWave: OscillatorType;
  tempoMs: number;
  noteDur: number;
  gainMul: number;
}

const CHAPTER_MUSIC_PROFILES: Record<VazhehMusicStyle, StyleProfile> = {
  // Garden: warm Persian-inspired sunlit major/pentatonic lute
  garden_lute: {
    notes: [293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 440.0, 523.25, 440.0, 392.0, 329.63],
    bass: [146.83, 0, 0, 196.0, 0, 0, 146.83, 0, 0, 220.0, 0, 0],
    wave: 'triangle',
    bassWave: 'sine',
    tempoMs: 520,
    noteDur: 0.44,
    gainMul: 0.048,
  },
  // Ice: sparkling high crystalline bell arpeggios
  ice_crystal: {
    notes: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 880.0],
    bass: [130.81, 0, 0, 0, 196.0, 0, 0, 0],
    wave: 'sine',
    bassWave: 'sine',
    tempoMs: 620,
    noteDur: 0.58,
    gainMul: 0.036,
  },
  // Ancient: Persian Dastgah-inspired Hijaz/Shur santoor shimmer
  ancient_santoor: {
    notes: [293.66, 311.13, 369.99, 392.0, 440.0, 392.0, 369.99, 311.13, 293.66, 392.0],
    bass: [146.83, 0, 146.83, 0, 196.0, 0, 146.83, 0, 220.0, 0],
    wave: 'triangle',
    bassWave: 'triangle',
    tempoMs: 470,
    noteDur: 0.34,
    gainMul: 0.045,
  },
  // Forest: dreamy ethereal minor harp
  forest_harp: {
    notes: [261.63, 311.13, 392.0, 466.16, 392.0, 311.13, 293.66, 349.23, 440.0, 349.23],
    bass: [130.81, 0, 0, 155.56, 0, 0, 146.83, 0, 0, 174.61],
    wave: 'sine',
    bassWave: 'sine',
    tempoMs: 560,
    noteDur: 0.52,
    gainMul: 0.044,
  },
  // Fire: warm rhythmic desert/ember pulse
  fire_perc: {
    notes: [220.0, 220.0, 261.63, 293.66, 220.0, 329.63, 293.66, 261.63],
    bass: [110.0, 0, 110.0, 0, 130.81, 0, 110.0, 146.83],
    wave: 'triangle',
    bassWave: 'sawtooth',
    tempoMs: 430,
    noteDur: 0.28,
    gainMul: 0.038,
  },
  // Galaxy: wide floating cosmic synth pads
  galaxy_synth: {
    notes: [246.94, 369.99, 440.0, 493.88, 369.99, 329.63, 493.88, 554.37],
    bass: [123.47, 0, 0, 0, 110.0, 0, 0, 0],
    wave: 'sine',
    bassWave: 'triangle',
    tempoMs: 740,
    noteDur: 0.72,
    gainMul: 0.042,
  },
  // Palace: regal baroque-style golden chimes
  palace_chime: {
    notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33, 783.99, 659.25],
    bass: [196.0, 0, 246.94, 0, 293.66, 0, 220.0, 0, 196.0, 0],
    wave: 'triangle',
    bassWave: 'sine',
    tempoMs: 510,
    noteDur: 0.42,
    gainMul: 0.044,
  },
  // Ocean: gentle rolling marimba waves
  ocean_marimba: {
    notes: [329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 349.23, 440.0],
    bass: [164.81, 0, 0, 196.0, 0, 0, 174.61, 0],
    wave: 'sine',
    bassWave: 'sine',
    tempoMs: 590,
    noteDur: 0.48,
    gainMul: 0.045,
  },
};

class VazhehAudioEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private activeStyle: VazhehMusicStyle | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private vibrationEnabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public sync(opts: {
    sfxEnabled: boolean;
    musicEnabled: boolean;
    sfxVolume: number;
    musicVolume: number;
    vibrationEnabled: boolean;
  }): void {
    this.sfxEnabled = opts.sfxEnabled;
    this.musicEnabled = opts.musicEnabled;
    this.sfxVolume = opts.sfxVolume;
    this.musicVolume = opts.musicVolume;
    this.vibrationEnabled = opts.vibrationEnabled;
    if (!this.musicEnabled) {
      this.stopMusic();
    } else if (this.activeStyle && this.timer === null) {
      this.startChapterMusic(this.activeStyle);
    }
  }

  public vibrate(ms: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore unsupported vibration
      }
    }
  }

  private playTone(
    freq: number,
    dur: number,
    wave: OscillatorType,
    gainPeak: number,
    offset = 0,
    slideTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || gainPeak <= 0.0005) return;
    const now = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public playLetterSelect(index: number): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880];
    const freq = scale[Math.min(index, scale.length - 1)];
    this.playTone(freq, 0.085, 'sine', 0.12 * this.sfxVolume, 0, freq * 1.06);
    this.vibrate(10);
  }

  public playWordFound(streak = 1): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.14 * this.sfxVolume;
    const boost = Math.min(streak - 1, 5) * 28;
    this.playTone(523.25 + boost, 0.13, 'triangle', v, 0);
    this.playTone(659.25 + boost, 0.14, 'triangle', v, 0.065);
    this.playTone(783.99 + boost, 0.24, 'sine', v * 1.05, 0.13);
    this.vibrate([18, 22, 24]);
  }

  public playExtraWord(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.13 * this.sfxVolume;
    this.playTone(740, 0.09, 'sine', v, 0);
    this.playTone(987.77, 0.11, 'sine', v, 0.06);
    this.playTone(1318.5, 0.22, 'triangle', v * 0.85, 0.12);
    this.vibrate(16);
  }

  public playWrongWord(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.11 * this.sfxVolume;
    this.playTone(230, 0.12, 'triangle', v, 0, 175);
    this.playTone(175, 0.18, 'sine', v * 0.85, 0.07, 130);
    this.vibrate([30, 25, 30]);
  }

  public playShuffle(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.1 * this.sfxVolume;
    this.playTone(440, 0.06, 'sine', v, 0, 620);
    this.playTone(620, 0.06, 'sine', v, 0.05, 490);
  }

  public playHint(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.13 * this.sfxVolume;
    this.playTone(587.33, 0.1, 'sine', v, 0);
    this.playTone(880, 0.24, 'triangle', v, 0.08);
    this.vibrate(18);
  }

  public playLevelComplete(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.15 * this.sfxVolume;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      this.playTone(freq, i === 4 ? 0.42 : 0.14, 'triangle', v, i * 0.085);
    });
    this.vibrate([25, 35, 25, 35, 65]);
  }

  public playChapterComplete(): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const v = 0.16 * this.sfxVolume;
    [392, 523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5].forEach((freq, i) => {
      this.playTone(freq, i === 7 ? 0.65 : 0.16, 'triangle', v, i * 0.1);
    });
    this.vibrate([40, 45, 40, 45, 90]);
  }

  public startChapterMusic(style: VazhehMusicStyle): void {
    if (this.activeStyle === style && this.timer !== null) return;
    this.stopMusic();
    this.activeStyle = style;
    if (!this.musicEnabled || this.musicVolume <= 0) return;
    if (typeof window === 'undefined') return;
    const profile = CHAPTER_MUSIC_PROFILES[style];
    this.step = 0;

    this.timer = window.setInterval(() => {
      if (!this.musicEnabled || this.musicVolume <= 0) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const idx = this.step % profile.notes.length;
      const vol = profile.gainMul * this.musicVolume;
      this.playTone(profile.notes[idx], profile.noteDur, profile.wave, vol);
      const b = profile.bass[idx % profile.bass.length];
      if (b > 0) {
        this.playTone(
          b,
          profile.noteDur * 1.15,
          profile.bassWave,
          vol * (profile.bassWave === 'sawtooth' ? 0.35 : 0.58),
        );
      }
      this.step += 1;
    }, profile.tempoMs);
  }

  public stopMusic(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const vazhehAudio = new VazhehAudioEngine();
