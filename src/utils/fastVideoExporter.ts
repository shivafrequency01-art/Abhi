import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4BufferTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmBufferTarget } from 'webm-muxer';
import { ShivaVisualizerEngine } from '../canvas/ShivaVisualizerEngine';
import {
  AudioMetrics,
  LoadedVaultArtwork,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  StudioSettings,
  ShivaAssetSelection,
} from '../types/studio';
import { sanitizeFilename } from './videoRecorder';
import { OUTRO_DURATION_SEC, renderShivaOutroFrame } from './shivaOutroRenderer';
import { INTRO_DURATION_SEC, renderShivaIntroOverlay } from './shivaIntroRenderer';

const FFT_SIZE = 2048;
const BIN_COUNT = FFT_SIZE / 2;

// Precompute Hann window & bit-reversal table for fast Radix-2 FFT
const HANN_WINDOW = new Float32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i++) {
  HANN_WINDOW[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
}

const BIT_REVERSE = new Uint16Array(FFT_SIZE);
{
  const bits = Math.log2(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) {
    let rev = 0;
    for (let j = 0; j < bits; j++) {
      if ((i >> j) & 1) rev |= 1 << (bits - 1 - j);
    }
    BIT_REVERSE[i] = rev;
  }
}

function computeFftFrame(
  monoSamples: Float32Array,
  sampleOffset: number,
  sampleRate: number,
  re: Float32Array,
  im: Float32Array,
  freqData: Uint8Array,
  timeData: Uint8Array
): AudioMetrics {
  const totalSamples = monoSamples.length;

  for (let i = 0; i < FFT_SIZE; i++) {
    const idx = sampleOffset + i;
    const sample = idx >= 0 && idx < totalSamples ? monoSamples[idx] : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    timeData[i] = Math.round((clamped + 1) * 127.5);
    const revIdx = BIT_REVERSE[i];
    re[revIdx] = clamped * HANN_WINDOW[i];
    im[revIdx] = 0;
  }

  // Iterative Cooley-Tukey Radix-2 FFT
  for (let size = 2; size <= FFT_SIZE; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let start = 0; start < FFT_SIZE; start += size) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < half; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const tRe = wRe * re[oddIdx] - wIm * im[oddIdx];
        const tIm = wRe * im[oddIdx] + wIm * re[oddIdx];

        re[oddIdx] = re[evenIdx] - tRe;
        im[oddIdx] = im[evenIdx] - tIm;
        re[evenIdx] += tRe;
        im[evenIdx] += tIm;

        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }

  const minDb = -88;
  const maxDb = -12;
  const dbRange = maxDb - minDb;
  const normScale = 2 / (FFT_SIZE * 0.5);

  for (let i = 0; i < BIN_COUNT; i++) {
    const mag = Math.hypot(re[i], im[i]) * normScale;
    const db = 20 * Math.log10(mag + 1e-6);
    const normalized = Math.max(0, Math.min(1, (db - minDb) / dbRange));
    freqData[i] = Math.round(normalized * 255);
  }

  const nyquist = sampleRate / 2;
  const hzPerBin = nyquist / BIN_COUNT;

  const bassStart = Math.max(1, Math.floor(20 / hzPerBin));
  const bassEnd = Math.min(BIN_COUNT - 1, Math.ceil(150 / hzPerBin));
  const midStart = bassEnd + 1;
  const midEnd = Math.min(BIN_COUNT - 1, Math.ceil(2500 / hzPerBin));
  const trebleStart = midEnd + 1;
  const trebleEnd = Math.min(BIN_COUNT - 1, Math.ceil(14000 / hzPerBin));

  let bassSum = 0;
  for (let i = bassStart; i <= bassEnd; i++) bassSum += freqData[i];
  const bass = bassSum / (Math.max(1, bassEnd - bassStart + 1) * 255);

  let midSum = 0;
  for (let i = midStart; i <= midEnd; i++) midSum += freqData[i];
  const mid = midSum / (Math.max(1, midEnd - midStart + 1) * 255);

  let trebleSum = 0;
  for (let i = trebleStart; i <= trebleEnd; i++) trebleSum += freqData[i];
  const treble = trebleSum / (Math.max(1, trebleEnd - trebleStart + 1) * 255);

  const overall = bass * 0.5 + mid * 0.32 + treble * 0.18;

  return {
    bass: Math.min(1, bass * 1.15),
    mid: Math.min(1, mid * 1.25),
    treble: Math.min(1, treble * 1.45),
    overall: Math.min(1, overall * 1.2),
  };
}

async function normalizeAudioToStereo48k(buffer: AudioBuffer): Promise<AudioBuffer> {
  if (buffer.sampleRate === 48000 && buffer.numberOfChannels === 2) {
    return buffer;
  }
  const targetRate = 48000;
  const length = Math.max(1, Math.ceil(buffer.duration * targetRate));
  const offline = new OfflineAudioContext(2, length, targetRate);
  const src = offline.createBufferSource();
  src.buffer = buffer;
  src.connect(offline.destination);
  src.start(0);
  return await offline.startRendering();
}

async function selectBestExportConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error('Your browser does not support WebCodecs fast video export.');
  }

  const hwModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference'];

  // Try MP4 (H.264 + AAC) first
  const h264Candidates = ['avc1.4d002a', 'avc1.420028', 'avc1.64002a', 'avc1.42001f'];
  const aSupportAac = await AudioEncoder.isConfigSupported({
    codec: 'mp4a.40.2',
    sampleRate: 48000,
    numberOfChannels: 2,
    bitrate: 192_000,
  });

  if (aSupportAac.supported) {
    for (const hw of hwModes) {
      for (const avcCodec of h264Candidates) {
        const vSupport = await VideoEncoder.isConfigSupported({
          codec: avcCodec,
          width,
          height,
          bitrate,
          framerate: fps,
          latencyMode: 'realtime',
          hardwareAcceleration: hw,
        });
        if (vSupport.supported) {
          return {
            format: 'mp4' as const,
            videoCodec: avcCodec,
            audioCodec: 'mp4a.40.2',
            hardwareAcceleration: hw,
            mimeType: 'video/mp4',
          };
        }
      }
    }
  }

  // Fallback to WebM (VP8 or VP9 + Opus) — universally supported in Chromium/Firefox
  const vpCandidates = [
    { webcodecs: 'vp8', muxer: 'V_VP8' },
    { webcodecs: 'vp09.00.41.08', muxer: 'V_VP9' },
  ];
  const aSupportOpus = await AudioEncoder.isConfigSupported({
    codec: 'opus',
    sampleRate: 48000,
    numberOfChannels: 2,
    bitrate: 160_000,
  });

  if (aSupportOpus.supported) {
    for (const hw of hwModes) {
      for (const vp of vpCandidates) {
        const vSupport = await VideoEncoder.isConfigSupported({
          codec: vp.webcodecs,
          width,
          height,
          bitrate,
          framerate: fps,
          latencyMode: 'realtime',
          hardwareAcceleration: hw,
        });
        if (vSupport.supported) {
          return {
            format: 'webm' as const,
            videoCodec: vp.webcodecs,
            muxerVideoCodec: vp.muxer,
            audioCodec: 'opus',
            hardwareAcceleration: hw,
            mimeType: 'video/webm',
          };
        }
      }
    }
  }

  throw new Error('No supported video/audio encoder found in this browser.');
}

export async function exportVideoFast(options: {
  audioBuffer: AudioBuffer;
  settings: StudioSettings;
  customBgImages: HTMLImageElement[];
  emblemImage: HTMLImageElement | null;
  assetPack?: ShivaAssetPackEngine | null;
  assetPackSelection?: ShivaAssetSelection | null;
  artworkStudio?: ShivaArtworkStudioEngine | null;
  activeArtwork?: ShivaArtworkItem | null;
  vaultArtwork?: LoadedVaultArtwork | null;
  mainTopic?: string;
  enableIntro?: boolean;
  enableOutro?: boolean;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; blobUrl: string; filename: string }> {
  const {
    audioBuffer: rawAudioBuffer,
    settings,
    customBgImages,
    emblemImage,
    assetPack = null,
    assetPackSelection = null,
    artworkStudio = null,
    activeArtwork = null,
    vaultArtwork = null,
    mainTopic = '',
    enableIntro = true,
    enableOutro = true,
    onProgress,
    signal,
  } = options;

  if (signal?.aborted) throw new Error('Export cancelled.');

  const isFastHd = settings.exportQuality !== 'full-hd';
  const width =
    settings.aspectRatio === '16:9' ? (isFastHd ? 1280 : 1920) : isFastHd ? 720 : 1080;
  const height =
    settings.aspectRatio === '16:9' ? (isFastHd ? 720 : 1080) : isFastHd ? 1280 : 1920;
  const fps = isFastHd ? 24 : 30;
  const videoBitrate = isFastHd ? 4_500_000 : 7_500_000;

  onProgress(2);
  const stereoAudio = await normalizeAudioToStereo48k(rawAudioBuffer);
  if (signal?.aborted) throw new Error('Export cancelled.');

  const songDuration = stereoAudio.duration;
  const outroDuration = enableOutro ? OUTRO_DURATION_SEC : 0;
  const songFrames = Math.max(1, Math.ceil(songDuration * fps));
  const outroFrames = outroDuration > 0 ? Math.round(outroDuration * fps) : 0;
  const totalFrames = songFrames + outroFrames;
  const codecCfg = await selectBestExportConfig(width, height, fps, videoBitrate);
  if (signal?.aborted) throw new Error('Export cancelled.');

  // Extend audio with smooth fade-out and sacred tanpura-bell resonance tail if outro is enabled
  const rawCh0 = stereoAudio.getChannelData(0);
  const rawCh1 = stereoAudio.numberOfChannels > 1 ? stereoAudio.getChannelData(1) : rawCh0;
  const songSampleCount = rawCh0.length;
  const outroSampleCount = outroDuration > 0 ? Math.round(outroDuration * 48000) : 0;
  const totalSampleCount = songSampleCount + outroSampleCount;

  const ch0 = new Float32Array(totalSampleCount);
  const ch1 = new Float32Array(totalSampleCount);
  ch0.set(rawCh0, 0);
  ch1.set(rawCh1, 0);

  if (outroDuration > 0) {
    // Smooth audio fade-out of song in the last 1.5 seconds before outro
    const fadeDurationSamples = Math.min(songSampleCount, Math.round(1.5 * 48000));
    const fadeStart = songSampleCount - fadeDurationSamples;
    for (let i = fadeStart; i < songSampleCount; i++) {
      const p = (i - fadeStart) / fadeDurationSamples;
      const gain = 0.5 * (1 + Math.cos(p * Math.PI)); // smooth cosine S-curve
      ch0[i] *= gain;
      ch1[i] *= gain;
    }

    // Sacred tanpura-bell resonance tail for the 5-second outro
    for (let i = 0; i < outroSampleCount; i++) {
      const t = i / 48000;
      const decay = Math.exp(-t * 0.85) * Math.max(0, 1 - t / outroDuration);
      const bell =
        (Math.sin(2 * Math.PI * 432 * t) * 0.55 +
          Math.sin(2 * Math.PI * 864 * t) * 0.25 +
          Math.sin(2 * Math.PI * 216 * t) * 0.35) *
        0.14 *
        decay;
      ch0[songSampleCount + i] = bell;
      ch1[songSampleCount + i] = bell;
    }
  }

  // Mix mono PCM for offline FFT spectrum analysis
  const monoSamples = new Float32Array(totalSampleCount);
  for (let i = 0; i < totalSampleCount; i++) {
    monoSamples[i] = (ch0[i] + ch1[i]) * 0.5;
  }

  const offCanvas = document.createElement('canvas');
  offCanvas.width = width;
  offCanvas.height = height;
  const ctx = offCanvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize offscreen 2D canvas context.');
  }

  const engine = new ShivaVisualizerEngine();
  engine.setCustomBackgroundImages(customBgImages);
  engine.setEmblemImage(emblemImage);
  engine.setAssetPack(assetPack, assetPackSelection);
  engine.setArtworkStudio(artworkStudio, activeArtwork);
  engine.setVaultArtwork(vaultArtwork);

  let encoderError: Error | null = null;

  if (codecCfg.format === 'mp4') {
    const target = new Mp4BufferTarget();
    const muxer = new Mp4Muxer({
      target,
      video: { codec: 'avc', width, height, frameRate: fps },
      audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 },
      fastStart: 'in-memory',
    });

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure({
      codec: codecCfg.videoCodec,
      width,
      height,
      bitrate: videoBitrate,
      framerate: fps,
      latencyMode: 'realtime',
      hardwareAcceleration: codecCfg.hardwareAcceleration,
    });

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: codecCfg.audioCodec,
      sampleRate: 48000,
      numberOfChannels: 2,
      bitrate: 192_000,
    });

    await encodeAllAudioAndVideo({
      ch0,
      ch1,
      monoSamples,
      sampleRate: 48000,
      songFrames,
      totalFrames,
      fps,
      width,
      height,
      offCanvas,
      ctx,
      engine,
      settings,
      videoEncoder,
      audioEncoder,
      enableIntro,
      mainTopic,
      getError: () => encoderError,
      onProgress,
      signal,
    });

    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      blobUrl: URL.createObjectURL(blob),
      filename: `shiva-frequency-${sanitizeFilename(settings.trackTitle)}.mp4`,
    };
  } else {
    const target = new WebmBufferTarget();
    const muxer = new WebmMuxer({
      target,
      video: {
        codec: codecCfg.muxerVideoCodec || 'V_VP8',
        width,
        height,
        frameRate: fps,
      },
      audio: {
        codec: 'A_OPUS',
        numberOfChannels: 2,
        sampleRate: 48000,
      },
    });

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure({
      codec: codecCfg.videoCodec,
      width,
      height,
      bitrate: videoBitrate,
      framerate: fps,
      latencyMode: 'realtime',
      hardwareAcceleration: codecCfg.hardwareAcceleration,
    });

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: codecCfg.audioCodec,
      sampleRate: 48000,
      numberOfChannels: 2,
      bitrate: 160_000,
    });

    await encodeAllAudioAndVideo({
      ch0,
      ch1,
      monoSamples,
      sampleRate: 48000,
      songFrames,
      totalFrames,
      fps,
      width,
      height,
      offCanvas,
      ctx,
      engine,
      settings,
      videoEncoder,
      audioEncoder,
      enableIntro,
      mainTopic,
      getError: () => encoderError,
      onProgress,
      signal,
    });

    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/webm' });
    return {
      blob,
      blobUrl: URL.createObjectURL(blob),
      filename: `shiva-frequency-${sanitizeFilename(settings.trackTitle)}.webm`,
    };
  }
}

async function encodeAllAudioAndVideo(params: {
  ch0: Float32Array;
  ch1: Float32Array;
  monoSamples: Float32Array;
  sampleRate: number;
  songFrames: number;
  totalFrames: number;
  fps: number;
  width: number;
  height: number;
  offCanvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  engine: ShivaVisualizerEngine;
  settings: StudioSettings;
  videoEncoder: VideoEncoder;
  audioEncoder: AudioEncoder;
  enableIntro: boolean;
  mainTopic: string;
  getError: () => Error | null;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}) {
  const {
    ch0,
    ch1,
    monoSamples,
    sampleRate,
    songFrames,
    totalFrames,
    fps,
    width,
    height,
    offCanvas,
    ctx,
    engine,
    settings,
    videoEncoder,
    audioEncoder,
    enableIntro,
    mainTopic,
    getError,
    onProgress,
    signal,
  } = params;

  try {
    // 1. Encode all audio frames first (~5-10% of progress)
    const audioChunkFrames = 4096;
    const totalSamples = ch0.length;
    for (let offset = 0; offset < totalSamples; offset += audioChunkFrames) {
      if (signal?.aborted) throw new Error('Export cancelled.');
      const err = getError();
      if (err) throw err;

      const count = Math.min(audioChunkFrames, totalSamples - offset);
      const planar = new Float32Array(count * 2);
      planar.set(ch0.subarray(offset, offset + count), 0);
      planar.set(ch1.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();

      if (audioEncoder.encodeQueueSize > 16) {
        await new Promise((r) => setTimeout(r, 2));
      }
    }
    await audioEncoder.flush();
    onProgress(8);

    // 2. Render & encode all video frames offline while yielding so UI stays responsive
    const re = new Float32Array(FFT_SIZE);
    const im = new Float32Array(FFT_SIZE);
    const freqData = new Uint8Array(BIN_COUNT);
    const timeData = new Uint8Array(FFT_SIZE);
    const frameDt = 1 / fps;
    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) throw new Error('Export cancelled.');
      const err = getError();
      if (err) throw err;

      const timeSec = f * frameDt;

      if (f < songFrames) {
        const sampleOffset = Math.floor(timeSec * sampleRate);

        const metrics = computeFftFrame(
          monoSamples,
          sampleOffset,
          sampleRate,
          re,
          im,
          freqData,
          timeData
        );

        engine.renderFrame(
          ctx,
          width,
          height,
          timeSec,
          freqData,
          timeData,
          metrics,
          settings,
          frameDt,
          songFrames > 1 ? f / (songFrames - 1) : 0
        );

        if (enableIntro && timeSec <= INTRO_DURATION_SEC) {
          renderShivaIntroOverlay(
            ctx,
            width,
            height,
            timeSec,
            mainTopic || settings.trackTitle,
            INTRO_DURATION_SEC
          );
        }
      } else {
        const outroElapsed = (f - songFrames) * frameDt;
        renderShivaOutroFrame(ctx, width, height, outroElapsed, OUTRO_DURATION_SEC);
      }

      const timestampUs = Math.round(timeSec * 1_000_000);
      const frame = new VideoFrame(offCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      frame.close();

      while (videoEncoder.encodeQueueSize > 16) {
        await new Promise((r) => setTimeout(r, 1));
      }

      if (f % 4 === 0 || f === totalFrames - 1) {
        onProgress(8 + Math.round(((f + 1) / totalFrames) * 90));
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await videoEncoder.flush();
    onProgress(100);
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
  }
}
