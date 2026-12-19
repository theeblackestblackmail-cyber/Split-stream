export type StreamId = 'A' | 'B';
export type PanMode = 'stereo' | 'left' | 'right';

interface StreamChannel {
  gainNode: GainNode;
  pannerNode: StereoPannerNode;
  analyserNode: AnalyserNode;
  audioElement: HTMLAudioElement | null;
  mediaSource: MediaElementAudioSourceNode | null;
  useSynth: boolean;
  isPlaying: boolean;
  volume: number;
  panMode: PanMode;
  timerId: number | null;
  stepIndex: number;
}

export interface AudioMeterSnapshot {
  streamALevel: number;
  streamBLevel: number;
  leftEarLevel: number;
  rightEarLevel: number;
}

/**
 * Dual-Stream Web Audio API Engine powering live in-browser testing of SplitStream Audio.
 *
 * Mirrors Tier 1 Android behavior:
 * - Two completely independent concurrent audio pipelines (Stream A & Stream B).
 * - Real-time hard Left (-1.0) / hard Right (+1.0) StereoPannerNode isolation for Pod Split Mode.
 * - Built-in dual procedural synth generators (so users can audition dual streams & L/R split
 *   immediately) plus support for local audio/video files and direct media URLs.
 */
export class DualWebAudioEngine {
  private ctx: AudioContext | null = null;
  private masterLeftAnalyser: AnalyserNode | null = null;
  private masterRightAnalyser: AnalyserNode | null = null;
  private channels: Record<StreamId, StreamChannel | null> = { A: null, B: null };

  // Warm Lo-Fi Minor-9th chord frequencies for Stream A (Midnight Architecture)
  private readonly chordsA: number[][] = [
    [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [196.0, 246.94, 293.66, 349.23, 440.0], // G9
    [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
  ];

  // Crisp rhythmic studio pulse / pentatonic arpeggio for Stream B (Studio Sessions)
  private readonly notesB: number[] = [
    293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63,
  ];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master stereo splitter to measure actual Left Earbud and Right Earbud energy
      const splitter = this.ctx.createChannelSplitter(2);
      this.masterLeftAnalyser = this.ctx.createAnalyser();
      this.masterRightAnalyser = this.ctx.createAnalyser();
      this.masterLeftAnalyser.fftSize = 256;
      this.masterRightAnalyser.fftSize = 256;

      this.channels.A = this.createChannel(this.ctx, splitter, 0.82);
      this.channels.B = this.createChannel(this.ctx, splitter, 0.76);

      splitter.connect(this.masterLeftAnalyser, 0);
      splitter.connect(this.masterRightAnalyser, 1);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createChannel(
    ctx: AudioContext,
    masterSplitter: ChannelSplitterNode,
    initialVolume: number
  ): StreamChannel {
    const gainNode = ctx.createGain();
    gainNode.gain.value = initialVolume;

    const pannerNode = ctx.createStereoPanner();
    pannerNode.pan.value = 0;

    const analyserNode = ctx.createAnalyser();
    analyserNode.fftSize = 256;

    gainNode.connect(analyserNode);
    analyserNode.connect(pannerNode);
    pannerNode.connect(ctx.destination);
    pannerNode.connect(masterSplitter);

    return {
      gainNode,
      pannerNode,
      analyserNode,
      audioElement: null,
      mediaSource: null,
      useSynth: true,
      isPlaying: false,
      volume: initialVolume,
      panMode: 'stereo',
      timerId: null,
      stepIndex: 0,
    };
  }

  public setPlaying(id: StreamId, play: boolean): void {
    const ctx = this.ensureContext();
    const ch = this.channels[id];
    if (!ch) return;

    ch.isPlaying = play;

    if (ch.useSynth) {
      if (play) {
        this.startSynthLoop(id, ctx, ch);
      } else {
        this.stopSynthLoop(ch);
      }
    } else if (ch.audioElement) {
      if (play) {
        void ch.audioElement.play().catch(() => {
          // Fallback to synth if remote URL rejects CORS/autoplay
          ch.useSynth = true;
          this.startSynthLoop(id, ctx, ch);
        });
      } else {
        ch.audioElement.pause();
      }
    }
  }

  public setVolume(id: StreamId, volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    const ch = this.channels[id];
    if (ch && this.ctx) {
      ch.volume = clamped;
      ch.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
  }

  public setPanMode(id: StreamId, mode: PanMode): void {
    const ch = this.channels[id];
    if (ch && this.ctx) {
      ch.panMode = mode;
      const targetPan = mode === 'left' ? -1 : mode === 'right' ? 1 : 0;
      ch.pannerNode.pan.setTargetAtTime(targetPan, this.ctx.currentTime, 0.03);
    }
  }

  public async setSinkDevice(id: StreamId, sinkId: string): Promise<boolean> {
    const ch = this.channels[id];
    const el = ch?.audioElement as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (el && typeof el.setSinkId === 'function' && sinkId) {
      try {
        await el.setSinkId(sinkId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public loadMediaUrl(id: StreamId, url: string): void {
    const ctx = this.ensureContext();
    const ch = this.channels[id];
    if (!ch) return;

    this.stopSynthLoop(ch);

    if (ch.audioElement) {
      ch.audioElement.pause();
      ch.audioElement.src = '';
    }
    if (ch.mediaSource) {
      try {
        ch.mediaSource.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.loop = true;
    audio.src = url;

    const source = ctx.createMediaElementSource(audio);
    source.connect(ch.gainNode);

    ch.audioElement = audio;
    ch.mediaSource = source;
    ch.useSynth = false;
    ch.isPlaying = true;
    void audio.play().catch(() => {
      ch.isPlaying = false;
    });
  }

  public resetToBuiltInDemo(id: StreamId, playNow: boolean): void {
    const ctx = this.ensureContext();
    const ch = this.channels[id];
    if (!ch) return;

    if (ch.audioElement) {
      ch.audioElement.pause();
    }
    ch.useSynth = true;
    ch.isPlaying = playNow;
    if (playNow) {
      this.startSynthLoop(id, ctx, ch);
    } else {
      this.stopSynthLoop(ch);
    }
  }

  private startSynthLoop(id: StreamId, ctx: AudioContext, ch: StreamChannel): void {
    this.stopSynthLoop(ch);

    const trigger = () => {
      if (!ch.isPlaying || !this.ctx) return;
      const now = ctx.currentTime;

      if (id === 'A') {
        // Warm Rhodes-like chord pad
        const chord = this.chordsA[ch.stepIndex % this.chordsA.length];
        chord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          const filter = ctx.createBiquadFilter();

          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1100, now);

          env.gain.setValueAtTime(0.0001, now);
          env.gain.exponentialRampToValueAtTime(0.075, now + 0.14);
          env.gain.exponentialRampToValueAtTime(0.001, now + 1.85);

          osc.connect(filter);
          filter.connect(env);
          env.connect(ch.gainNode);

          osc.start(now);
          osc.stop(now + 1.9);
        });
      } else {
        // Studio plucky arpeggio + gentle rhythmic pulse so it contrasts clearly against Stream A
        const freq = this.notesB[ch.stepIndex % this.notesB.length];
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(freq * 1.5, now);
        filter.Q.value = 1.4;

        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

        osc.connect(filter);
        filter.connect(env);
        env.connect(ch.gainNode);

        osc.start(now);
        osc.stop(now + 0.38);

        // Soft sub kick on downbeats
        if (ch.stepIndex % 4 === 0) {
          const kick = ctx.createOscillator();
          const kickEnv = ctx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(120, now);
          kick.frequency.exponentialRampToValueAtTime(48, now + 0.14);
          kickEnv.gain.setValueAtTime(0.16, now);
          kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          kick.connect(kickEnv);
          kickEnv.connect(ch.gainNode);
          kick.start(now);
          kick.stop(now + 0.2);
        }
      }

      ch.stepIndex += 1;
    };

    trigger();
    const intervalMs = id === 'A' ? 1800 : 420;
    ch.timerId = window.setInterval(trigger, intervalMs);
  }

  private stopSynthLoop(ch: StreamChannel): void {
    if (ch.timerId !== null) {
      window.clearInterval(ch.timerId);
      ch.timerId = null;
    }
  }

  public getMeterSnapshot(): AudioMeterSnapshot {
    const readRms = (analyser: AnalyserNode | null | undefined): number => {
      if (!analyser) return 0;
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const normalized = (data[i] - 128) / 128;
        sum += normalized * normalized;
      }
      const rms = Math.sqrt(sum / data.length);
      return Math.min(1, rms * 3.8);
    };

    return {
      streamALevel: this.channels.A?.isPlaying ? readRms(this.channels.A.analyserNode) : 0,
      streamBLevel: this.channels.B?.isPlaying ? readRms(this.channels.B.analyserNode) : 0,
      leftEarLevel: readRms(this.masterLeftAnalyser),
      rightEarLevel: readRms(this.masterRightAnalyser),
    };
  }

  public dispose(): void {
    (['A', 'B'] as StreamId[]).forEach((id) => {
      const ch = this.channels[id];
      if (ch) {
        this.stopSynthLoop(ch);
        ch.audioElement?.pause();
      }
    });
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
