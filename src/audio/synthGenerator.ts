import { SynthPresetKey } from '../types/music';

const synthCache = new Map<SynthPresetKey, string>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number, pink = true): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buf = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.12;
      }
    }
  }
  return buf;
}

function scheduleWarmNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  midi: number,
  start: number,
  duration: number,
  gainVal: number,
  type: OscillatorType = 'triangle',
  cutoff = 1800,
  pan = 0
) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const panner = ctx.createStereoPanner();

  const freq = midiToFreq(midi);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 1.0025, start);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff * 1.3, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.55), start + duration);
  filter.Q.value = 1.1;

  const attack = Math.min(0.06, duration * 0.2);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainVal, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  panner.pan.value = pan;

  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(env);
  env.connect(panner);
  panner.connect(dest);

  osc.start(start);
  osc2.start(start);
  osc.stop(start + duration + 0.05);
  osc2.stop(start + duration + 0.05);
}

function scheduleKick(ctx: OfflineAudioContext, dest: AudioNode, time: number, level = 0.55, punch = 135) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(punch, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.3);
}

function scheduleHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  level = 0.08,
  decay = 0.045,
  pan = 0.15
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6500;
  const gain = ctx.createGain();
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;

  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  src.connect(hp);
  hp.connect(gain);
  gain.connect(panner);
  panner.connect(dest);

  src.start(time);
  src.stop(time + decay + 0.02);
}

function scheduleSnare(ctx: OfflineAudioContext, dest: AudioNode, noiseBuf: AudioBuffer, time: number, level = 0.18) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;
  bp.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

  src.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + 0.16);
}

export async function getSynthTrackUrl(preset: SynthPresetKey): Promise<string> {
  const cached = synthCache.get(preset);
  if (cached) return cached;

  const sampleRate = 44100;
  const durationMap: Record<SynthPresetKey, number> = {
    midnight: 32,
    minimal: 32,
    ambient: 36,
    modular: 32,
    rain: 34,
    eclipse: 32,
  };
  const duration = durationMap[preset];
  const ctx = new OfflineAudioContext(2, sampleRate * duration, sampleRate);

  // Master bus with gentle limiter/compressor & soft stereo delay
  const master = ctx.createGain();
  master.gain.value = 0.82;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;

  const delayL = ctx.createDelay();
  delayL.delayTime.value = 0.28;
  const delayR = ctx.createDelay();
  delayR.delayTime.value = 0.42;
  const delayGain = ctx.createGain();
  delayGain.gain.value = preset === 'ambient' || preset === 'minimal' ? 0.26 : 0.16;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 1800;

  master.connect(compressor);
  master.connect(delayL);
  delayL.connect(delayFilter);
  delayFilter.connect(delayR);
  delayR.connect(delayGain);
  delayGain.connect(compressor);
  compressor.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 1.5, true);

  if (preset === 'midnight') {
    // 84 BPM Warm Lo-Fi Rhodes (Fmaj7 - Em7 - Dm9 - Cmaj7)
    const chords = [
      [53, 57, 60, 64, 67],
      [52, 55, 59, 62, 67],
      [50, 53, 57, 60, 64],
      [48, 52, 55, 59, 62],
    ];
    const beat = 60 / 84;
    const bar = beat * 4;
    const totalBars = Math.floor(duration / bar);

    // Subtle vinyl crackle bed
    for (let t = 0; t < duration; t += 1.4) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const g = ctx.createGain();
      g.gain.value = 0.045;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200;
      n.connect(f);
      f.connect(g);
      g.connect(master);
      n.start(t);
      n.stop(Math.min(duration, t + 1.45));
    }

    for (let b = 0; b < totalBars; b++) {
      const chord = chords[b % chords.length];
      const t0 = b * bar;
      // Warm Rhodes chord on beat 1 & subtle re-voicing on beat 3.5
      chord.forEach((midi, idx) => {
        scheduleWarmNote(ctx, master, midi, t0 + idx * 0.02, bar * 0.88, 0.09, 'sine', 1500, (idx - 2) * 0.14);
      });
      // Sub bass
      scheduleWarmNote(ctx, master, chord[0] - 12, t0, bar * 0.75, 0.22, 'sine', 420, 0);
      scheduleWarmNote(ctx, master, chord[0] - 12, t0 + beat * 2.5, beat * 1.2, 0.17, 'sine', 380, 0);

      // Gentle melodic pluck
      const melNotes = [chord[3] + 12, chord[4] + 12, chord[2] + 12, chord[1] + 12];
      scheduleWarmNote(ctx, master, melNotes[b % 4], t0 + beat * 1.5, beat * 1.2, 0.06, 'triangle', 1300, 0.22);
      scheduleWarmNote(ctx, master, melNotes[(b + 2) % 4], t0 + beat * 3, beat * 0.9, 0.05, 'triangle', 1200, -0.2);

      // Lo-Fi drums
      scheduleKick(ctx, master, t0, 0.48, 120);
      scheduleKick(ctx, master, t0 + beat * 2.5, 0.36, 115);
      scheduleSnare(ctx, master, noiseBuf, t0 + beat, 0.12);
      scheduleSnare(ctx, master, noiseBuf, t0 + beat * 3, 0.13);
      for (let s = 0; s < 8; s++) {
        scheduleHat(ctx, master, noiseBuf, t0 + s * (beat * 0.5), s % 2 === 0 ? 0.055 : 0.03, 0.04, s % 2 === 0 ? 0.15 : -0.15);
      }
    }
  } else if (preset === 'minimal') {
    // 96 BPM Minimalist Felt Piano & Marimba in D minor
    const beat = 60 / 96;
    const scale = [50, 53, 57, 60, 62, 65, 69, 72, 74];
    const pattern = [0, 2, 4, 6, 4, 3, 2, 5, 1, 3, 5, 7, 5, 4, 2, 1];
    const totalSteps = Math.floor(duration / (beat * 0.5));
    for (let i = 0; i < totalSteps; i++) {
      const t = i * beat * 0.5;
      const note = scale[pattern[i % pattern.length]];
      const pan = Math.sin(i * 0.5) * 0.35;
      scheduleWarmNote(ctx, master, note, t, beat * 1.1, 0.11, 'triangle', 1400, pan);
      if (i % 8 === 0) {
        const root = i % 16 === 0 ? 38 : 41;
        scheduleWarmNote(ctx, master, root, t, beat * 3.8, 0.24, 'sine', 500, 0);
        scheduleWarmNote(ctx, master, root + 19, t, beat * 3.5, 0.08, 'sine', 950, -0.25);
      }
      if (i % 4 === 2) {
        scheduleHat(ctx, master, noiseBuf, t, 0.028, 0.03, 0.2);
      }
    }
  } else if (preset === 'ambient') {
    // 72 BPM Lush Ocean Horizon Pad in Gmaj9
    const chords = [
      [43, 55, 59, 62, 66, 69],
      [40, 52, 55, 59, 62, 66],
      [48, 55, 60, 64, 67, 71],
      [45, 52, 57, 60, 64, 69],
    ];
    const bar = 4.5;
    const totalBars = Math.floor(duration / bar);
    for (let b = 0; b < totalBars; b++) {
      const chord = chords[b % chords.length];
      const t0 = b * bar;
      chord.forEach((midi, idx) => {
        scheduleWarmNote(ctx, master, midi, t0, bar * 1.05, idx === 0 ? 0.18 : 0.075, 'sine', 1100, (idx - 2.5) * 0.2);
      });
      // Soft shimmer overtones
      scheduleWarmNote(ctx, master, chord[4] + 12, t0 + 1.2, 2.8, 0.04, 'sine', 1600, 0.35);
      scheduleWarmNote(ctx, master, chord[5] + 12, t0 + 2.4, 2.2, 0.035, 'sine', 1500, -0.35);
    }
  } else if (preset === 'modular') {
    // 112 BPM Analog Walnut Modular Arp in A minor
    const beat = 60 / 112;
    const step = beat * 0.25;
    const roots = [45, 45, 41, 43];
    const arpOffsets = [0, 7, 12, 15, 19, 15, 12, 7];
    const totalSteps = Math.floor(duration / step);
    for (let s = 0; s < totalSteps; s++) {
      const barIdx = Math.floor(s / 16);
      const root = roots[barIdx % roots.length];
      const t = s * step;
      const arpNote = root + 12 + arpOffsets[s % arpOffsets.length];
      const cutoff = 900 + Math.sin(s * 0.18) * 650;
      scheduleWarmNote(ctx, master, arpNote, t, step * 1.3, 0.085, 'sawtooth', cutoff, (s % 2 === 0 ? -0.25 : 0.25));
      if (s % 4 === 0) {
        scheduleKick(ctx, master, t, 0.52, 130);
        scheduleWarmNote(ctx, master, root - 12, t, step * 3.2, 0.22, 'sawtooth', 420, 0);
      }
      if (s % 4 === 2) {
        scheduleHat(ctx, master, noiseBuf, t, 0.06, 0.05, 0.1);
      }
      if (s % 8 === 4) {
        scheduleSnare(ctx, master, noiseBuf, t, 0.14);
      }
    }
  } else if (preset === 'rain') {
    // 80 BPM Rainy Tokyo Electric Piano in Eb maj7
    const beat = 60 / 80;
    const bar = beat * 4;
    const chords = [
      [51, 55, 58, 62, 65],
      [48, 55, 58, 62, 67],
      [53, 56, 60, 63, 67],
      [46, 53, 56, 60, 65],
    ];
    // Gentle rain ambience
    for (let t = 0; t < duration; t += 1.3) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const g = ctx.createGain();
      g.gain.value = 0.09;
      n.connect(lp);
      lp.connect(g);
      g.connect(master);
      n.start(t);
      n.stop(Math.min(duration, t + 1.35));
    }

    const totalBars = Math.floor(duration / bar);
    for (let b = 0; b < totalBars; b++) {
      const chord = chords[b % chords.length];
      const t0 = b * bar;
      chord.forEach((m, idx) => {
        scheduleWarmNote(ctx, master, m, t0 + idx * 0.035, bar * 0.85, 0.085, 'sine', 1650, (idx - 2) * 0.16);
      });
      scheduleWarmNote(ctx, master, chord[0] - 12, t0, bar * 0.9, 0.22, 'sine', 380, 0);
      scheduleKick(ctx, master, t0, 0.42, 110);
      scheduleSnare(ctx, master, noiseBuf, t0 + beat * 2, 0.11);
      for (let h = 0; h < 8; h++) {
        scheduleHat(ctx, master, noiseBuf, t0 + h * beat * 0.5, 0.035, 0.035, h % 2 === 0 ? 0.2 : -0.2);
      }
    }
  } else {
    // 'eclipse': 118 BPM Deep Melodic House in E minor
    const beat = 60 / 118;
    const bar = beat * 4;
    const chords = [
      [52, 55, 59, 62, 66],
      [48, 52, 55, 59, 64],
      [50, 54, 57, 60, 64],
      [47, 50, 54, 57, 62],
    ];
    const totalBars = Math.floor(duration / bar);
    for (let b = 0; b < totalBars; b++) {
      const chord = chords[b % chords.length];
      const t0 = b * bar;
      // Four-on-the-floor deep kick
      for (let k = 0; k < 4; k++) {
        scheduleKick(ctx, master, t0 + k * beat, 0.56, 138);
        scheduleHat(ctx, master, noiseBuf, t0 + (k + 0.5) * beat, 0.075, 0.06, 0.14);
      }
      // Syncopated deep chord stabs
      [0, 1.5, 2.75].forEach((offset) => {
        chord.forEach((m, idx) => {
          scheduleWarmNote(ctx, master, m, t0 + offset * beat, beat * 0.85, 0.065, 'triangle', 1350, (idx - 2) * 0.15);
        });
      });
      // Rolling sub bass
      for (let s = 0; s < 8; s++) {
        if (s % 2 === 1 || s === 0) {
          scheduleWarmNote(ctx, master, chord[0] - 12, t0 + s * beat * 0.5, beat * 0.45, 0.22, 'sine', 420, 0);
        }
      }
    }
  }

  // Smooth fade-out on last 0.6s
  const fadeStart = Math.max(0, duration - 0.6);
  master.gain.setValueAtTime(0.82, fadeStart);
  master.gain.linearRampToValueAtTime(0.001, duration);

  const rendered = await ctx.startRendering();
  const wavBlob = encodeWav(rendered);
  const url = URL.createObjectURL(wavBlob);
  synthCache.set(preset, url);
  return url;
}
