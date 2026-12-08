import {
  AudioStyleAnalysis,
  MoodPresetId,
  ShivaMusicStyle,
  VisualizerStyle,
} from '../types/studio';

export const SHIVA_MUSIC_STYLES: ShivaMusicStyle[] = [
  'Heavy Bass Trap',
  'Aggressive Hip-Hop & Rap',
  'Cosmic Psy-Trance',
  'Cinematic Tandav Orchestral',
  '432Hz Deep Meditation',
];

export const STYLE_VISUAL_MAP: Record<
  ShivaMusicStyle,
  {
    presetId: MoodPresetId;
    visualizerStyle: VisualizerStyle;
    shortTag: string;
  }
> = {
  'Heavy Bass Trap': {
    presetId: 'tandav-fire',
    visualizerStyle: 'circular',
    shortTag: 'Heavy Bass Trap',
  },
  'Aggressive Hip-Hop & Rap': {
    presetId: 'mahakal-storm',
    visualizerStyle: 'bars',
    shortTag: 'Aggressive Hip-Hop & Rap',
  },
  'Cosmic Psy-Trance': {
    presetId: 'cosmic-neon',
    visualizerStyle: 'circular',
    shortTag: 'Cosmic Psy-Trance',
  },
  'Cinematic Tandav Orchestral': {
    presetId: 'tandav-fire',
    visualizerStyle: 'mirror',
    shortTag: 'Cinematic Tandav Orchestral',
  },
  '432Hz Deep Meditation': {
    presetId: 'kailash-dhyan',
    visualizerStyle: 'circular',
    shortTag: '432Hz Deep Meditation',
  },
};

export function getPresetForShivaStyle(style: ShivaMusicStyle): {
  presetId: MoodPresetId;
  visualizerStyle: VisualizerStyle;
} {
  const entry = STYLE_VISUAL_MAP[style] || STYLE_VISUAL_MAP['Heavy Bass Trap'];
  return {
    presetId: entry.presetId,
    visualizerStyle: entry.visualizerStyle,
  };
}

export function detectStyleFromFilenameFallback(songName: string): AudioStyleAnalysis {
  const lower = songName.toLowerCase();
  let style: ShivaMusicStyle = 'Heavy Bass Trap';
  let bpm = 140;

  if (/432|medit|dhyan|calm|peace|om\b|mantra|kailash|flute|bansuri|lofi|ambient/.test(lower)) {
    style = '432Hz Deep Meditation';
    bpm = 72;
  } else if (/psy|trance|edm|techno|cosmic|neon|space|dj|rave/.test(lower)) {
    style = 'Cosmic Psy-Trance';
    bpm = 138;
  } else if (/rap|hip|hop|drill|bhairav|kaal|angry|flow|cypher/.test(lower)) {
    style = 'Aggressive Hip-Hop & Rap';
    bpm = 112;
  } else if (/orchestr|cinematic|stotram|tandav|katha|puran|epic|brahm/.test(lower)) {
    style = /trap|bass|phonk|beat/.test(lower)
      ? 'Heavy Bass Trap'
      : 'Cinematic Tandav Orchestral';
    bpm = /trap|bass|phonk|beat/.test(lower) ? 140 : 104;
  }

  const mapped = getPresetForShivaStyle(style);
  return {
    style,
    presetId: mapped.presetId,
    visualizerStyle: mapped.visualizerStyle,
    bpm,
    subBassEnergy: style === 'Heavy Bass Trap' ? 0.72 : 0.45,
    transientPunch: style === '432Hz Deep Meditation' ? 0.18 : 0.56,
    dynamicRange: style === 'Cinematic Tandav Orchestral' ? 0.68 : 0.42,
    source: 'filename-fallback',
  };
}

async function renderFilteredMono(
  sourceSlice: Float32Array,
  sourceRate: number,
  targetRate: number,
  filterType: BiquadFilterType,
  freqHz: number
): Promise<Float32Array> {
  const offline = new OfflineAudioContext(
    1,
    Math.max(1, Math.floor((sourceSlice.length / sourceRate) * targetRate)),
    targetRate
  );
  const buf = offline.createBuffer(1, sourceSlice.length, sourceRate);
  buf.getChannelData(0).set(sourceSlice);

  const src = offline.createBufferSource();
  src.buffer = buf;

  const filter = offline.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freqHz;
  filter.Q.value = 0.707;

  src.connect(filter);
  filter.connect(offline.destination);
  src.start(0);

  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

function estimateBpmFromOnsets(onsets: Float32Array, frameRateHz: number): number {
  const minLag = Math.floor((60 * frameRateHz) / 168); // ~168 BPM
  const maxLag = Math.ceil((60 * frameRateHz) / 68); // ~68 BPM

  let mean = 0;
  for (let i = 0; i < onsets.length; i++) mean += onsets[i];
  mean /= Math.max(1, onsets.length);

  let bestLag = Math.round((60 * frameRateHz) / 130);
  let bestScore = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const count = onsets.length - lag;
    if (count <= 0) continue;
    for (let i = 0; i < count; i++) {
      sum += (onsets[i] - mean) * (onsets[i + lag] - mean);
    }
    const score = sum / count;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  return Math.round((60 * frameRateHz) / Math.max(1, bestLag));
}

export async function analyzeAudioStyleFromBuffer(
  audioBuffer: AudioBuffer,
  songNameHint = ''
): Promise<AudioStyleAnalysis> {
  try {
    const sampleRate = audioBuffer.sampleRate;
    const totalSamples = audioBuffer.length;
    const durationSec = audioBuffer.duration || totalSamples / sampleRate;

    // Pick a representative 24s window starting around 20% into the track to avoid silent intros
    const windowSec = Math.min(24, durationSec);
    const startSec = durationSec > 32 ? durationSec * 0.2 : 0;
    const startIdx = Math.min(totalSamples - 1, Math.max(0, Math.floor(startSec * sampleRate)));
    const sliceLen = Math.min(totalSamples - startIdx, Math.max(1024, Math.floor(windowSec * sampleRate)));

    const mono = new Float32Array(sliceLen);
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    for (let i = 0; i < sliceLen; i++) {
      const a = ch0[startIdx + i] || 0;
      mono[i] = ch1 ? 0.5 * (a + (ch1[startIdx + i] || 0)) : a;
    }

    const analysisRate = 22050;
    const [lowSamples, highSamples] = await Promise.all([
      renderFilteredMono(mono, sampleRate, analysisRate, 'lowpass', 135),
      renderFilteredMono(mono, sampleRate, analysisRate, 'highpass', 2200),
    ]);

    // Overall RMS & peak on raw mono
    let totalSq = 0;
    let peakAmp = 0;
    for (let i = 0; i < mono.length; i++) {
      const v = Math.abs(mono[i]);
      totalSq += v * v;
      if (v > peakAmp) peakAmp = v;
    }
    const overallRms = Math.sqrt(totalSq / Math.max(1, mono.length)) + 1e-6;

    // Sub-bass & treble RMS ratios
    let lowSq = 0;
    for (let i = 0; i < lowSamples.length; i++) {
      lowSq += lowSamples[i] * lowSamples[i];
    }
    const lowRms = Math.sqrt(lowSq / Math.max(1, lowSamples.length));

    let highSq = 0;
    for (let i = 0; i < highSamples.length; i++) {
      highSq += highSamples[i] * highSamples[i];
    }
    const highRms = Math.sqrt(highSq / Math.max(1, highSamples.length));

    const subBassEnergy = Math.min(1, lowRms / overallRms);
    const trebleRatio = Math.min(1, (highRms / overallRms) * 1.4);

    // 10ms energy envelope (100 Hz frame rate) for transient punch, dynamic range, and BPM
    const frameRateHz = 100;
    const hop = Math.max(1, Math.floor(sampleRate / frameRateHz));
    const frameCount = Math.floor(mono.length / hop);
    const frameRms = new Float32Array(Math.max(1, frameCount));
    const onsets = new Float32Array(Math.max(1, frameCount));

    for (let f = 0; f < frameCount; f++) {
      let sq = 0;
      const base = f * hop;
      for (let j = 0; j < hop; j++) {
        const s = mono[base + j];
        sq += s * s;
      }
      const r = Math.sqrt(sq / hop);
      frameRms[f] = r;
      onsets[f] = f > 0 ? Math.max(0, r - frameRms[f - 1]) : 0;
    }

    let onsetSum = 0;
    let sharpHits = 0;
    const onsetThreshold = overallRms * 0.22;
    for (let f = 1; f < frameCount; f++) {
      onsetSum += onsets[f];
      if (onsets[f] > onsetThreshold) {
        sharpHits++;
      }
    }
    const meanOnsetRatio = onsetSum / (Math.max(1, frameCount) * overallRms);
    const hitRatePerSec = (sharpHits / Math.max(1, frameCount)) * frameRateHz;
    const transientPunch = Math.min(1, meanOnsetRatio * 2.6 + Math.min(0.4, hitRatePerSec / 18));

    // Dynamic range from 95th vs 20th percentile frame energy + crest factor
    const sortedRms = Float32Array.from(frameRms).sort();
    const p20 = sortedRms[Math.floor(sortedRms.length * 0.2)] + 1e-5;
    const p95 = sortedRms[Math.floor(sortedRms.length * 0.95)] + 1e-5;
    const dbSpread = 20 * Math.log10(p95 / p20);
    const crestFactor = peakAmp / overallRms;
    const dynamicRange = Math.min(1, Math.max(0, (dbSpread - 4) / 22) * 0.7 + Math.min(0.3, crestFactor / 14));

    const bpm = estimateBpmFromOnsets(onsets, frameRateHz);
    const lowerHint = songNameHint.toLowerCase();

    let style: ShivaMusicStyle;
    if (
      (transientPunch < 0.25 && subBassEnergy < 0.52) ||
      (/432|medit|dhyan|calm|mantra|flute/.test(lowerHint) && transientPunch < 0.38)
    ) {
      style = '432Hz Deep Meditation';
    } else if (
      (bpm >= 132 && trebleRatio >= 0.22 && transientPunch >= 0.28) ||
      (/psy|trance|techno/.test(lowerHint) && bpm >= 120)
    ) {
      style = 'Cosmic Psy-Trance';
    } else if (
      subBassEnergy >= 0.48 &&
      (bpm <= 105 || bpm >= 126) &&
      transientPunch >= 0.28
    ) {
      style = 'Heavy Bass Trap';
    } else if (transientPunch >= 0.42 && hitRatePerSec >= 3.0) {
      style = 'Aggressive Hip-Hop & Rap';
    } else if (dynamicRange >= 0.42 || /orchestr|cinematic|stotram/.test(lowerHint)) {
      style = 'Cinematic Tandav Orchestral';
    } else if (subBassEnergy >= 0.42) {
      style = 'Heavy Bass Trap';
    } else {
      style = 'Aggressive Hip-Hop & Rap';
    }

    const mapped = getPresetForShivaStyle(style);
    return {
      style,
      presetId: mapped.presetId,
      visualizerStyle: mapped.visualizerStyle,
      bpm,
      subBassEnergy: Number(subBassEnergy.toFixed(2)),
      transientPunch: Number(transientPunch.toFixed(2)),
      dynamicRange: Number(dynamicRange.toFixed(2)),
      source: 'audio-buffer',
    };
  } catch {
    return detectStyleFromFilenameFallback(songNameHint);
  }
}
