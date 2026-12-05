import { LocalizedAmbienceMix } from './ambientZones';
import { AudioSettings, EnemyCategory, ScreenMode, WeaponId, WeatherType, ZoneId } from './types';

class SurvivalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bassEQ: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private menuMusicGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private narrationGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private weaponGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private zombieGain: GainNode | null = null;

  // Main Menu Dark Horror Synth Layers
  private menuDroneOsc1: OscillatorNode | null = null;
  private menuDroneOsc2: OscillatorNode | null = null;
  private menuDroneOsc3: OscillatorNode | null = null;
  private menuDroneOsc2Trim: GainNode | null = null;
  private menuDroneOsc3Trim: GainNode | null = null;
  private menuDroneFilter: BiquadFilterNode | null = null;
  private menuDroneGain: GainNode | null = null;
  private menuWindSource: AudioBufferSourceNode | null = null;
  private menuWindFilter: BiquadFilterNode | null = null;
  private menuWindGain: GainNode | null = null;
  private menuWindBuffer: AudioBuffer | null = null;
  private menuTimer: number | null = null;
  private menuStopTimeout: number | null = null;
  private menuSessionId = 0;
  private menuStep = -1;

  // Narration Playback & Preload State
  private introBuffers = new Map<number, AudioBuffer>();
  private introPending = new Map<number, Promise<AudioBuffer | null>>();
  private introSource: AudioBufferSourceNode | null = null;
  private narrationToken = 0;
  private narrationDucking = false;
  public lastNarrationError: string | null = null;

  // Ambient / World Audio Layers
  private ambienceOsc: OscillatorNode | null = null;
  private ambienceOsc2: OscillatorNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private weatherNoiseSource: AudioBufferSourceNode | null = null;
  private weatherFilter: BiquadFilterNode | null = null;
  private weatherGain: GainNode | null = null;

  // Localized Ambient Zone Persistent Layers (zero per-frame node allocation)
  private windNoiseSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private cityNoiseSource: AudioBufferSourceNode | null = null;
  private cityFilter: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;
  private campfireNoiseSource: AudioBufferSourceNode | null = null;
  private campfireFilter: BiquadFilterNode | null = null;
  private campfireGain: GainNode | null = null;
  private cavernNoiseSource: AudioBufferSourceNode | null = null;
  private cavernFilter: BiquadFilterNode | null = null;
  private cavernGain: GainNode | null = null;
  private riftOsc: OscillatorNode | null = null;
  private riftOsc2: OscillatorNode | null = null;
  private riftFilter: BiquadFilterNode | null = null;
  private riftGain: GainNode | null = null;
  private currentAmbienceMix: LocalizedAmbienceMix | null = null;
  private ambienceIsNight = false;
  private ambienceDetailTimer: number | null = null;
  private thunderCooldown = 4;

  private currentWeather: WeatherType = 'clear';
  private weatherActiveInZone = true;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private screenMode: ScreenMode = 'title';
  private isTabHidden = false;
  private isConnectionBlocked = false;

  private settings: AudioSettings = {
    masterVolume: 1.0,
    menuMusicVolume: 0.62,
    musicVolume: 0.45,
    narrationVolume: 0.95,
    sfxVolume: 0.72,
    weaponVolume: 0.85,
    ambienceVolume: 0.48,
    zombieVolume: 0.82,
    bassLevel: 0.78,
    muted: false,
  };

  private currentZone: ZoneId = 'overworld';
  private bossActive = false;
  private storyVictory = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.menuMusicGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.narrationGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.weaponGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.zombieGain = this.ctx.createGain();

      // Master warm sub-bass shelf EQ + dynamics compressor for rich punchy low-end without clipping
      this.bassEQ = this.ctx.createBiquadFilter();
      this.bassEQ.type = 'lowshelf';
      this.bassEQ.frequency.value = 105;
      this.bassEQ.gain.value = 6.5;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.menuMusicGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.narrationGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.weaponGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.zombieGain.connect(this.masterGain);
      this.masterGain.connect(this.bassEQ);
      this.bassEQ.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Start all buses cleanly muted (avoid Web Audio's default gain=1.0 pop on creation)
      const t0 = this.ctx.currentTime;
      const initialMaster = this.settings.muted || this.isTabHidden ? 0 : (this.settings.masterVolume ?? 1.0);
      this.masterGain.gain.setValueAtTime(initialMaster, t0);
      this.menuMusicGain.gain.setValueAtTime(0, t0);
      this.musicGain.gain.setValueAtTime(0, t0);
      this.narrationGain.gain.setValueAtTime(0, t0);
      this.sfxGain.gain.setValueAtTime(0, t0);
      this.weaponGain.gain.setValueAtTime(0, t0);
      this.ambienceGain.gain.setValueAtTime(0, t0);
      this.zombieGain.gain.setValueAtTime(0, t0);

      // Pre-build 1 second white noise buffer (used by gameplay SFX/ambience)
      const sampleRate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleRate; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Pre-build a dedicated 4-second seamless crossfaded warm pink-wind buffer for Main Menu
      this.menuWindBuffer = this.createSeamlessMenuWindBuffer(this.ctx, 4);

      this.applyVolumes();
      if (this.screenMode === 'title' && !this.isConnectionBlocked) {
        this.startMenuHorrorMusic();
      }
      this.startAmbienceLoop();
      this.startMusicLoop();
    }
    if (
      this.ctx &&
      this.ctx.state === 'suspended' &&
      !this.isTabHidden &&
      !this.isConnectionBlocked &&
      this.screenMode !== 'paused'
    ) {
      this.ctx.resume().catch(() => {});
    }
  }

  public setConnectionBlocked(blocked: boolean): void {
    if (this.isConnectionBlocked === blocked) return;
    this.isConnectionBlocked = blocked;
    if (!this.ctx) return;

    if (blocked) {
      this.stopIntroNarration();
      this.stopMenuHorrorMusic(false);
      this.muteBusesImmediately();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      return;
    }

    if (!this.isTabHidden && this.screenMode !== 'paused') {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.screenMode === 'title') {
        this.startMenuHorrorMusic();
      }
    }
    this.applyVolumes();
  }

  private canPlayGameplayAudio(): boolean {
    return Boolean(
      this.ctx &&
        this.ctx.state === 'running' &&
        !this.settings.muted &&
        !this.isTabHidden &&
        !this.isConnectionBlocked &&
        this.screenMode === 'playing',
    );
  }

  public handleVisibilityChange(hidden: boolean): void {
    this.isTabHidden = hidden;
    if (!this.ctx) return;
    if (hidden) {
      this.stopIntroNarration();
      this.muteBusesImmediately();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      return;
    }
    if (!this.isConnectionBlocked && (this.screenMode === 'playing' || this.screenMode === 'title')) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.screenMode === 'title') {
        this.startMenuHorrorMusic();
      }
      this.applyVolumes();
    }
  }

  public suspendForExit(): void {
    this.stopIntroNarration();
    this.muteBusesImmediately();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  private muteBusesImmediately(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buses = [
      this.menuMusicGain,
      this.musicGain,
      this.narrationGain,
      this.sfxGain,
      this.weaponGain,
      this.ambienceGain,
      this.zombieGain,
    ];
    for (const g of buses) {
      if (g) {
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, 0.015);
      }
    }
  }

  public setScreenMode(mode: ScreenMode): void {
    const prev = this.screenMode;
    this.screenMode = mode;
    if (mode !== 'playing') {
      this.stopIntroNarration();
    }
    if (mode !== 'title') {
      this.stopMenuHorrorMusic(true);
    }
    if (mode === 'paused') {
      this.muteBusesImmediately();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      return;
    }
    if (!this.isTabHidden && !this.isConnectionBlocked && (mode === 'playing' || mode === 'title' || mode === 'ending')) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    if (mode === 'title' && this.ctx && !this.isTabHidden && !this.isConnectionBlocked) {
      this.startMenuHorrorMusic();
    }
    if (prev !== mode || mode === 'dead' || mode === 'ending' || mode === 'title') {
      this.applyVolumes();
    }
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.menuMusicGain ||
      !this.musicGain ||
      !this.narrationGain ||
      !this.sfxGain ||
      !this.weaponGain ||
      !this.ambienceGain ||
      !this.zombieGain
    ) {
      return;
    }
    const t = this.ctx.currentTime;
    const master =
      this.settings.muted || this.isTabHidden || this.isConnectionBlocked
        ? 0
        : (this.settings.masterVolume ?? 1.0);
    const onTitle = this.screenMode === 'title';
    const inGameplay = this.screenMode === 'playing';
    const inEnding = this.screenMode === 'ending';
    const duck = this.narrationDucking ? 0.38 : 1.0;

    this.masterGain.gain.cancelScheduledValues(t);
    this.masterGain.gain.setTargetAtTime(master, t, 0.03);

    // Main Menu Music runs seamlessly on title screen, fades out cleanly once gameplay starts or game pauses
    const menuVol =
      onTitle && !this.isTabHidden && !this.isConnectionBlocked && !this.settings.muted
        ? Math.max(0, Math.min(1, this.settings.menuMusicVolume ?? 0.62)) * 0.42
        : 0;
    this.menuMusicGain.gain.cancelScheduledValues(t);
    this.menuMusicGain.gain.setTargetAtTime(menuVol, t, onTitle ? 0.24 : 0.08);

    // Gameplay score, ambience, and combat SFX only sound during active gameplay (plus victory score on ending)
    const gameMusicTarget = inGameplay || inEnding ? this.settings.musicVolume * 0.44 * duck : 0;
    const ambienceTarget = inGameplay ? this.settings.ambienceVolume * 0.38 * duck : 0;
    this.musicGain.gain.setTargetAtTime(gameMusicTarget, t, inGameplay ? 0.14 : 0.05);
    this.ambienceGain.gain.setTargetAtTime(ambienceTarget, t, inGameplay ? 0.14 : 0.05);

    this.narrationGain.gain.setTargetAtTime(
      inGameplay ? (this.settings.narrationVolume ?? 0.95) * 0.98 : 0,
      t,
      0.03,
    );
    this.sfxGain.gain.setTargetAtTime(inGameplay ? this.settings.sfxVolume * 0.78 : 0, t, 0.03);
    this.weaponGain.gain.setTargetAtTime(
      inGameplay ? (this.settings.weaponVolume ?? this.settings.sfxVolume) * 0.85 : 0,
      t,
      0.03,
    );
    this.zombieGain.gain.setTargetAtTime(
      inGameplay ? (this.settings.zombieVolume ?? 0.82) * 0.84 : 0,
      t,
      0.03,
    );

    if (this.bassEQ) {
      const bassNorm = Math.max(0, Math.min(1, this.settings.bassLevel ?? 0.78));
      this.bassEQ.gain.setTargetAtTime(-2 + bassNorm * 11.5, t, 0.06);
    }
  }

  // ---------------------------------------------------------------------------
  // MAIN MENU DARK ZOMBIE-APOCALYPSE HORROR SCORE (SEAMLESS, SINGLE INSTANCE)
  // ---------------------------------------------------------------------------

  private createSeamlessMenuWindBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(sampleRate, Math.floor(sampleRate * durationSec));
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.25), Math.floor(length * 0.15));
    const rawLength = length + fadeSamples;
    const raw = new Float32Array(rawLength);

    // Voss-style 3-stage pink/brown warmth filter eliminates harsh white-noise fizz
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let maxAbs = 0.001;
    for (let i = 0; i < rawLength; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      const sample = b0 + b1 + b2 + white * 0.015;
      raw[i] = sample;
      const abs = Math.abs(sample);
      if (abs > maxAbs) maxAbs = abs;
    }

    const buffer = ctx.createBuffer(1, length, sampleRate);
    const out = buffer.getChannelData(0);
    const norm = 0.72 / maxAbs;
    for (let i = 0; i < length; i++) {
      out[i] = raw[i] * norm;
    }

    // Equal-power overlap-add across loop boundary so sample[length-1] -> sample[0] is completely continuous
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const fadeIn = Math.sin(t * Math.PI * 0.5);
      const fadeOut = Math.cos(t * Math.PI * 0.5);
      out[i] = out[i] * fadeIn + raw[length + i] * norm * fadeOut;
    }

    return buffer;
  }

  private teardownMenuAudioNodes(): void {
    if (this.menuTimer !== null) {
      clearInterval(this.menuTimer);
      this.menuTimer = null;
    }
    if (this.menuStopTimeout !== null) {
      clearTimeout(this.menuStopTimeout);
      this.menuStopTimeout = null;
    }
    const stopAndDisconnect = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };
    const disconnectNode = (node: AudioNode | null) => {
      if (!node) return;
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };

    stopAndDisconnect(this.menuDroneOsc1);
    stopAndDisconnect(this.menuDroneOsc2);
    stopAndDisconnect(this.menuDroneOsc3);
    stopAndDisconnect(this.menuWindSource);
    disconnectNode(this.menuDroneOsc2Trim);
    disconnectNode(this.menuDroneOsc3Trim);
    disconnectNode(this.menuDroneFilter);
    disconnectNode(this.menuDroneGain);
    disconnectNode(this.menuWindFilter);
    disconnectNode(this.menuWindGain);

    this.menuDroneOsc1 = null;
    this.menuDroneOsc2 = null;
    this.menuDroneOsc3 = null;
    this.menuDroneOsc2Trim = null;
    this.menuDroneOsc3Trim = null;
    this.menuDroneFilter = null;
    this.menuDroneGain = null;
    this.menuWindSource = null;
    this.menuWindFilter = null;
    this.menuWindGain = null;
  }

  private stopMenuHorrorMusic(fadeOut: boolean): void {
    this.menuSessionId += 1;
    const session = this.menuSessionId;

    if (this.menuTimer !== null) {
      clearInterval(this.menuTimer);
      this.menuTimer = null;
    }
    if (this.menuStopTimeout !== null) {
      clearTimeout(this.menuStopTimeout);
      this.menuStopTimeout = null;
    }

    if (!fadeOut || !this.ctx || !this.menuMusicGain) {
      this.teardownMenuAudioNodes();
      return;
    }

    const t = this.ctx.currentTime;
    this.menuMusicGain.gain.cancelScheduledValues(t);
    this.menuMusicGain.gain.setTargetAtTime(0, t, 0.06);

    const hasNodes = Boolean(
      this.menuDroneOsc1 || this.menuDroneOsc2 || this.menuDroneOsc3 || this.menuWindSource,
    );
    if (!hasNodes) return;

    this.menuStopTimeout = window.setTimeout(() => {
      this.menuStopTimeout = null;
      if (this.menuSessionId !== session || this.screenMode === 'title') {
        return;
      }
      this.teardownMenuAudioNodes();
    }, 260);
  }

  private startMenuHorrorMusic(): void {
    if (!this.ctx || !this.menuMusicGain || this.screenMode !== 'title' || this.isConnectionBlocked) return;

    // Cancel any pending fade-out teardown if user returned quickly to Main Menu
    if (this.menuStopTimeout !== null) {
      clearTimeout(this.menuStopTimeout);
      this.menuStopTimeout = null;
    }

    // Strictly enforce single Main Menu instance
    if (this.menuTimer !== null && this.menuDroneOsc1 !== null) {
      return;
    }
    this.teardownMenuAudioNodes();
    this.menuSessionId += 1;
    this.menuStep = -1;

    const t = this.ctx.currentTime + 0.015;

    // Smooth dark E-minor drone bed (no low-frequency sawtooth beating or resonant clipping)
    this.menuDroneFilter = this.ctx.createBiquadFilter();
    this.menuDroneFilter.type = 'lowpass';
    this.menuDroneFilter.frequency.setValueAtTime(160, t);
    this.menuDroneFilter.Q.setValueAtTime(0.75, t);

    this.menuDroneGain = this.ctx.createGain();
    this.menuDroneGain.gain.setValueAtTime(0.0001, t);
    this.menuDroneGain.gain.linearRampToValueAtTime(0.14, t + 0.35);

    this.menuDroneOsc1 = this.ctx.createOscillator();
    this.menuDroneOsc1.type = 'sine';
    this.menuDroneOsc1.frequency.setValueAtTime(41.2, t); // Low E1 foundation

    this.menuDroneOsc2 = this.ctx.createOscillator();
    this.menuDroneOsc2.type = 'triangle';
    this.menuDroneOsc2.frequency.setValueAtTime(61.74, t); // B1 dark fifth
    this.menuDroneOsc2Trim = this.ctx.createGain();
    this.menuDroneOsc2Trim.gain.setValueAtTime(0.45, t);

    // Gentle octave shimmer (slow 0.16Hz chorus breath instead of 2.45Hz sawtooth rattle)
    this.menuDroneOsc3 = this.ctx.createOscillator();
    this.menuDroneOsc3.type = 'sine';
    this.menuDroneOsc3.frequency.setValueAtTime(82.56, t); // E2 + 0.16Hz slow shimmer
    this.menuDroneOsc3Trim = this.ctx.createGain();
    this.menuDroneOsc3Trim.gain.setValueAtTime(0.24, t);

    this.menuDroneOsc1.connect(this.menuDroneFilter);
    this.menuDroneOsc2.connect(this.menuDroneOsc2Trim);
    this.menuDroneOsc2Trim.connect(this.menuDroneFilter);
    this.menuDroneOsc3.connect(this.menuDroneOsc3Trim);
    this.menuDroneOsc3Trim.connect(this.menuDroneFilter);
    this.menuDroneFilter.connect(this.menuDroneGain);
    this.menuDroneGain.connect(this.menuMusicGain);

    this.menuDroneOsc1.start(t);
    this.menuDroneOsc2.start(t);
    this.menuDroneOsc3.start(t);

    if (this.menuWindBuffer) {
      this.menuWindSource = this.ctx.createBufferSource();
      this.menuWindSource.buffer = this.menuWindBuffer;
      this.menuWindSource.loop = true;
      this.menuWindFilter = this.ctx.createBiquadFilter();
      this.menuWindFilter.type = 'bandpass';
      this.menuWindFilter.frequency.setValueAtTime(270, t);
      this.menuWindFilter.Q.setValueAtTime(0.85, t);
      this.menuWindGain = this.ctx.createGain();
      this.menuWindGain.gain.setValueAtTime(0.0001, t);
      this.menuWindGain.gain.linearRampToValueAtTime(0.09, t + 0.4);
      this.menuWindSource.connect(this.menuWindFilter);
      this.menuWindFilter.connect(this.menuWindGain);
      this.menuWindGain.connect(this.menuMusicGain);
      this.menuWindSource.start(t);
    }

    this.menuTimer = window.setInterval(() => {
      if (
        !this.ctx ||
        this.ctx.state !== 'running' ||
        !this.menuMusicGain ||
        this.screenMode !== 'title' ||
        this.isTabHidden ||
        this.settings.muted
      ) {
        return;
      }
      this.playMenuHorrorStep();
    }, 680);
  }

  private playMenuNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    dest: AudioNode,
    time: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    g.gain.linearRampToValueAtTime(0, time + dur + 0.02);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.025);
  }

  private playMenuSubKick(
    vol: number,
    startHz: number,
    endHz: number,
    dur: number,
    dest: AudioNode,
    time: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(26, endHz), time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    g.gain.linearRampToValueAtTime(0, time + dur + 0.02);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.025);
  }

  private playMenuHorrorStep(): void {
    if (!this.ctx || !this.menuMusicGain) return;
    const t = this.ctx.currentTime + 0.015;
    this.menuStep = (this.menuStep + 1) % 32;

    // Slow breathing filter swell across the sub-bass horror pad
    if (this.menuDroneFilter) {
      const sweepHz = 135 + Math.sin(this.menuStep * 0.28) * 45 + (this.menuStep % 16 === 0 ? 30 : 0);
      this.menuDroneFilter.frequency.setTargetAtTime(Math.max(105, sweepHz), t, 0.45);
    }
    if (this.menuWindFilter) {
      this.menuWindFilter.frequency.setTargetAtTime(240 + Math.sin(this.menuStep * 0.35) * 85, t, 0.55);
    }

    // Distant double horror heartbeat pulse (balanced headroom so bassEQ + compressor stay clean)
    if (this.menuStep % 8 === 0) {
      this.playMenuSubKick(0.22, 64, 30, 0.38, this.menuMusicGain, t);
      this.playMenuSubKick(0.16, 56, 28, 0.26, this.menuMusicGain, t + 0.24);
    }

    // Haunting minor-second / tritone apocalyptic piano & eerie bowed strings motif
    const melody: (number | null)[] = [
      164.81, null, 174.61, null, 207.65, null, 164.81, null,
      155.56, null, 164.81, null, 146.83, null, null, 138.59,
      164.81, null, 233.08, null, 220.0, null, 174.61, null,
      196.0, null, 164.81, null, 155.56, null, null, null,
    ];
    const mFreq = melody[this.menuStep];
    if (mFreq) {
      this.playMenuNote(mFreq, 1.15, 'triangle', 0.13, this.menuMusicGain, t);
      // Eerie slightly flat ghostly overtone shimmer
      this.playMenuNote(mFreq * 1.994, 0.95, 'sine', 0.05, this.menuMusicGain, t + 0.04);
    }

    // Tension metallic chime / abandoned industrial creak every 16 steps
    if (this.menuStep === 6 || this.menuStep === 22) {
      const metalFreq = this.menuStep === 6 ? 311.13 : 277.18;
      this.playMenuNote(metalFreq, 1.3, 'sine', 0.06, this.menuMusicGain, t);
      this.playMenuNote(metalFreq * 1.414, 1.1, 'sine', 0.032, this.menuMusicGain, t + 0.02);
    }

    // Smooth atmospheric wind swell on phrase turnaround (using seamless warm wind buffer, no sharp crackle)
    if ((this.menuStep === 15 || this.menuStep === 31) && this.menuWindBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.menuWindBuffer;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(190, t + 0.78);
      bp.Q.setValueAtTime(1.1, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.78);
      g.gain.linearRampToValueAtTime(0, t + 0.82);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.menuMusicGain);
      src.start(t);
      src.stop(t + 0.84);
    }
  }

  // ---------------------------------------------------------------------------
  // CINEMATIC OPENING ENGLISH MALE NARRATION (/api/intro-narration -> gemini-3.8-flash-lite-tts)
  // ---------------------------------------------------------------------------

  private base64ToArrayBuffer(b64: string): ArrayBuffer {
    const bin = window.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private async fetchIntroNarrationBuffer(lineIndex: number, text: string): Promise<AudioBuffer | null> {
    const existing = this.introBuffers.get(lineIndex);
    if (existing) return existing;

    const inflight = this.introPending.get(lineIndex);
    if (inflight) return inflight;

    const task = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch('/api/intro-narration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lineIndex, text }),
        });
        const payload = (await res.json()) as { audioBase64?: string; error?: string };
        if (!res.ok || !payload.audioBase64) {
          this.lastNarrationError = payload.error || `Narration unavailable (HTTP ${res.status})`;
          return null;
        }
        this.unlock();
        if (!this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(this.base64ToArrayBuffer(payload.audioBase64));
        this.introBuffers.set(lineIndex, decoded);
        this.lastNarrationError = null;
        return decoded;
      } catch (err) {
        this.lastNarrationError = err instanceof Error ? err.message : 'Failed to load narration voice.';
        return null;
      } finally {
        this.introPending.delete(lineIndex);
      }
    })();

    this.introPending.set(lineIndex, task);
    return task;
  }

  public preloadIntroNarration(lines: readonly string[]): void {
    lines.forEach((text, idx) => {
      void this.fetchIntroNarrationBuffer(idx, text);
    });
  }

  public async playIntroNarrationLine(lineIndex: number, text: string): Promise<void> {
    this.unlock();
    const myToken = ++this.narrationToken;
    this.stopCurrentIntroSource();

    const buffer = await this.fetchIntroNarrationBuffer(lineIndex, text);
    if (!buffer || !this.ctx || !this.narrationGain) return;
    // If cancelled, skipped, paused, or superseded while awaiting fetch/decode, abort cleanly
    if (myToken !== this.narrationToken || this.screenMode !== 'playing') return;

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // ignore
      }
    }
    if (myToken !== this.narrationToken || this.screenMode !== 'playing') return;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.narrationGain);
    this.introSource = src;
    this.narrationDucking = true;
    this.applyVolumes();

    src.onended = () => {
      if (this.introSource === src) {
        this.introSource = null;
        this.narrationDucking = false;
        this.applyVolumes();
      }
    };
    src.start(0);
  }

  private stopCurrentIntroSource(): void {
    if (this.introSource) {
      try {
        this.introSource.onended = null;
        this.introSource.stop();
        this.introSource.disconnect();
      } catch {
        // already stopped
      }
      this.introSource = null;
    }
  }

  public stopIntroNarration(): void {
    this.narrationToken += 1;
    this.stopCurrentIntroSource();
    if (this.narrationDucking) {
      this.narrationDucking = false;
      this.applyVolumes();
    }
  }

  public setSceneMood(zone: ZoneId, bossActive: boolean, storyVictory = false): void {
    const changed = this.currentZone !== zone || this.bossActive !== bossActive || this.storyVictory !== storyVictory;
    this.currentZone = zone;
    this.bossActive = bossActive;
    this.storyVictory = storyVictory;
    if (changed && this.ctx) {
      this.tuneAmbience();
    }
  }

  private startAmbienceLoop(): void {
    if (!this.ctx || !this.ambienceGain) return;
    this.ambienceFilter = this.ctx.createBiquadFilter();
    this.ambienceFilter.type = 'lowpass';
    this.ambienceFilter.frequency.value = 260;

    this.ambienceOsc = this.ctx.createOscillator();
    this.ambienceOsc.type = 'sawtooth';
    this.ambienceOsc.frequency.value = 55;

    this.ambienceOsc2 = this.ctx.createOscillator();
    this.ambienceOsc2.type = 'triangle';
    this.ambienceOsc2.frequency.value = 82.4;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.15;

    this.ambienceOsc.connect(this.ambienceFilter);
    this.ambienceOsc2.connect(this.ambienceFilter);
    this.ambienceFilter.connect(subGain);
    subGain.connect(this.ambienceGain);

    this.ambienceOsc.start();
    this.ambienceOsc2.start();

    if (this.noiseBuffer) {
      this.weatherNoiseSource = this.ctx.createBufferSource();
      this.weatherNoiseSource.buffer = this.noiseBuffer;
      this.weatherNoiseSource.loop = true;
      this.weatherFilter = this.ctx.createBiquadFilter();
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.value = 1200;
      this.weatherFilter.Q.value = 0.7;
      this.weatherGain = this.ctx.createGain();
      this.weatherGain.gain.value = 0;
      this.weatherNoiseSource.connect(this.weatherFilter);
      this.weatherFilter.connect(this.weatherGain);
      this.weatherGain.connect(this.ambienceGain);
      this.weatherNoiseSource.start();

      // Pine Forest Wind layer
      this.windNoiseSource = this.ctx.createBufferSource();
      this.windNoiseSource.buffer = this.noiseBuffer;
      this.windNoiseSource.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 520;
      this.windFilter.Q.value = 1.25;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windNoiseSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambienceGain);
      this.windNoiseSource.start();

      // Ruined Highway / Distant City Echoes layer
      this.cityNoiseSource = this.ctx.createBufferSource();
      this.cityNoiseSource.buffer = this.noiseBuffer;
      this.cityNoiseSource.loop = true;
      this.cityFilter = this.ctx.createBiquadFilter();
      this.cityFilter.type = 'bandpass';
      this.cityFilter.frequency.value = 235;
      this.cityFilter.Q.value = 3.2;
      this.cityGain = this.ctx.createGain();
      this.cityGain.gain.value = 0;
      this.cityNoiseSource.connect(this.cityFilter);
      this.cityFilter.connect(this.cityGain);
      this.cityGain.connect(this.ambienceGain);
      this.cityNoiseSource.start();

      // Base Campfire Hearth Crackle Bed
      this.campfireNoiseSource = this.ctx.createBufferSource();
      this.campfireNoiseSource.buffer = this.noiseBuffer;
      this.campfireNoiseSource.loop = true;
      this.campfireFilter = this.ctx.createBiquadFilter();
      this.campfireFilter.type = 'lowpass';
      this.campfireFilter.frequency.value = 660;
      this.campfireGain = this.ctx.createGain();
      this.campfireGain.gain.value = 0;
      this.campfireNoiseSource.connect(this.campfireFilter);
      this.campfireFilter.connect(this.campfireGain);
      this.campfireGain.connect(this.ambienceGain);
      this.campfireNoiseSource.start();

      // Subterranean Cavern Air Layer
      this.cavernNoiseSource = this.ctx.createBufferSource();
      this.cavernNoiseSource.buffer = this.noiseBuffer;
      this.cavernNoiseSource.loop = true;
      this.cavernFilter = this.ctx.createBiquadFilter();
      this.cavernFilter.type = 'lowpass';
      this.cavernFilter.frequency.value = 185;
      this.cavernGain = this.ctx.createGain();
      this.cavernGain.gain.value = 0;
      this.cavernNoiseSource.connect(this.cavernFilter);
      this.cavernFilter.connect(this.cavernGain);
      this.cavernGain.connect(this.ambienceGain);
      this.cavernNoiseSource.start();
    }

    // Arcane Rift / Boss Monolith Harmonic Layer
    this.riftFilter = this.ctx.createBiquadFilter();
    this.riftFilter.type = 'bandpass';
    this.riftFilter.frequency.value = 500;
    this.riftFilter.Q.value = 1.6;
    this.riftGain = this.ctx.createGain();
    this.riftGain.gain.value = 0;
    this.riftOsc = this.ctx.createOscillator();
    this.riftOsc.type = 'sine';
    this.riftOsc.frequency.value = 146.8;
    this.riftOsc2 = this.ctx.createOscillator();
    this.riftOsc2.type = 'triangle';
    this.riftOsc2.frequency.value = 220.5;
    this.riftOsc.connect(this.riftFilter);
    this.riftOsc2.connect(this.riftFilter);
    this.riftFilter.connect(this.riftGain);
    this.riftGain.connect(this.ambienceGain);
    this.riftOsc.start();
    this.riftOsc2.start();

    this.tuneAmbience();
    this.tuneWeatherAmbience();
    this.applyLocalizedAmbience();
    this.startAmbienceDetailLoop();
  }

  public setWeatherAmbience(weather: WeatherType, activeInZone: boolean): void {
    const changed = this.currentWeather !== weather || this.weatherActiveInZone !== activeInZone;
    this.currentWeather = weather;
    this.weatherActiveInZone = activeInZone;
    if (changed && this.ctx) {
      this.tuneWeatherAmbience();
    }
  }

  public setLocalizedAmbience(mix: LocalizedAmbienceMix, isNight: boolean): void {
    this.currentAmbienceMix = mix;
    this.ambienceIsNight = isNight;
    if (!this.ctx) return;
    this.applyLocalizedAmbience();
    this.tuneWeatherAmbience();
  }

  private applyLocalizedAmbience(): void {
    if (!this.ctx || !this.currentAmbienceMix) return;
    const t = this.ctx.currentTime;
    const mix = this.currentAmbienceMix;
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(mix.wind * 0.14, t, 0.32);
    }
    if (this.cityGain) {
      this.cityGain.gain.setTargetAtTime(mix.cityEcho * 0.11, t, 0.35);
    }
    if (this.campfireGain) {
      this.campfireGain.gain.setTargetAtTime(mix.campfire * 0.11, t, 0.28);
    }
    if (this.cavernGain) {
      this.cavernGain.gain.setTargetAtTime(mix.cavern * 0.13, t, 0.38);
    }
    if (this.riftGain) {
      this.riftGain.gain.setTargetAtTime(mix.rift * 0.085, t, 0.35);
    }
  }

  private startAmbienceDetailLoop(): void {
    if (this.ambienceDetailTimer !== null) return;
    this.ambienceDetailTimer = window.setInterval(() => {
      if (!this.ambienceGain || !this.canPlayGameplayAudio() || !this.ctx) {
        return;
      }
      const mix = this.currentAmbienceMix;
      if (!mix) return;
      const t = this.ctx.currentTime;

      if (mix.wind > 0.3 && this.windFilter && Math.random() < 0.45) {
        const targetHz = 420 + Math.random() * 440;
        this.windFilter.frequency.setTargetAtTime(targetHz, t, 0.55);
      }

      if (this.ambienceIsNight && mix.wind > 0.32 && mix.campfire < 0.55 && Math.random() < 0.28) {
        this.playNote(2650 + Math.random() * 420, 0.045, 'sine', 0.032 * mix.wind, this.ambienceGain, t);
        this.playNote(2720 + Math.random() * 380, 0.045, 'sine', 0.026 * mix.wind, this.ambienceGain, t + 0.08);
      }

      if (mix.cityEcho > 0.32 && Math.random() < 0.22) {
        const pitch = 175 + Math.random() * 65;
        const vol = 0.042 * mix.cityEcho;
        this.playNote(pitch, 0.14, 'triangle', vol, this.ambienceGain, t);
        this.playNote(pitch * 0.98, 0.16, 'sine', vol * 0.55, this.ambienceGain, t + 0.28);
        this.playNote(pitch * 0.96, 0.18, 'sine', vol * 0.25, this.ambienceGain, t + 0.56);
      }

      if (mix.campfire > 0.42 && Math.random() < 0.48) {
        this.playNote(1450 + Math.random() * 900, 0.022, 'triangle', 0.045 * mix.campfire, this.ambienceGain, t);
      }

      if (mix.cavern > 0.45 && Math.random() < 0.3) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(840 + Math.random() * 240, t);
        osc.frequency.exponentialRampToValueAtTime(1380, t + 0.045);
        g.gain.setValueAtTime(0.055 * mix.cavern, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(g);
        g.connect(this.ambienceGain);
        osc.start(t);
        osc.stop(t + 0.07);
        this.playNote(1180, 0.05, 'sine', 0.024 * mix.cavern, this.ambienceGain, t + 0.24);
      }

      this.thunderCooldown = Math.max(0, this.thunderCooldown - 0.65);
      if (mix.stormRain > 0.48 && this.thunderCooldown <= 0 && Math.random() < 0.24) {
        this.thunderCooldown = 9 + Math.random() * 7;
        this.playSubKick(0.32 * mix.stormRain, 88, 28, 0.78, this.ambienceGain, t);
        if (this.noiseBuffer) {
          const noise = this.ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(280, t);
          lp.frequency.exponentialRampToValueAtTime(85, t + 0.9);
          const ng = this.ctx.createGain();
          ng.gain.setValueAtTime(0.001, t);
          ng.gain.linearRampToValueAtTime(0.18 * mix.stormRain, t + 0.08);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
          noise.connect(lp);
          lp.connect(ng);
          ng.connect(this.ambienceGain);
          noise.start(t);
          noise.stop(t + 0.98);
        }
      }
    }, 650);
  }

  private tuneWeatherAmbience(): void {
    if (!this.ctx || !this.weatherFilter || !this.weatherGain) return;
    const t = this.ctx.currentTime;
    const shelter = this.currentAmbienceMix?.shelterDampen ?? 0;
    const stormBoost = this.currentAmbienceMix?.stormRain ?? 0;

    const rainActive = (this.weatherActiveInZone && this.currentWeather === 'rain') || stormBoost > 0.85;
    if (rainActive) {
      const cutoff = 1750 - shelter * 980;
      const gainLevel = Math.max(0.06, (0.21 + stormBoost * 0.08) * (1 - shelter * 0.52));
      this.weatherFilter.type = shelter > 0.45 ? 'lowpass' : 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(cutoff, t, 0.35);
      this.weatherFilter.Q.setTargetAtTime(0.65, t, 0.35);
      this.weatherGain.gain.setTargetAtTime(gainLevel, t, 0.4);
      return;
    }

    if (!this.weatherActiveInZone || this.currentWeather === 'clear') {
      this.weatherGain.gain.setTargetAtTime(0, t, 0.35);
      return;
    }

    this.weatherFilter.type = 'lowpass';
    this.weatherFilter.frequency.setTargetAtTime(420 - shelter * 200, t, 0.35);
    this.weatherFilter.Q.setTargetAtTime(1.1, t, 0.35);
    this.weatherGain.gain.setTargetAtTime(0.24 * (1 - shelter * 0.48), t, 0.4);
  }

  private tuneAmbience(): void {
    if (!this.ctx || !this.ambienceOsc || !this.ambienceOsc2 || !this.ambienceFilter) return;
    const t = this.ctx.currentTime;
    if (this.storyVictory) {
      this.ambienceOsc.frequency.setTargetAtTime(110, t, 0.4);
      this.ambienceOsc2.frequency.setTargetAtTime(164.8, t, 0.4);
      this.ambienceFilter.frequency.setTargetAtTime(520, t, 0.4);
      return;
    }
    switch (this.currentZone) {
      case 'overworld':
        this.ambienceOsc.frequency.setTargetAtTime(65.4, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(98, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(220, t, 0.4);
        break;
      case 'arena':
        this.ambienceOsc.frequency.setTargetAtTime(55.0, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(82.4, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(280, t, 0.4);
        break;
      case 'dungeon_crystals':
      case 'dungeon_frost':
      case 'dungeon_stormfall':
        this.ambienceOsc.frequency.setTargetAtTime(73.4, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(146.8, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(420, t, 0.4);
        break;
      case 'dungeon_forest':
      case 'dungeon_biovault':
        this.ambienceOsc.frequency.setTargetAtTime(55, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(110, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(340, t, 0.4);
        break;
      case 'dungeon_underworld':
      case 'dungeon_tomb':
        this.ambienceOsc.frequency.setTargetAtTime(49, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(73.4, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(200, t, 0.4);
        break;
      case 'dungeon_hell':
        this.ambienceOsc.frequency.setTargetAtTime(43.6, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(65.4, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(300, t, 0.4);
        break;
      case 'dungeon_void':
      case 'dungeon_sanctuary':
        this.ambienceOsc.frequency.setTargetAtTime(61.7, t, 0.4);
        this.ambienceOsc2.frequency.setTargetAtTime(123.5, t, 0.4);
        this.ambienceFilter.frequency.setTargetAtTime(440, t, 0.4);
        break;
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (
        !this.ctx ||
        this.ctx.state !== 'running' ||
        !this.musicGain ||
        this.settings.muted ||
        this.isTabHidden ||
        (this.screenMode !== 'playing' && this.screenMode !== 'ending')
      ) {
        return;
      }
      this.playMusicPulse();
    }, 360);
  }

  private playSubKick(vol: number, startHz: number, endHz: number, dur: number, dest: AudioNode, time: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playMusicPulse(): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    this.musicStep = (this.musicStep + 1) % 16;

    if (this.storyVictory) {
      const notes = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.6, 392.0];
      const freq = notes[this.musicStep % notes.length];
      this.playNote(freq, 0.34, 'triangle', 0.14, this.musicGain, t);
      if (this.musicStep % 4 === 0) {
        this.playSubKick(0.18, 92, 48, 0.22, this.musicGain, t);
      }
      return;
    }

    if (this.bossActive || this.currentZone === 'arena') {
      const bass = [55.0, 55.0, 65.4, 61.7, 55.0, 55.0, 73.4, 69.3];
      if (this.musicStep % 2 === 0) {
        const bFreq = bass[(this.musicStep / 2) % bass.length];
        this.playNote(bFreq, 0.22, 'sawtooth', 0.2, this.musicGain, t);
        this.playNote(bFreq * 0.5, 0.24, 'sine', 0.22, this.musicGain, t);
      }
      if (this.musicStep % 4 === 0) {
        this.playSubKick(0.32, 118, 42, 0.18, this.musicGain, t);
        this.playNote(146.8, 0.2, 'square', 0.075, this.musicGain, t);
      }
      return;
    }

    if (this.musicStep % 4 === 0) {
      this.playSubKick(0.2, 95, 44, 0.19, this.musicGain, t);
    }
    if (this.musicStep % 2 === 0) {
      const subBass =
        this.currentZone === 'dungeon_hell'
          ? [49.0, 49.0, 55.0, 58.3]
          : this.currentZone === 'overworld'
          ? [65.4, 65.4, 77.8, 58.3]
          : [55.0, 65.4, 73.4, 61.7];
      this.playNote(subBass[(this.musicStep / 2) % subBass.length], 0.28, 'triangle', 0.16, this.musicGain, t);

      const scale =
        this.currentZone === 'overworld'
          ? [130.8, 155.6, 196.0, 233.1]
          : this.currentZone === 'dungeon_crystals' ||
            this.currentZone === 'dungeon_frost' ||
            this.currentZone === 'dungeon_stormfall'
          ? [196.0, 233.1, 293.7, 349.2]
          : this.currentZone === 'dungeon_hell'
          ? [110.0, 116.5, 164.8, 174.6]
          : this.currentZone === 'dungeon_void' || this.currentZone === 'dungeon_sanctuary'
          ? [164.8, 220.0, 246.9, 329.6]
          : [146.8, 174.6, 220.0, 261.6];
      const note = scale[(this.musicStep / 2) % scale.length];
      this.playNote(note, 0.34, 'sine', 0.11, this.musicGain, t);
    }
  }

  private playNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    dest: AudioNode,
    time: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  public playWeaponFire(weaponId: WeaponId, category?: string): void {
    const dest = this.weaponGain || this.sfxGain;
    if (!this.ctx || !dest || !this.noiseBuffer || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;

    if (weaponId === 'pickaxe' || category === 'tool') {
      this.playNote(580, 0.08, 'triangle', 0.22, dest, t);
      this.playNote(840, 0.11, 'sine', 0.14, dest, t + 0.02);
      this.playSubKick(0.22, 110, 48, 0.09, dest, t);
      return;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const g = this.ctx.createGain();

    if (category === 'shotgun' || weaponId === 'shotgun') {
      filter.frequency.setValueAtTime(720, t);
      g.gain.setValueAtTime(0.58, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      this.playSubKick(0.55, 138, 38, 0.22, dest, t);
    } else if (category === 'launcher' || weaponId === 'crystal_rifle' || weaponId === 'hellfire_rifle') {
      filter.frequency.setValueAtTime(1850, t);
      g.gain.setValueAtTime(0.34, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      this.playSubKick(category === 'launcher' ? 0.52 : 0.34, 145, 40, 0.2, dest, t);
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(category === 'launcher' ? 320 : 580, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.18);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.26, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(og);
      og.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
    } else if (category === 'sniper' || weaponId === 'marksman') {
      filter.frequency.setValueAtTime(1250, t);
      g.gain.setValueAtTime(0.48, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      this.playSubKick(0.45, 165, 42, 0.18, dest, t);
    } else if (category === 'heavy') {
      filter.frequency.setValueAtTime(940, t);
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      this.playSubKick(0.38, 125, 46, 0.13, dest, t);
    } else {
      filter.frequency.setValueAtTime(1380, t);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      this.playSubKick(0.28, 140, 52, 0.1, dest, t);
    }

    noise.connect(filter);
    filter.connect(g);
    g.connect(dest);
    noise.start(t);
    noise.stop(t + 0.28);
  }

  public playExplosion(heavy = true): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(heavy ? 0.72 : 0.5, 120, 28, heavy ? 0.48 : 0.3, this.sfxGain, t);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 640 : 880, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + (heavy ? 0.55 : 0.32));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.62 : 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.58 : 0.34));
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.6);
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(0.26, 150, 55, 0.12, this.sfxGain, t);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, t);
    filter.frequency.exponentialRampToValueAtTime(1600, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.17);
  }

  public playGrenadeThrow(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playNote(260, 0.08, 'triangle', 0.18, this.sfxGain, t);
    this.playNote(420, 0.09, 'sine', 0.14, this.sfxGain, t + 0.04);
  }

  public playZap(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playNote(920, 0.07, 'sawtooth', 0.14, this.sfxGain, t);
    this.playNote(640, 0.09, 'square', 0.12, this.sfxGain, t + 0.04);
    this.playSubKick(0.18, 125, 50, 0.1, this.sfxGain, t);
  }

  public playKillCombo(tier: number): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const base = 360 + Math.min(4, tier) * 80;
    this.playNote(base, 0.09, 'triangle', 0.16, this.sfxGain, t);
    this.playNote(base * 1.25, 0.13, 'triangle', 0.18, this.sfxGain, t + 0.05);
  }

  public playSlowMoPulse(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(0.65, 95, 26, 0.65, this.sfxGain, t);
  }

  public playBikeRev(speedNorm: number): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const freq = 58 + Math.max(0, Math.min(1, speedNorm)) * 54;
    this.playNote(freq, 0.14, 'sawtooth', 0.11, this.sfxGain, t);
    this.playNote(freq * 0.5, 0.16, 'triangle', 0.15, this.sfxGain, t);
  }

  public playBossWarning(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(0.55, 98, 34, 0.36, this.sfxGain, t);
    this.playNote(146.8, 0.22, 'sawtooth', 0.26, this.sfxGain, t);
    this.playNote(138.6, 0.24, 'sawtooth', 0.26, this.sfxGain, t + 0.24);
    this.playNote(110.0, 0.42, 'sawtooth', 0.3, this.sfxGain, t + 0.48);
  }

  public playWorldEventAlert(dramatic = false): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    if (dramatic) {
      this.playSubKick(0.45, 110, 38, 0.3, this.sfxGain, t);
      this.playNote(98.0, 0.32, 'sawtooth', 0.24, this.sfxGain, t);
      this.playNote(146.8, 0.28, 'triangle', 0.24, this.sfxGain, t + 0.16);
      this.playNote(196.0, 0.42, 'triangle', 0.22, this.sfxGain, t + 0.34);
    } else {
      this.playNote(329.6, 0.14, 'triangle', 0.18, this.sfxGain, t);
      this.playNote(440.0, 0.18, 'triangle', 0.2, this.sfxGain, t + 0.11);
      this.playNote(587.3, 0.28, 'sine', 0.18, this.sfxGain, t + 0.22);
    }
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playNote(320, 0.06, 'square', 0.12, this.sfxGain, t);
    this.playNote(520, 0.07, 'square', 0.14, this.sfxGain, t + 0.14);
  }

  public playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(sprinting ? 420 : 300, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.11 : 0.065, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + 0.08);
  }

  public playHitEnemy(heavy = false): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playNote(heavy ? 110 : 185, 0.08, 'triangle', heavy ? 0.3 : 0.18, this.sfxGain, t);
    if (heavy) {
      this.playSubKick(0.26, 115, 45, 0.11, this.sfxGain, t);
    }
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(0.32, 120, 42, 0.16, this.sfxGain, t);
    this.playNote(130, 0.18, 'sawtooth', 0.28, this.sfxGain, t);
  }

  // ---------------------------------------------------------------------------
  // CONTEXT-AWARE ZOMBIE AUDIO (ATTACKS, GROANS & RANDOMIZED DEATH SOUNDS)
  // ---------------------------------------------------------------------------

  public playZombieGroan(category: EnemyCategory = 'normal'): void {
    const dest = this.zombieGain || this.sfxGain;
    if (!this.ctx || !dest || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const variant = Math.floor(Math.random() * 3);
    const osc = this.ctx.createOscillator();
    osc.type = category === 'intelligent' ? 'triangle' : 'sawtooth';

    const startFreq =
      category === 'boss'
        ? 68 + Math.random() * 14
        : category === 'giant'
        ? 82 + Math.random() * 18
        : category === 'intelligent'
        ? 145 + Math.random() * 40
        : 102 + Math.random() * 28;
    const dur = category === 'boss' ? 0.46 : category === 'giant' ? 0.4 : 0.3;

    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.linearRampToValueAtTime(startFreq * (variant === 1 ? 0.62 : 0.74), t + dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = category === 'intelligent' ? 620 : 320;
    filter.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(category === 'boss' ? 0.16 : 0.1, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playZombieAttack(category: EnemyCategory): void {
    const dest = this.zombieGain || this.sfxGain;
    if (!this.ctx || !dest || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const pitchMod = 0.9 + Math.random() * 0.22;

    if (category === 'boss' || category === 'giant') {
      this.playSubKick(0.28, 95 * pitchMod, 36, 0.2, dest, t);
      this.playNote(84 * pitchMod, 0.24, 'sawtooth', 0.14, dest, t);
    } else if (category === 'intelligent') {
      this.playNote(230 * pitchMod, 0.15, 'sawtooth', 0.11, dest, t);
    } else {
      this.playNote(132 * pitchMod, 0.16, 'sawtooth', 0.1, dest, t);
    }
  }

  public playZombieDeath(category: EnemyCategory): void {
    const dest = this.zombieGain || this.sfxGain;
    if (!this.ctx || !dest || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    const variant = Math.floor(Math.random() * 4);
    const pitchJitter = 0.88 + Math.random() * 0.24;

    if (category === 'boss') {
      // Heavy multi-stage boss collapse + demon screech + ground thud
      this.playSubKick(0.55, 88 * pitchJitter, 24, 0.65, dest, t);
      const osc = this.ctx.createOscillator();
      osc.type = variant % 2 === 0 ? 'sawtooth' : 'square';
      const f0 = (variant === 0 ? 155 : variant === 1 ? 132 : 178) * pitchJitter;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.72);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(780, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.72);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.78);
      // Heavy body impact thud
      this.playSubKick(0.45, 72, 26, 0.34, dest, t + 0.32);
      return;
    }

    if (category === 'giant') {
      // Deep cavernous guttural roar collapse + earth thump
      this.playSubKick(0.42, 78 * pitchJitter, 28, 0.44, dest, t);
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const f0 = (variant === 0 ? 96 : variant === 1 ? 112 : 84) * pitchJitter;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.52);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(110, t + 0.52);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.57);
      this.playSubKick(0.32, 68, 28, 0.22, dest, t + 0.24);
      return;
    }

    if (category === 'intelligent') {
      // High feral shriek choking off into wet hiss
      const osc = this.ctx.createOscillator();
      osc.type = variant % 2 === 0 ? 'sawtooth' : 'triangle';
      const f0 = (variant === 0 ? 310 : variant === 1 ? 265 : variant === 2 ? 345 : 240) * pitchJitter;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(82, t + 0.34);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, t);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.38);

      if (this.noiseBuffer) {
        const hiss = this.ctx.createBufferSource();
        hiss.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(1600, t);
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.09, t);
        hg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        hiss.connect(hp);
        hp.connect(hg);
        hg.connect(dest);
        hiss.start(t);
        hiss.stop(t + 0.26);
      }
      this.playSubKick(0.16, 85, 38, 0.14, dest, t + 0.18);
      return;
    }

    // Normal Infected: 4 randomized sagging groan / wet rasp / body drop variants
    const osc = this.ctx.createOscillator();
    osc.type = variant === 2 ? 'triangle' : 'sawtooth';
    const baseHz = [138, 118, 152, 106][variant] * pitchJitter;
    const dur = [0.34, 0.28, 0.38, 0.31][variant];
    osc.frequency.setValueAtTime(baseHz, t);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.42, t + dur);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480 + variant * 60, t);
    lp.frequency.exponentialRampToValueAtTime(135, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    if (this.noiseBuffer && (variant === 0 || variant === 3)) {
      const exhale = this.ctx.createBufferSource();
      exhale.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, t);
      const eg = this.ctx.createGain();
      eg.gain.setValueAtTime(0.08, t);
      eg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      exhale.connect(bp);
      bp.connect(eg);
      eg.connect(dest);
      exhale.start(t);
      exhale.stop(t + 0.24);
    }
    this.playSubKick(0.14, 76, 34, 0.12, dest, t + 0.16);
  }

  public playChestOpen(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playNote(440, 0.14, 'triangle', 0.22, this.sfxGain, t);
    this.playNote(554.3, 0.14, 'triangle', 0.22, this.sfxGain, t + 0.09);
    this.playNote(659.2, 0.28, 'triangle', 0.26, this.sfxGain, t + 0.18);
  }

  public playLevelUp(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlayGameplayAudio()) return;
    const t = this.ctx.currentTime;
    this.playSubKick(0.36, 110, 44, 0.26, this.sfxGain, t);
    [392, 493.8, 587.3, 784].forEach((freq, idx) => {
      this.playNote(freq, 0.24, 'triangle', 0.22, this.sfxGain!, t + idx * 0.08);
    });
  }

  public playUiClick(): void {
    if (
      !this.ctx ||
      !this.sfxGain ||
      this.settings.muted ||
      this.isTabHidden ||
      this.isConnectionBlocked ||
      this.screenMode === 'paused'
    ) {
      return;
    }
    if (this.ctx.state !== 'running') return;
    // Play quiet subtle click via masterGain so it still responds crisply on Title screen too
    const dest = this.screenMode === 'title' ? this.masterGain : this.sfxGain;
    if (!dest) return;
    this.playNote(640, 0.045, 'sine', 0.075, dest, this.ctx.currentTime);
  }

  public dispose(): void {
    this.stopIntroNarration();
    this.stopMenuHorrorMusic(false);
    this.menuWindBuffer = null;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ambienceDetailTimer !== null) {
      clearInterval(this.ambienceDetailTimer);
      this.ambienceDetailTimer = null;
    }
    try {
      this.ambienceOsc?.stop();
      this.ambienceOsc2?.stop();
      this.weatherNoiseSource?.stop();
      this.windNoiseSource?.stop();
      this.cityNoiseSource?.stop();
      this.campfireNoiseSource?.stop();
      this.cavernNoiseSource?.stop();
      this.riftOsc?.stop();
      this.riftOsc2?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
  }
}

export const audioEngine = new SurvivalAudioEngine();
