import { MixerChannelId, SoundMixLevels, SoundscapeId } from '../types/habit';

export const SOUNDSCAPE_OPTIONS: { id: SoundscapeId; label: string; subtitle: string }[] = [
  { id: 'off', label: 'Silent', subtitle: 'Pure quiet' },
  { id: 'rain', label: 'Soft Rain', subtitle: 'Filtered rainfall' },
  { id: 'brown', label: 'Deep Brown', subtitle: 'Warm noise mask' },
  { id: 'lofi', label: 'Warm Drone', subtitle: 'Calm focus chord' },
  { id: 'cafe', label: 'Studio Hum', subtitle: 'Cozy room murmur' },
];

export const MIXER_CHANNELS: {
  id: MixerChannelId;
  label: string;
  subtitle: string;
}[] = [
  { id: 'rain', label: 'Soft Rain', subtitle: 'Filtered rainfall' },
  { id: 'brown', label: 'Deep Brown', subtitle: 'Warm low rumble' },
  { id: 'lofi', label: 'Warm Drone', subtitle: 'Calm focus chord' },
  { id: 'cafe', label: 'Studio Hum', subtitle: 'Cozy room texture' },
];

export const DEFAULT_SOUND_MIX: SoundMixLevels = {
  rain: 0.45,
  brown: 0.3,
  lofi: 0,
  cafe: 0,
};

interface ChannelGraph {
  gain: GainNode;
  nodes: AudioNode[];
}

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimer: number | null = null;
  private currentId: SoundscapeId = 'off';
  private volume = 0.35;
  private mixMode = false;
  private mixChannels = new Map<MixerChannelId, ChannelGraph>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'white' | 'brown' | 'pink'): AudioBuffer {
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    if (type === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.8;
      }
      return buffer;
    }

    // Pink noise approximation
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private disconnectChannel(id: MixerChannelId): void {
    const ch = this.mixChannels.get(id);
    if (!ch) return;
    for (const node of ch.nodes) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore cleanup errors
      }
    }
    this.mixChannels.delete(id);
  }

  private buildChannelGraph(
    ctx: AudioContext,
    id: MixerChannelId,
    destination: AudioNode,
    initialLevel: number
  ): ChannelGraph {
    const channelGain = ctx.createGain();
    channelGain.gain.value = Math.max(0, Math.min(1, initialLevel)) * 0.55;
    channelGain.connect(destination);
    const nodes: AudioNode[] = [channelGain];

    if (id === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      src.connect(filter);
      filter.connect(channelGain);
      src.start();
      nodes.push(src, filter);
    } else if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink');
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 0.55;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 2600;
      src.connect(band);
      band.connect(low);
      low.connect(channelGain);
      src.start();
      nodes.push(src, band, low);
    } else if (id === 'cafe') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink');
      src.loop = true;
      const warm = ctx.createBiquadFilter();
      warm.type = 'lowpass';
      warm.frequency.value = 780;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(warm.frequency);
      src.connect(warm);
      warm.connect(channelGain);
      src.start();
      lfo.start();
      nodes.push(src, warm, lfo, lfoGain);
    } else if (id === 'lofi') {
      const freqs = [130.81, 164.81, 196.0, 246.94];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const chordGain = ctx.createGain();
      chordGain.gain.value = 0.16;
      filter.connect(chordGain);
      chordGain.connect(channelGain);
      nodes.push(filter, chordGain);

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.connect(filter);
        osc.start();
        nodes.push(osc);
      }

      const texture = ctx.createBufferSource();
      texture.buffer = this.createNoiseBuffer(ctx, 'brown');
      texture.loop = true;
      const texGain = ctx.createGain();
      texGain.gain.value = 0.18;
      texture.connect(texGain);
      texGain.connect(channelGain);
      texture.start();
      nodes.push(texture, texGain);
    }

    return { gain: channelGain, nodes };
  }

  public stop(): void {
    if (this.activeTimer !== null) {
      window.clearInterval(this.activeTimer);
      this.activeTimer = null;
    }
    for (const id of Array.from(this.mixChannels.keys())) {
      this.disconnectChannel(id);
    }
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore cleanup errors
      }
    }
    this.activeNodes = [];
    this.masterGain = null;
    this.currentId = 'off';
    this.mixMode = false;
  }

  public setVolume(nextVol: number): void {
    this.volume = Math.max(0, Math.min(1, nextVol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.08);
    }
  }

  public play(id: SoundscapeId, vol?: number): void {
    if (typeof vol === 'number') {
      this.volume = Math.max(0, Math.min(1, vol));
    }
    if (id === 'off') {
      this.stop();
      return;
    }
    if (!this.mixMode && this.currentId === id && this.activeNodes.length > 0) {
      this.setVolume(this.volume);
      return;
    }

    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.value = this.volume * 0.45;
    master.connect(ctx.destination);
    this.masterGain = master;
    this.activeNodes.push(master);
    this.currentId = id;
    this.mixMode = false;

    const graph = this.buildChannelGraph(ctx, id, master, 1);
    this.mixChannels.set(id, graph);
  }

  public playMix(levels: SoundMixLevels, masterVol?: number): void {
    if (typeof masterVol === 'number') {
      this.volume = Math.max(0, Math.min(1, masterVol));
    }
    const anyActive = (Object.values(levels) as number[]).some((v) => v > 0.01);
    if (!anyActive) {
      this.stop();
      return;
    }

    if (!this.mixMode) {
      this.stop();
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.masterGain) {
      const master = ctx.createGain();
      master.gain.value = this.volume * 0.55;
      master.connect(ctx.destination);
      this.masterGain = master;
      this.activeNodes.push(master);
    } else {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.55, ctx.currentTime, 0.08);
    }
    this.mixMode = true;
    this.currentId = 'rain';

    (Object.keys(levels) as MixerChannelId[]).forEach((chId) => {
      const lvl = Math.max(0, Math.min(1, Number(levels[chId] || 0)));
      const existing = this.mixChannels.get(chId);
      if (lvl <= 0.01) {
        if (existing) {
          this.disconnectChannel(chId);
        }
        return;
      }
      if (existing) {
        existing.gain.gain.setTargetAtTime(lvl * 0.55, ctx.currentTime, 0.08);
      } else if (this.masterGain) {
        const graph = this.buildChannelGraph(ctx, chId, this.masterGain, lvl);
        this.mixChannels.set(chId, graph);
      }
    });
  }
}

export const ambientSoundEngine = new AmbientSoundEngine();
