import type { WeatherSettings } from '../types/terrarium';

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;

  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private breezeGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private volume = 0.65;

  private timeOfDay = 11.2;
  private weather: WeatherSettings = {
    preset: 'clear',
    rainIntensity: 0,
    mistDensity: 0.14,
    breezeStrength: 0.18,
    condensation: 0.12,
  };

  private schedulerTimer: number | null = null;
  private nextBirdAt = 0;
  private nextDropAt = 0;
  private nextThunderAt = 0;
  private nextNightChorusAt = 0;

  private initContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Gentle stereo conservatory reverb/echo bus
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.24;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2100;

    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(master);

    this.delayNode = delay;
    this.delayFeedback = feedback;

    // Generate 4-second seamless pink-tinted noise buffer
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buffer;

    // Continuous Rain on Glass & Foliage Layer
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = buffer;
    rainSource.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1150;
    rainFilter.Q.value = 0.55;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSource.start();
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;

    // Continuous Conservatory Mist & Canopy Breeze Layer
    const breezeSource = ctx.createBufferSource();
    breezeSource.buffer = buffer;
    breezeSource.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'lowpass';
    breezeFilter.frequency.value = 340;
    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.0001;
    breezeSource.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(master);
    breezeSource.start();
    this.breezeFilter = breezeFilter;
    this.breezeGain = breezeGain;
  }

  public async setEnabled(next: boolean): Promise<boolean> {
    this.enabled = next;
    if (next) {
      this.initContext();
      if (!this.ctx || !this.masterGain) return false;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume * 0.75, now, 0.35);

      const tMs = performance.now();
      this.nextBirdAt = tMs + 600;
      this.nextDropAt = tMs + 900;
      this.nextThunderAt = tMs + 3500;
      this.nextNightChorusAt = tMs + 1200;

      this.syncContinuousLayers();
      this.startScheduler();
      return true;
    } else {
      this.stopScheduler();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.25);
      }
      return false;
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.75, this.ctx.currentTime, 0.12);
    }
  }

  public updateEnvironment(timeOfDay: number, weather: WeatherSettings): void {
    this.timeOfDay = ((timeOfDay % 24) + 24) % 24;
    this.weather = { ...weather };
    this.syncContinuousLayers();
  }

  private syncContinuousLayers(): void {
    if (!this.ctx || !this.rainGain || !this.rainFilter || !this.breezeGain || !this.breezeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const rainTarget = this.weather.rainIntensity * 0.36;
    const rainFreq = 850 + this.weather.rainIntensity * 950;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.35);
    this.rainFilter.frequency.setTargetAtTime(rainFreq, now, 0.4);

    const breezeTarget = 0.035 + this.weather.breezeStrength * 0.16 + this.weather.mistDensity * 0.04;
    const breezeFreq = 220 + this.weather.breezeStrength * 460;
    this.breezeGain.gain.setTargetAtTime(breezeTarget, now, 0.45);
    this.breezeFilter.frequency.setTargetAtTime(breezeFreq, now, 0.45);
  }

  private startScheduler(): void {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const nowMs = performance.now();

      // Sun elevation proxy: 1 at noon, -1 at midnight
      const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
      const sunElev = Math.sin(sunAngle);
      const isDawn = this.timeOfDay >= 5.2 && this.timeOfDay <= 8.8;
      const dayActivity = Math.max(0, Math.min(1, (sunElev + 0.18) / 0.65));
      const nightActivity = 1 - dayActivity;

      // 1. Rainforest Birds (daytime & dawn chorus, quieter in heavy storms)
      if (nowMs >= this.nextBirdAt) {
        const birdChance = dayActivity * (1 - this.weather.rainIntensity * 0.72);
        if (birdChance > 0.18 && Math.random() < birdChance) {
          this.triggerBirdCall(isDawn ? 1.1 : 0.85);
        }
        const interval = isDawn ? 1700 + Math.random() * 2400 : 2800 + Math.random() * 4400;
        this.nextBirdAt = nowMs + interval;
      }

      // 2. Condensation & Leaf Water Droplets
      if (nowMs >= this.nextDropAt) {
        const moisture = Math.max(
          this.weather.condensation,
          this.weather.rainIntensity * 0.85 + this.weather.mistDensity * 0.6,
        );
        if (Math.random() < 0.25 + moisture * 0.75) {
          this.triggerWaterDrop(moisture);
        }
        const dropInterval = 520 + (1 - moisture) * 2100 + Math.random() * 1100;
        this.nextDropAt = nowMs + dropInterval;
      }

      // 3. Distant Thunder during heavy rain / monsoon
      if (nowMs >= this.nextThunderAt) {
        if (this.weather.rainIntensity >= 0.62 && Math.random() < 0.65) {
          this.triggerDistantThunder(this.weather.rainIntensity);
        }
        this.nextThunderAt = nowMs + 6500 + Math.random() * 9500;
      }

      // 4. Nocturnal Tree Frogs & Crickets
      if (nowMs >= this.nextNightChorusAt) {
        if (nightActivity > 0.28 && Math.random() < nightActivity * 0.85) {
          if (Math.random() < 0.55) {
            this.triggerCricketTrill(nightActivity);
          } else {
            this.triggerTreeFrog(nightActivity);
          }
        }
        this.nextNightChorusAt = nowMs + 1900 + Math.random() * 3100;
      }
    }, 250);
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private triggerBirdCall(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.3;
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);

    const notes = 2 + Math.floor(Math.random() * 3);
    const basePitch = 1650 + Math.random() * 1450;

    for (let i = 0; i < notes; i++) {
      const start = now + i * (0.11 + Math.random() * 0.08);
      const dur = 0.075 + Math.random() * 0.065;

      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const env = ctx.createGain();

      osc.type = 'sine';
      const noteFreq = basePitch * (1 + (Math.random() - 0.35) * 0.28);
      osc.frequency.setValueAtTime(noteFreq, start);
      osc.frequency.exponentialRampToValueAtTime(
        noteFreq * (Math.random() > 0.45 ? 1.24 : 0.82),
        start + dur,
      );

      // Subtle warble vibrato
      mod.frequency.value = 26 + Math.random() * 18;
      modGain.gain.value = 42;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      const peak = (0.032 + Math.random() * 0.024) * intensity;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(peak, start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(env);
      env.connect(panner);

      osc.start(start);
      mod.start(start);
      osc.stop(start + dur + 0.02);
      mod.stop(start + dur + 0.02);
    }
  }

  private triggerWaterDrop(moisture: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.1;

    const startFreq = 620 + Math.random() * 680;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 2.15, now + 0.048);

    const amp = 0.022 + moisture * 0.034;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);

    osc.start(now);
    osc.stop(now + 0.09);
  }

  private triggerDistantThunder(rainIntensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(145, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + 3.4);

    const env = ctx.createGain();
    const peak = 0.22 + (rainIntensity - 0.6) * 0.35;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.22);
    env.gain.linearRampToValueAtTime(peak * 0.45, now + 0.85);
    env.gain.linearRampToValueAtTime(peak * 0.72, now + 1.35);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 0.8;

    src.connect(filter);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);

    src.start(now);
    src.stop(now + 3.9);
  }

  private triggerCricketTrill(nightActivity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.4;

    osc.type = 'sine';
    osc.frequency.value = 3950 + Math.random() * 550;

    const pulses = 4 + Math.floor(Math.random() * 3);
    const amp = 0.012 * nightActivity;
    env.gain.setValueAtTime(0.0001, now);
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.055;
      env.gain.linearRampToValueAtTime(amp, t + 0.012);
      env.gain.linearRampToValueAtTime(0.0001, t + 0.042);
    }

    osc.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + pulses * 0.055 + 0.03);
  }

  private triggerTreeFrog(nightActivity: number): void {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.2;
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);

    const chirps = 2;
    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.24;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.09);

      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 2.5;

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.025 * nightActivity, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

      osc.connect(filter);
      filter.connect(env);
      env.connect(panner);

      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  public dispose(): void {
    this.enabled = false;
    this.stopScheduler();
    if (this.delayFeedback) {
      this.delayFeedback.disconnect();
      this.delayFeedback = null;
    }
    if (this.delayNode) {
      this.delayNode.disconnect();
      this.delayNode = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
