export class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private stepIdx = 0;
  private muted = false;
  private musicVol = 0.35;
  private sfxVol = 0.7;
  private mode: 'menu' | 'world' | 'garage' = 'menu';

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      // Engine synth nodes
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      this.engineGain.connect(engineFilter);
      engineFilter.connect(this.sfxGain);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 72;
      this.engineOsc1.connect(this.engineGain);
      this.engineOsc1.start();

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 144;
      this.engineOsc2.connect(this.engineGain);
      this.engineOsc2.start();

      // Siren synth
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sine';
      this.sirenOsc.frequency.value = 650;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenOsc.start();

      // White noise buffer for tire screech & ambient ocean/rain
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = buffer;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1750;
      screechFilter.Q.value = 6;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);
      screechSrc.start();

      const ambSrc = this.ctx.createBufferSource();
      ambSrc.buffer = buffer;
      ambSrc.loop = true;
      const ambFilter = this.ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 380;
      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.04;
      ambSrc.connect(ambFilter);
      ambFilter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.sfxGain);
      ambSrc.start();

      this.startSynthwaveLoop();
    } catch {
      // Ignore audio errors on headless/restricted browsers
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  public setVolumes(musicVol: number, sfxVol: number): void {
    this.musicVol = musicVol;
    this.sfxVol = sfxVol;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.mode === 'menu' ? musicVol : musicVol * 0.35, this.ctx.currentTime, 0.1);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(sfxVol, this.ctx.currentTime, 0.08);
    }
  }

  public setMode(mode: 'menu' | 'world' | 'garage'): void {
    this.mode = mode;
    if (!this.ctx || !this.musicGain || !this.engineGain) return;
    this.musicGain.gain.setTargetAtTime(mode === 'menu' ? this.musicVol : this.musicVol * 0.25, this.ctx.currentTime, 0.2);
    if (mode !== 'world') {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      if (this.sirenGain) this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      if (this.screechGain) this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  public updateDriving(
    inCar: boolean,
    rpm: number,
    throttle: number,
    baseFreq: number,
    cylinders: number,
    drifting: boolean,
    wantedActive: boolean,
    timeSec: number,
    isRaining: boolean,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2) return;
    const now = this.ctx.currentTime;

    if (inCar && this.mode === 'world') {
      const rpmNorm = Math.max(0, Math.min(1, (rpm - 900) / 7600));
      const cylMult = 0.8 + cylinders * 0.032;
      const f1 = baseFreq * cylMult * (0.78 + rpmNorm * 2.15);
      this.engineOsc1.frequency.setTargetAtTime(f1, now, 0.05);
      this.engineOsc2.frequency.setTargetAtTime(f1 * 1.5, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.06 + throttle * 0.09 + rpmNorm * 0.04, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
    }

    if (this.screechGain) {
      this.screechGain.gain.setTargetAtTime(inCar && drifting ? 0.08 : 0, now, 0.05);
    }

    if (this.sirenGain && this.sirenOsc) {
      if (wantedActive && this.mode === 'world') {
        const wail = 620 + Math.sin(timeSec * 4.5) * 260;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
        this.sirenGain.gain.setTargetAtTime(0.045, now, 0.1);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }

    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(isRaining ? 0.09 : 0.025, now, 0.25);
    }
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    g.gain.setValueAtTime(0.28 * Math.min(1, intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playDoor(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playCash(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      g.gain.setValueAtTime(0.11, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.2);
    });
  }

  public playCheckpoint(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private startSynthwaveLoop(): void {
    if (this.musicInterval !== null) return;
    const bassNotes = [110, 110, 130.81, 130.81, 98, 98, 123.47, 123.47];
    const arpNotes = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 493.88];
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bFreq = bassNotes[this.stepIdx % bassNotes.length];
      const aFreq = arpNotes[this.stepIdx % arpNotes.length];

      // Warm analog bass pulse
      const bass = this.ctx.createOscillator();
      const bFilter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(320, now);
      bGain.gain.setValueAtTime(0.09, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      bass.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + 0.25);

      // Sunset shimmer arp
      const arp = this.ctx.createOscillator();
      const aGain = this.ctx.createGain();
      arp.type = 'triangle';
      arp.frequency.setValueAtTime(aFreq, now);
      aGain.gain.setValueAtTime(0.04, now);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      arp.connect(aGain);
      aGain.connect(this.musicGain);
      arp.start(now);
      arp.stop(now + 0.24);

      this.stepIdx++;
    }, 260);
  }

  public dispose(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
