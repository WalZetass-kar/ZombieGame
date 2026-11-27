import { AudioSettings, WeatherType, WeaponSwingStyle, ZombieArchetype } from './types';

export type MusicIntensity = 'menu' | 'calm' | 'explore' | 'tense' | 'combat' | 'siege' | 'boss';

export interface SpatialAudioParams {
  gainScale: number; // 0..1 distance attenuation
  pan: number; // -1 (left) .. +1 (right)
}

/**
 * Computes spatial attenuation and stereo panning for a sound source relative to the player.
 * Distant sounds naturally grow quieter and pan left/right in 2D isometric screen space.
 */
export function computeSpatialAudio(
  sourceX: number,
  sourceZ: number,
  listenerX: number,
  listenerZ: number,
  maxDist = 28
): SpatialAudioParams {
  const dx = sourceX - listenerX;
  const dz = sourceZ - listenerZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1.5) return { gainScale: 1, pan: 0 };
  if (dist >= maxDist) return { gainScale: 0, pan: 0 };
  const normalized = 1 - (dist - 1.5) / (maxDist - 1.5);
  const gainScale = Math.max(0, Math.min(1, normalized * normalized));
  // In isometric projection, screen-right corresponds to (+dx - dz)
  const isoRight = (dx - dz) / Math.max(4, dist);
  const pan = Math.max(-0.85, Math.min(0.85, isoRight * 0.85));
  return { gainScale, pan };
}

type CanonicalMusicState = 'menu' | 'explore' | 'tense' | 'siege' | 'boss';

function normalizeMusicState(intensity: MusicIntensity): CanonicalMusicState {
  if (intensity === 'menu') return 'menu';
  if (intensity === 'boss') return 'boss';
  if (intensity === 'siege' || intensity === 'combat') return 'siege';
  if (intensity === 'tense') return 'tense';
  return 'explore';
}

// Multi-Bus Procedural Web Audio Engine with 5 Dynamic BGM States, Spatial Panning & Concurrency Limiter
class SurvivalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicStateFadeGain: GainNode | null = null;

  private weatherNoiseNode: AudioBufferSourceNode | null = null;
  private weatherFilterNode: BiquadFilterNode | null = null;
  private weatherGainNode: GainNode | null = null;
  private ambientPadOsc1: OscillatorNode | null = null;
  private ambientPadOsc2: OscillatorNode | null = null;
  private ambientSubGain: GainNode | null = null;

  private musicTimerId: number | null = null;
  private musicStep = 0;
  private currentMusicState: CanonicalMusicState = 'menu';
  private pendingMusicState: CanonicalMusicState | null = null;
  private musicFadePhase: 'steady' | 'fading_out' | 'fading_in' = 'steady';
  private currentWeather: WeatherType = 'Cerah';
  private atmosphereActive = false;

  // Anti-stacking rate limiter per sound key (ms)
  private lastPlayedAt = new Map<string, number>();

  public isMuted = false;
  public masterVolume = 0.78;
  public sfxVolume = 0.88;
  public ambientVolume = 0.58;
  public musicVolume = 0.45;

  public getSettings(): AudioSettings {
    return {
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      ambientVolume: this.ambientVolume,
      musicVolume: this.musicVolume,
      isMuted: this.isMuted,
    };
  }

  public getCurrentMusicState(): CanonicalMusicState {
    return this.currentMusicState;
  }

  public applySettings(settings: Partial<AudioSettings>): void {
    if (typeof settings.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, settings.masterVolume));
    }
    if (typeof settings.sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    }
    if (typeof settings.ambientVolume === 'number') {
      this.ambientVolume = Math.max(0, Math.min(1, settings.ambientVolume));
    }
    if (typeof settings.musicVolume === 'number') {
      this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    }
    if (typeof settings.isMuted === 'boolean') {
      this.isMuted = settings.isMuted;
    }
    this.syncBusGains();
  }

  public unlockAudio(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.startContinuousBeds(ctx);
    return true;
  }

  private canPlayRateLimited(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.lastPlayedAt.get(key) ?? 0;
    if (now - last < minIntervalMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private syncBusGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : this.masterVolume, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(this.ambientVolume, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.08);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.musicStateFadeGain = this.ctx.createGain();
        this.musicStateFadeGain.gain.value = 1.0;

        this.sfxGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.musicStateFadeGain.connect(this.musicGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.syncBusGains();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createSpatialOut(ctx: AudioContext, destination: AudioNode, pan = 0): AudioNode {
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(destination);
      return panner;
    }
    return destination;
  }

  private startContinuousBeds(ctx: AudioContext): void {
    if (!this.ambientGain) return;

    // 1. Looping filtered pink noise for tropical wind, foliage, rain & storm
    if (!this.weatherNoiseNode) {
      const length = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.14) * 0.55;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.value = 0.024;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);
      src.start();

      this.weatherNoiseNode = src;
      this.weatherFilterNode = filter;
      this.weatherGainNode = gain;
    }

    // 2. Warm dark survival harmonic drone pair (fifth interval)
    if (!this.ambientPadOsc1) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 55; // A1
      osc2.frequency.value = 82.41; // E2
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      gain.gain.value = 0.018;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);
      osc1.start();
      osc2.start();

      this.ambientPadOsc1 = osc1;
      this.ambientPadOsc2 = osc2;
      this.ambientSubGain = gain;
    }

    // 3. Adaptive 5-State Survival Soundtrack Sequencer (16th/8th step engine at 340ms)
    if (this.musicTimerId === null && typeof window !== 'undefined') {
      this.musicTimerId = window.setInterval(() => {
        this.tickDynamicMusic();
      }, 340);
    }
  }

  private playSynthVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    type: OscillatorType,
    peakGain: number,
    dur: number,
    cutoff: number,
    attack = 0.03
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playPercussionHit(
    ctx: AudioContext,
    dest: AudioNode,
    kind: 'kick' | 'snare' | 'hat',
    vol: number
  ): void {
    const now = ctx.currentTime;
    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.17);
    } else {
      const len = Math.floor(ctx.sampleRate * (kind === 'snare' ? 0.11 : 0.045));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = kind === 'snare' ? 'bandpass' : 'highpass';
      filter.frequency.value = kind === 'snare' ? 1400 : 5200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'snare' ? 0.11 : 0.04));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
    }
  }

  private tickDynamicMusic(): void {
    if (this.isMuted || this.musicVolume <= 0.01) return;
    if (!this.ctx || this.ctx.state !== 'running' || !this.musicStateFadeGain) return;

    const now = this.ctx.currentTime;
    // Smooth Fade-Out -> State Switch -> Fade-In transition
    if (this.pendingMusicState && this.pendingMusicState !== this.currentMusicState) {
      if (this.musicFadePhase === 'steady') {
        this.musicFadePhase = 'fading_out';
        this.musicStateFadeGain.gain.setTargetAtTime(0.02, now, 0.22);
        return;
      }
      if (this.musicFadePhase === 'fading_out' && this.musicStateFadeGain.gain.value <= 0.12) {
        this.currentMusicState = this.pendingMusicState;
        this.pendingMusicState = null;
        this.musicFadePhase = 'fading_in';
        this.musicStateFadeGain.gain.setTargetAtTime(1.0, now, 0.28);
      }
    } else if (this.musicFadePhase === 'fading_in' && this.musicStateFadeGain.gain.value >= 0.92) {
      this.musicFadePhase = 'steady';
    }

    const dest = this.musicStateFadeGain;
    const step = this.musicStep++;
    const state = this.currentMusicState;

    if (state === 'menu') {
      // Dark atmospheric menu arpeggio & slow warm bass pad
      const menuMelody = [220, 0, 0, 261.63, 0, 0, 246.94, 0, 196, 0, 0, 174.61, 0, 0, 164.81, 0];
      const menuBass = [73.42, 0, 0, 0, 0, 0, 0, 0, 65.41, 0, 0, 0, 0, 0, 0, 0];
      const m = menuMelody[step % 16];
      const b = menuBass[step % 16];
      if (m > 0) this.playSynthVoice(this.ctx, dest, m, 'triangle', 0.055, 0.85, 420, 0.08);
      if (b > 0) this.playSynthVoice(this.ctx, dest, b, 'sine', 0.08, 1.8, 160, 0.2);
      return;
    }

    if (!this.atmosphereActive) return;

    if (state === 'explore') {
      // Calm Indonesian-tinged minor pentatonic survival exploration (D minor pentatonic)
      const lead = [293.66, 0, 0, 349.23, 0, 329.63, 0, 0, 261.63, 0, 0, 220, 0, 0, 246.94, 0];
      const bass = [73.42, 0, 0, 0, 87.31, 0, 0, 0, 65.41, 0, 0, 0, 55.0, 0, 0, 0];
      const l = lead[step % 16];
      const b = bass[step % 16];
      if (l > 0) this.playSynthVoice(this.ctx, dest, l, 'triangle', 0.05, 0.72, 520, 0.06);
      if (b > 0) this.playSynthVoice(this.ctx, dest, b, 'sine', 0.07, 1.15, 190, 0.12);
    } else if (state === 'tense') {
      // Stalking pulse + minor second dissonance when zombies draw near
      const bass = [110, 0, 110, 0, 116.54, 0, 110, 0, 98, 0, 110, 0, 103.83, 0, 98, 0];
      const b = bass[step % 16];
      if (b > 0) this.playSynthVoice(this.ctx, dest, b, 'triangle', 0.09, 0.42, 320, 0.02);
      if (step % 4 === 0) this.playPercussionHit(this.ctx, dest, 'kick', 0.11);
      if (step % 8 === 4) this.playSynthVoice(this.ctx, dest, 311.13, 'sine', 0.035, 0.6, 500, 0.05);
    } else if (state === 'siege') {
      // High-adrenaline zombie siege / wave combat rhythm
      const riff = [82.41, 82.41, 98, 82.41, 110, 82.41, 98, 73.42, 82.41, 82.41, 116.54, 110, 98, 82.41, 73.42, 98];
      const freq = riff[step % 16];
      this.playSynthVoice(this.ctx, dest, freq, 'sawtooth', 0.11, 0.28, 520, 0.015);
      if (step % 2 === 0) this.playPercussionHit(this.ctx, dest, 'kick', 0.18);
      if (step % 4 === 2) this.playPercussionHit(this.ctx, dest, 'snare', 0.11);
      if (step % 2 === 1) this.playPercussionHit(this.ctx, dest, 'hat', 0.04);
    } else if (state === 'boss') {
      // Heavy ominous Boss Fight brass-saw + driving double-kick
      const bossBass = [61.74, 61.74, 73.42, 65.41, 61.74, 61.74, 82.41, 73.42];
      const bossHorn = [246.94, 0, 261.63, 0, 233.08, 0, 293.66, 246.94];
      this.playSynthVoice(this.ctx, dest, bossBass[step % 8], 'sawtooth', 0.15, 0.32, 380, 0.015);
      const horn = bossHorn[step % 8];
      if (horn > 0) this.playSynthVoice(this.ctx, dest, horn, 'sawtooth', 0.075, 0.55, 760, 0.04);
      this.playPercussionHit(this.ctx, dest, step % 2 === 0 ? 'kick' : 'hat', step % 2 === 0 ? 0.22 : 0.05);
      if (step % 4 === 2) this.playPercussionHit(this.ctx, dest, 'snare', 0.15);
    }
  }

  public updateAtmosphere(
    weather: WeatherType,
    timeOfDay: number,
    intensity: MusicIntensity,
    isPlaying: boolean
  ): void {
    this.atmosphereActive = isPlaying;
    this.currentWeather = weather;

    const targetState: CanonicalMusicState = isPlaying ? normalizeMusicState(intensity) : 'menu';
    if (targetState !== this.currentMusicState) {
      this.pendingMusicState = targetState;
    }

    if (!this.ctx || this.ctx.state !== 'running') return;
    this.startContinuousBeds(this.ctx);

    const now = this.ctx.currentTime;
    const isNight = timeOfDay < 5.5 || timeOfDay > 18.5;

    if (this.weatherGainNode && this.weatherFilterNode) {
      let targetGain = 0.024;
      let targetFreq = 520;
      if (!isPlaying) {
        targetGain = 0.014;
        targetFreq = 380;
      } else if (weather === 'Badai') {
        targetGain = 0.22;
        targetFreq = 1040;
      } else if (weather === 'Hujan') {
        targetGain = 0.135;
        targetFreq = 1280;
      } else if (weather === 'Kabut') {
        targetGain = 0.045;
        targetFreq = 320;
      } else if (weather === 'Mendung') {
        targetGain = 0.036;
        targetFreq = 460;
      }
      this.weatherGainNode.gain.setTargetAtTime(targetGain, now, 0.3);
      this.weatherFilterNode.frequency.setTargetAtTime(targetFreq, now, 0.3);
    }

    if (this.ambientPadOsc1 && this.ambientPadOsc2 && this.ambientSubGain) {
      const baseHz = targetState === 'boss' ? 49 : targetState === 'siege' ? 55 : isNight ? 58 : 65.41;
      this.ambientPadOsc1.frequency.setTargetAtTime(baseHz, now, 0.5);
      this.ambientPadOsc2.frequency.setTargetAtTime(baseHz * 1.5, now, 0.5);
      this.ambientSubGain.gain.setTargetAtTime(isPlaying ? (isNight ? 0.03 : 0.016) : 0.012, now, 0.35);
    }
  }

  public playThunder(): void {
    if (this.isMuted || !this.canPlayRateLimited('thunder', 2200)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.5));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(145, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    src.start(now);
  }

  public playButtonClick(): void {
    if (this.isMuted || !this.canPlayRateLimited('ui_btn', 45)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.startContinuousBeds(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.038);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playInventoryClick(): void {
    if (this.isMuted || !this.canPlayRateLimited('ui_inv', 50)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.045);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playChestOpen(): void {
    if (this.isMuted || !this.canPlayRateLimited('chest', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Metallic latch click + wooden lid creak
    const latch = ctx.createOscillator();
    const lGain = ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(520, now);
    latch.frequency.exponentialRampToValueAtTime(240, now + 0.05);
    lGain.gain.setValueAtTime(0.09, now);
    lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    latch.connect(lGain);
    lGain.connect(this.sfxGain);
    latch.start(now);
    latch.stop(now + 0.06);

    const creak = ctx.createOscillator();
    const cGain = ctx.createGain();
    creak.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    creak.frequency.setValueAtTime(140, now + 0.04);
    creak.frequency.linearRampToValueAtTime(210, now + 0.22);
    cGain.gain.setValueAtTime(0.001, now + 0.04);
    cGain.gain.linearRampToValueAtTime(0.09, now + 0.09);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    creak.connect(filter);
    filter.connect(cGain);
    cGain.connect(this.sfxGain);
    creak.start(now + 0.04);
    creak.stop(now + 0.26);
  }

  public playFootstep(onWetGround = false, isSprinting = false, isCrouching = false): void {
    if (this.isMuted || !this.canPlayRateLimited('step', 130)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.startContinuousBeds(ctx);
    const now = ctx.currentTime;
    const pitchJitter = 0.88 + Math.random() * 0.24;
    const vol = isCrouching ? 0.032 : isSprinting ? 0.14 : 0.085;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = onWetGround ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime((onWetGround ? 155 : 98) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.07);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // Grit/splash crunch micro-burst
    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = onWetGround ? 1900 : 750;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    noise.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playDodgeRoll(): void {
    if (this.isMuted || !this.canPlayRateLimited('dodge', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public playWeaponSwing(style: WeaponSwingStyle = 'slash'): void {
    if (this.isMuted || !this.canPlayRateLimited('swing', 90)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const dur = style === 'heavy' ? 0.2 : style === 'stab' ? 0.1 : 0.14;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI);
    }
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startHz = style === 'heavy' ? 420 : style === 'stab' ? 1400 : style === 'thrust' ? 920 : 840;
    const endHz = style === 'heavy' ? 140 : style === 'stab' ? 520 : 280;
    filter.frequency.setValueAtTime(startHz, now);
    filter.frequency.exponentialRampToValueAtTime(endHz, now + dur);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(style === 'heavy' ? 0.22 : 0.16, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    whoosh.connect(filter);
    filter.connect(wGain);
    wGain.connect(this.sfxGain);
    whoosh.start(now);

    // Subtle metallic blade ring for slash/thrust
    if (style === 'slash' || style === 'thrust') {
      const blade = ctx.createOscillator();
      const bGain = ctx.createGain();
      blade.type = 'triangle';
      blade.frequency.setValueAtTime(style === 'slash' ? 520 : 680, now);
      blade.frequency.exponentialRampToValueAtTime(160, now + 0.11);
      bGain.gain.setValueAtTime(0.06, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      blade.connect(bGain);
      bGain.connect(this.sfxGain);
      blade.start(now);
      blade.stop(now + 0.12);
    }
  }

  public playMeleeSwing(): void {
    this.playWeaponSwing('slash');
  }

  public playGunshot(isRifle = false, isShotgun = false): void {
    if (this.isMuted || !this.canPlayRateLimited('gun', 70)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const dur = isShotgun ? 0.34 : isRifle ? 0.25 : 0.17;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] =
        (Math.random() * 2 - 1) *
        Math.exp(-i / (ctx.sampleRate * (isShotgun ? 0.095 : isRifle ? 0.065 : 0.042)));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isShotgun ? 420 : isRifle ? 640 : 1040, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isShotgun ? 0.48 : isRifle ? 0.42 : 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    // Punchy low barrel thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(isShotgun ? 140 : 185, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.1);
    tGain.gain.setValueAtTime(isShotgun ? 0.35 : 0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    thump.connect(tGain);
    tGain.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.12);
  }

  public playReload(): void {
    if (this.isMuted || !this.canPlayRateLimited('reload', 200)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [520, 740, 960].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  public playHitImpact(isKill = false, isCrit = false, spatial?: SpatialAudioParams): void {
    if (this.isMuted || !this.canPlayRateLimited('hit', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const scale = spatial ? spatial.gainScale : 1;
    if (scale <= 0.02) return;
    const out = this.createSpatialOut(ctx, this.sfxGain, spatial?.pan ?? 0);
    const now = ctx.currentTime;

    // Flesh/impact thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isKill ? 150 : 122, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + (isKill ? 0.2 : 0.11));
    gain.gain.setValueAtTime((isKill ? 0.26 : 0.19) * scale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.21 : 0.12));
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.22);

    if (isCrit) {
      const crit = ctx.createOscillator();
      const cGain = ctx.createGain();
      crit.type = 'triangle';
      crit.frequency.setValueAtTime(880, now);
      crit.frequency.exponentialRampToValueAtTime(1320, now + 0.08);
      cGain.gain.setValueAtTime(0.14 * scale, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      crit.connect(cGain);
      cGain.connect(out);
      crit.start(now);
      crit.stop(now + 0.12);
    }
  }

  public playZombieGrowl(archetype?: ZombieArchetype, spatial?: SpatialAudioParams): void {
    if (this.isMuted || !this.canPlayRateLimited('z_growl', 420)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const scale = spatial ? spatial.gainScale : 1;
    if (scale <= 0.04) return;
    const out = this.createSpatialOut(ctx, this.sfxGain, spatial?.pan ?? 0);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'lowpass';

    if (archetype === 'screamer') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(820, now + 0.26);
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0.18 * scale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    } else if (archetype === 'boss' || archetype === 'brute' || archetype === 'tank' || archetype === 'tanker') {
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.linearRampToValueAtTime(40, now + 0.38);
      filter.frequency.value = 260;
      gain.gain.setValueAtTime(0.24 * scale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    } else {
      const jitter = 0.85 + Math.random() * 0.3;
      osc.frequency.setValueAtTime(94 * jitter, now);
      osc.frequency.linearRampToValueAtTime(60 * jitter, now + 0.25);
      filter.frequency.value = 380;
      gain.gain.setValueAtTime(0.14 * scale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    }
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playZombieAlert(archetype?: ZombieArchetype, spatial?: SpatialAudioParams): void {
    this.playZombieGrowl(archetype, spatial);
  }

  public playZombieAttack(spatial?: SpatialAudioParams): void {
    if (this.isMuted || !this.canPlayRateLimited('z_atk', 240)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const scale = spatial ? spatial.gainScale : 1;
    if (scale <= 0.04) return;
    const out = this.createSpatialOut(ctx, this.sfxGain, spatial?.pan ?? 0);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    gain.gain.setValueAtTime(0.18 * scale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playZombieDeath(archetype?: ZombieArchetype, spatial?: SpatialAudioParams): void {
    if (this.isMuted || !this.canPlayRateLimited('z_die', 110)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const scale = spatial ? spatial.gainScale : 1;
    if (scale <= 0.04) return;
    const out = this.createSpatialOut(ctx, this.sfxGain, spatial?.pan ?? 0);
    const now = ctx.currentTime;

    const isHeavy = archetype === 'boss' || archetype === 'brute' || archetype === 'tank' || archetype === 'tanker';
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + (isHeavy ? 0.45 : 0.28));
    osc.frequency.setValueAtTime(isHeavy ? 95 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + (isHeavy ? 0.44 : 0.26));
    gain.gain.setValueAtTime((isHeavy ? 0.24 : 0.16) * scale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.46 : 0.28));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + (isHeavy ? 0.48 : 0.3));
  }

  public playBuildingDamage(isBreach = false, spatial?: SpatialAudioParams): void {
    if (this.isMuted || !this.canPlayRateLimited('b_dmg', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const scale = spatial ? spatial.gainScale : 1;
    if (scale <= 0.03) return;
    const out = this.createSpatialOut(ctx, this.sfxGain, spatial?.pan ?? 0);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBreach ? 140 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + (isBreach ? 0.38 : 0.16));
    gain.gain.setValueAtTime((isBreach ? 0.34 : 0.2) * scale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isBreach ? 0.4 : 0.17));
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playCraftingSound(kind: 'craft' | 'build' | 'cook' = 'craft'): void {
    if (this.isMuted || !this.canPlayRateLimited(`craft_${kind}`, 140)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = kind === 'build' ? [190, 240, 340] : kind === 'cook' ? [340, 480, 560] : [360, 520, 660];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'build' ? 'square' : 'triangle';
      const t = now + idx * 0.068;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playVehicleEngine(isBicycle = false, speedRatio = 0.5): void {
    if (this.isMuted || !this.canPlayRateLimited('veh_eng', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const clampedRatio = Math.max(0, Math.min(1.4, speedRatio));
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = isBicycle ? 'sine' : 'sawtooth';
    const baseFreq = isBicycle ? 260 + clampedRatio * 140 : 48 + clampedRatio * 74;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 1.12, now + 0.14);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBicycle ? 900 : 280 + clampedRatio * 340, now);
    gain.gain.setValueAtTime(isBicycle ? 0.04 : 0.085 + clampedRatio * 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playVehicleStart(): void {
    if (this.isMuted || !this.canPlayRateLimited('veh_start', 400)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Starter crank pulses -> engine catch rumble
    [0, 0.11, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(72, now + offset);
      osc.frequency.linearRampToValueAtTime(108, now + offset + 0.09);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  public playVehicleHorn(): void {
    if (this.isMuted || !this.canPlayRateLimited('veh_horn', 350)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Dual-tone car horn (F4 + A4)
    [349.23, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.4, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.setValueAtTime(0.14, now + 0.26);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  public playVehicleBrakeScreech(): void {
    if (this.isMuted || !this.canPlayRateLimited('veh_brake', 260)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.Q.setValueAtTime(6, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playRaidAlarm(): void {
    if (this.isMuted || !this.canPlayRateLimited('raid_alarm', 900)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [0, 0.42].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now + offset);
      osc.frequency.linearRampToValueAtTime(740, now + offset + 0.22);
      osc.frequency.linearRampToValueAtTime(460, now + offset + 0.38);
      gain.gain.setValueAtTime(0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.4);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.41);
    });
  }

  public playBossIntro(kind: 'brute' | 'screamer' | 'abomination' | 'stalker' = 'brute'): void {
    if (this.isMuted || !this.canPlayRateLimited('boss_intro', 1200)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'screamer' ? 'sawtooth' : 'triangle';
    if (kind === 'screamer') {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.72);
    } else if (kind === 'stalker') {
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.48);
    } else {
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.75);
    }
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  public playTrapSnap(): void {
    if (this.isMuted || !this.canPlayRateLimited('trap_snap', 120)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playTurretShot(): void {
    if (this.isMuted || !this.canPlayRateLimited('turret_shot', 120)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playLootPickup(): void {
    if (this.isMuted || !this.canPlayRateLimited('loot', 85)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Crisp tactile backpack zip + double reward chime
    [460, 690, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playPickupOrCraft(): void {
    this.playLootPickup();
  }

  public playEatOrHeal(): void {
    if (this.isMuted || !this.canPlayRateLimited('eat', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [330, 440, 554.37].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playBuildHammer(): void {
    this.playCraftingSound('build');
  }

  public playDownedAlert(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [220, 165, 110].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    this.syncBusGains();
    return this.isMuted;
  }

  public playSkillLevelUp(isWholeLevel = false): void {
    if (this.isMuted || !this.canPlayRateLimited('skill', 250)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const freqs = isWholeLevel ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const startTime = now + idx * 0.07;
      osc.frequency.setValueAtTime(f, startTime);
      osc.frequency.exponentialRampToValueAtTime(f * 1.02, startTime + 0.15);
      gain.gain.setValueAtTime(0.11, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(startTime);
      osc.stop(startTime + 0.23);
    });
  }

  public playExplosion(kind: 'grenade' | 'molotov' = 'grenade'): void {
    if (this.isMuted || !this.canPlayRateLimited('explosion', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const dur = kind === 'grenade' ? 0.65 : 0.48;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (kind === 'grenade' ? 0.22 : 0.16)));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kind === 'grenade' ? 580 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kind === 'grenade' ? 0.55 : 0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(kind === 'grenade' ? 115 : 190, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.32);
    bGain.gain.setValueAtTime(kind === 'grenade' ? 0.45 : 0.22, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    boom.connect(bGain);
    bGain.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 0.35);
  }

  public playChopOrMine(kind: 'wood' | 'rock' | 'bush' = 'wood'): void {
    if (this.isMuted || !this.canPlayRateLimited(`harvest_${kind}`, 95)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === 'rock') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
      gain.gain.setValueAtTime(0.16, now);
    } else if (kind === 'bush') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.11);
      gain.gain.setValueAtTime(0.22, now);
    }
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playWaterDrink(): void {
    if (this.isMuted || !this.canPlayRateLimited('water', 220)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [360, 480, 620].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.22, t + 0.06);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playHammerStrike(): void {
    if (this.isMuted || !this.canPlayRateLimited('hammer_build', 140)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playTreeFall(): void {
    if (this.isMuted || !this.canPlayRateLimited('tree_fall', 350)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const creak = ctx.createOscillator();
    const cGain = ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(160, now);
    creak.frequency.exponentialRampToValueAtTime(52, now + 0.45);
    cGain.gain.setValueAtTime(0.14, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    creak.connect(cGain);
    cGain.connect(this.sfxGain);
    creak.start(now);
    creak.stop(now + 0.5);

    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(95, now + 0.42);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    tGain.gain.setValueAtTime(0.32, now + 0.42);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(now + 0.42);
    thud.stop(now + 0.68);
  }

  public playFishingSplash(caught = false): void {
    if (this.isMuted || !this.canPlayRateLimited('fish_splash', 220)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = caught ? [440, 620, 880] : [280, 420];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.07);
      gain.gain.setValueAtTime(caught ? 0.14 : 0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  /**
   * Tense survival danger pulse / heartbeat + threat alarm when zombies attack, raid starts, or boss arrives.
   */
  public playDangerPulse(level: 'zombie' | 'raid' | 'boss' = 'zombie'): void {
    const minMs = level === 'boss' ? 1400 : level === 'raid' ? 1800 : 1200;
    if (this.isMuted || !this.canPlayRateLimited(`danger_${level}`, minMs)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Low double heartbeat thump ("lub-dub")
    const beats = level === 'boss' ? [0, 0.22, 0.52] : [0, 0.24];
    beats.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level === 'boss' ? 'sawtooth' : 'sine';
      const baseFreq = level === 'boss' ? 54 : level === 'raid' ? 68 : 76;
      osc.frequency.setValueAtTime(baseFreq - idx * 8, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.16);
      const peak = level === 'boss' ? 0.22 : level === 'raid' ? 0.18 : 0.13;
      gain.gain.setValueAtTime(peak, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });

    // High-tension metallic danger sting for Raid / Boss
    if (level === 'raid' || level === 'boss') {
      const sting = ctx.createOscillator();
      const sGain = ctx.createGain();
      sting.type = 'triangle';
      sting.frequency.setValueAtTime(level === 'boss' ? 196 : 310, now);
      sting.frequency.exponentialRampToValueAtTime(level === 'boss' ? 130 : 220, now + 0.42);
      sGain.gain.setValueAtTime(level === 'boss' ? 0.16 : 0.11, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      sting.connect(sGain);
      sGain.connect(this.sfxGain);
      sting.start(now);
      sting.stop(now + 0.46);
    }
  }

  public playBossWarHorn(): void {
    if (this.isMuted || !this.canPlayRateLimited('boss_war_horn', 3000)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    for (const [freq, detune] of [[82.4, 0], [123.5, 6], [164.8, -5]] as const) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.92, now + 1.35);
      osc.detune.value = detune;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.42);
    }
  }
}

export const soundEngine = new SurvivalAudioEngine();
