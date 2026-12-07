import { AudioMetrics, AudioStyleAnalysis } from '../types/studio';
import {
  analyzeAudioStyleFromBuffer,
  detectStyleFromFilenameFallback,
} from '../utils/audioStyleDetector';

export type AudioSourceMode = 'none' | 'file' | 'demo';

const DEMO_DURATION_SEC = 30.0;
const DEMO_BPM = 128;
const SIXTEENTH_SEC = 60 / DEMO_BPM / 4; // ~0.1171875s
const TOTAL_SIXTEENTHS = Math.floor(DEMO_DURATION_SEC / SIXTEENTH_SEC); // 256 sixteenths = 16 bars

// Bhairav / Phrygian Dominant inspired frequencies (in Hz, root A1/A2/A3)
const BHAIRAV_BASS_NOTES = [55.0, 55.0, 58.27, 55.0, 73.42, 69.3, 58.27, 55.0]; // A1, Bb1, D2, C#2
const BHAIRAV_ARP_NOTES = [220.0, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3, 440.0];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;

  private mediaElement: HTMLVideoElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private objectUrl: string | null = null;
  private currentFile: File | null = null;
  private cachedAudioBuffer: AudioBuffer | null = null;
  private playPromise: Promise<void> | null = null;
  private actionToken = 0;

  private mode: AudioSourceMode = 'none';
  private volume = 0.85;

  // Demo beat state
  private demoPlaying = false;
  private demoStartOffset = 0; // seconds into the 30s track
  private demoPlayStartCtxTime = 0;
  private demoNextStep = 0;
  private demoNextStepTime = 0;
  private demoSchedulerTimer: number | null = null;
  private demoDroneNodes: AudioNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;

  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;

  private onEndedCallback: (() => void) | null = null;

  public setOnEnded(cb: (() => void) | null) {
    this.onEndedCallback = cb;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.76;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.mediaDest = this.ctx.createMediaStreamDestination();

      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      // Connect analyser directly to mediaDest at full unity gain so exported video
      // always has crisp normalized volume even if user mutes/lowers preview speakers.
      this.analyser.connect(this.mediaDest);

      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeData = new Uint8Array(this.analyser.fftSize);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    return this.ctx;
  }

  public async resumeContext(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
    const bufferSize = ctx.sampleRate * 1.0;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ensureMediaElement(): HTMLVideoElement {
    const ctx = this.ensureContext();
    if (!this.mediaElement) {
      const el = document.createElement('video');
      el.playsInline = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.style.display = 'none';
      el.addEventListener('ended', () => {
        if (this.mode === 'file' && this.onEndedCallback) {
          this.onEndedCallback();
        }
      });
      document.body.appendChild(el);
      this.mediaElement = el;

      if (this.analyser) {
        this.mediaSource = ctx.createMediaElementSource(el);
        this.mediaSource.connect(this.analyser);
      }
    }
    return this.mediaElement;
  }

  private async safePauseMediaElement(): Promise<void> {
    if (this.playPromise) {
      try {
        await this.playPromise;
      } catch {
        // Ignore aborted/failed play before pausing
      }
    }
    if (this.mediaElement && !this.mediaElement.paused) {
      this.mediaElement.pause();
    }
  }

  public async loadFile(file: File): Promise<{ duration: number; hasVideo: boolean }> {
    const token = ++this.actionToken;
    await this.resumeContext();
    this.stopDemoNodes();
    this.demoPlaying = false;

    const el = this.ensureMediaElement();
    await this.safePauseMediaElement();

    if (token !== this.actionToken) {
      return { duration: 0, hasVideo: false };
    }

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    const url = URL.createObjectURL(file);
    this.objectUrl = url;
    this.currentFile = file;
    this.cachedAudioBuffer = null;
    this.mode = 'file';

    return new Promise<{ duration: number; hasVideo: boolean }>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve({
          duration: Number.isFinite(el.duration) ? el.duration : 0,
          hasVideo: el.videoWidth > 0 && el.videoHeight > 0,
        });
      };
      const onError = () => {
        cleanup();
        reject(new Error('Could not decode audio/video file. Please try MP3, WAV, OGG, or MP4.'));
      };
      const cleanup = () => {
        el.removeEventListener('loadedmetadata', onLoaded);
        el.removeEventListener('error', onError);
      };

      el.addEventListener('loadedmetadata', onLoaded);
      el.addEventListener('error', onError);
      el.src = url;
      el.load();
    });
  }

  public getVideoElement(): HTMLVideoElement | null {
    if (
      this.mode === 'file' &&
      this.mediaElement &&
      this.mediaElement.videoWidth > 0 &&
      this.mediaElement.videoHeight > 0
    ) {
      return this.mediaElement;
    }
    return null;
  }

  public getSourceUrl(): string | null {
    return this.mode === 'file' ? this.objectUrl : null;
  }

  public getCurrentFile(): File | null {
    return this.mode === 'file' ? this.currentFile : null;
  }

  public async activateDemoMode(): Promise<number> {
    ++this.actionToken;
    this.ensureContext();
    await this.safePauseMediaElement();
    this.stopDemoNodes();
    this.currentFile = null;
    this.cachedAudioBuffer = null;
    this.mode = 'demo';
    this.demoPlaying = false;
    this.demoStartOffset = 0;
    return DEMO_DURATION_SEC;
  }

  public async getExportAudioBuffer(
    fileSnapshot?: File | null,
    signal?: AbortSignal
  ): Promise<AudioBuffer> {
    if (signal?.aborted) {
      throw new Error('Export cancelled.');
    }

    const targetFile = fileSnapshot ?? (this.mode === 'file' ? this.currentFile : null);
    if (targetFile) {
      if (!fileSnapshot && this.cachedAudioBuffer) {
        return this.cachedAudioBuffer;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const isolatedCtx = new AudioCtx();
      try {
        const arrayBuf = await targetFile.arrayBuffer();
        if (signal?.aborted) {
          throw new Error('Export cancelled.');
        }
        const decoded = await isolatedCtx.decodeAudioData(arrayBuf);
        if (!fileSnapshot || fileSnapshot === this.currentFile) {
          this.cachedAudioBuffer = decoded;
        }
        return decoded;
      } catch (err) {
        if (err instanceof Error && err.message === 'Export cancelled.') {
          throw err;
        }
        // Fallback: extract audio via a dedicated isolated hidden <video> element & AudioContext
        return await this.extractAudioViaIsolatedMediaElement(targetFile, isolatedCtx, signal);
      } finally {
        isolatedCtx.close().catch(() => {});
      }
    }

    if (this.mode === 'demo') {
      if (this.cachedAudioBuffer) {
        return this.cachedAudioBuffer;
      }
      const sampleRate = 48000;
      const offline = new OfflineAudioContext(2, Math.floor(sampleRate * DEMO_DURATION_SEC), sampleRate);
      const offlineNoise = this.createNoiseBuffer(offline);
      this.startTanpuraDroneOn(offline, offline.destination, 0, false);
      for (let step = 0; step < TOTAL_SIXTEENTHS; step++) {
        this.scheduleTandavStepOn(offline, offline.destination, offlineNoise, step, step * SIXTEENTH_SEC);
      }
      const rendered = await offline.startRendering();
      this.cachedAudioBuffer = rendered;
      return rendered;
    }
    throw new Error('Please load an audio/MP4 track or Demo Beat first.');
  }

  private async extractAudioViaIsolatedMediaElement(
    file: File,
    isolatedCtx: AudioContext,
    signal?: AbortSignal
  ): Promise<AudioBuffer> {
    const isolatedUrl = URL.createObjectURL(file);
    const hiddenEl = document.createElement('video');
    hiddenEl.preload = 'auto';
    hiddenEl.playsInline = true;
    hiddenEl.muted = false;
    hiddenEl.volume = 1;
    hiddenEl.style.display = 'none';
    document.body.appendChild(hiddenEl);

    try {
      await new Promise<void>((resolve, reject) => {
        const onLoaded = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error('Could not decode audio track from uploaded file.'));
        };
        const onAbort = () => {
          cleanup();
          reject(new Error('Export cancelled.'));
        };
        const cleanup = () => {
          hiddenEl.removeEventListener('loadedmetadata', onLoaded);
          hiddenEl.removeEventListener('error', onError);
          signal?.removeEventListener('abort', onAbort);
        };
        hiddenEl.addEventListener('loadedmetadata', onLoaded);
        hiddenEl.addEventListener('error', onError);
        signal?.addEventListener('abort', onAbort);
        hiddenEl.src = isolatedUrl;
        hiddenEl.load();
      });

      if (signal?.aborted) throw new Error('Export cancelled.');
      if (isolatedCtx.state === 'suspended') {
        await isolatedCtx.resume();
      }

      const source = isolatedCtx.createMediaElementSource(hiddenEl);
      const dest = isolatedCtx.createMediaStreamDestination();
      source.connect(dest);

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(dest.stream);
      const recordedBlob = await new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onerror = () => reject(new Error('Audio extraction stream failed.'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));

        const stopHandler = () => {
          if (recorder.state !== 'inactive') recorder.stop();
        };
        hiddenEl.addEventListener('ended', stopHandler, { once: true });
        signal?.addEventListener(
          'abort',
          () => {
            stopHandler();
            reject(new Error('Export cancelled.'));
          },
          { once: true }
        );

        recorder.start(250);
        hiddenEl.play().catch((err) => {
          stopHandler();
          reject(err);
        });
      });

      if (signal?.aborted) throw new Error('Export cancelled.');
      const buf = await recordedBlob.arrayBuffer();
      return await isolatedCtx.decodeAudioData(buf);
    } finally {
      hiddenEl.pause();
      hiddenEl.removeAttribute('src');
      hiddenEl.load();
      hiddenEl.remove();
      URL.revokeObjectURL(isolatedUrl);
    }
  }

  public async analyzeStyle(songNameHint = ''): Promise<AudioStyleAnalysis> {
    try {
      const buffer = await this.getExportAudioBuffer();
      return await analyzeAudioStyleFromBuffer(buffer, songNameHint);
    } catch {
      return detectStyleFromFilenameFallback(songNameHint);
    }
  }

  public async play(): Promise<void> {
    const token = ++this.actionToken;
    await this.resumeContext();
    if (token !== this.actionToken) return;

    if (this.mode === 'file' && this.mediaElement) {
      if (!this.mediaElement.paused) return;
      const p = this.mediaElement.play();
      this.playPromise = p;
      try {
        await p;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        throw err;
      } finally {
        if (this.playPromise === p) {
          this.playPromise = null;
        }
      }
    } else if (this.mode === 'demo') {
      if (this.demoPlaying) return;
      if (this.demoStartOffset >= DEMO_DURATION_SEC - 0.05) {
        this.demoStartOffset = 0;
      }
      this.startDemoScheduler();
    }
  }

  public async pause(): Promise<void> {
    ++this.actionToken;
    if (this.mode === 'file' && this.mediaElement) {
      await this.safePauseMediaElement();
    } else if (this.mode === 'demo' && this.demoPlaying) {
      this.demoStartOffset = this.getCurrentTime();
      this.stopDemoNodes();
      this.demoPlaying = false;
    }
  }

  public seek(timeSec: number): void {
    const dur = this.getDuration();
    const clamped = Math.max(0, Math.min(dur || 0, timeSec));
    if (this.mode === 'file' && this.mediaElement) {
      this.mediaElement.currentTime = clamped;
    } else if (this.mode === 'demo') {
      const wasPlaying = this.demoPlaying;
      this.stopDemoNodes();
      this.demoPlaying = false;
      this.demoStartOffset = clamped;
      if (wasPlaying) {
        this.startDemoScheduler();
      }
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public getMode(): AudioSourceMode {
    return this.mode;
  }

  public isPlaying(): boolean {
    if (this.mode === 'file' && this.mediaElement) {
      return !this.mediaElement.paused && !this.mediaElement.ended;
    }
    if (this.mode === 'demo') {
      return this.demoPlaying;
    }
    return false;
  }

  public getCurrentTime(): number {
    if (this.mode === 'file' && this.mediaElement) {
      return this.mediaElement.currentTime || 0;
    }
    if (this.mode === 'demo') {
      if (!this.demoPlaying || !this.ctx) {
        return this.demoStartOffset;
      }
      const elapsed = this.ctx.currentTime - this.demoPlayStartCtxTime;
      return Math.min(DEMO_DURATION_SEC, this.demoStartOffset + elapsed);
    }
    return 0;
  }

  public getDuration(): number {
    if (this.mode === 'file' && this.mediaElement) {
      return Number.isFinite(this.mediaElement.duration) ? this.mediaElement.duration : 0;
    }
    if (this.mode === 'demo') {
      return DEMO_DURATION_SEC;
    }
    return 0;
  }

  public getRecordingAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public getAnalyserData(): {
    freqData: Uint8Array;
    timeData: Uint8Array;
    metrics: AudioMetrics;
  } {
    if (!this.analyser || !this.freqData || !this.timeData || !this.ctx) {
      const empty = new Uint8Array(1024);
      return {
        freqData: empty,
        timeData: empty,
        metrics: { bass: 0, mid: 0, treble: 0, overall: 0 },
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getByteTimeDomainData(this.timeData);

    const nyquist = this.ctx.sampleRate / 2;
    const binCount = this.analyser.frequencyBinCount;
    const hzPerBin = nyquist / binCount;

    const bassStart = Math.max(1, Math.floor(20 / hzPerBin));
    const bassEnd = Math.min(binCount - 1, Math.ceil(150 / hzPerBin));
    const midStart = bassEnd + 1;
    const midEnd = Math.min(binCount - 1, Math.ceil(2500 / hzPerBin));
    const trebleStart = midEnd + 1;
    const trebleEnd = Math.min(binCount - 1, Math.ceil(14000 / hzPerBin));

    let bassSum = 0;
    for (let i = bassStart; i <= bassEnd; i++) bassSum += this.freqData[i];
    const bass = bassSum / (Math.max(1, bassEnd - bassStart + 1) * 255);

    let midSum = 0;
    for (let i = midStart; i <= midEnd; i++) midSum += this.freqData[i];
    const mid = midSum / (Math.max(1, midEnd - midStart + 1) * 255);

    let trebleSum = 0;
    for (let i = trebleStart; i <= trebleEnd; i++) trebleSum += this.freqData[i];
    const treble = trebleSum / (Math.max(1, trebleEnd - trebleStart + 1) * 255);

    const overall = bass * 0.5 + mid * 0.32 + treble * 0.18;

    return {
      freqData: this.freqData,
      timeData: this.timeData,
      metrics: {
        bass: Math.min(1, bass * 1.15),
        mid: Math.min(1, mid * 1.25),
        treble: Math.min(1, treble * 1.45),
        overall: Math.min(1, overall * 1.2),
      },
    };
  }

  // --- Built-in Demo Tandav Beat Synthesizer ---

  private startDemoScheduler(): void {
    if (!this.ctx || !this.analyser) return;
    this.stopDemoNodes();

    this.demoPlaying = true;
    this.demoPlayStartCtxTime = this.ctx.currentTime;
    this.demoNextStep = Math.floor(this.demoStartOffset / SIXTEENTH_SEC);
    this.demoNextStepTime = this.ctx.currentTime + 0.03;

    // Continuous sacred Om / Tanpura drone layer
    this.startTanpuraDroneOn(this.ctx, this.analyser, this.ctx.currentTime, true);

    const scheduleAheadTime = 0.15;
    this.demoSchedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.demoPlaying) return;

      const currentElapsed = this.getCurrentTime();
      if (currentElapsed >= DEMO_DURATION_SEC) {
        this.stopDemoNodes();
        this.demoPlaying = false;
        this.demoStartOffset = DEMO_DURATION_SEC;
        if (this.onEndedCallback) {
          this.onEndedCallback();
        }
        return;
      }

      while (
        this.demoNextStepTime < this.ctx.currentTime + scheduleAheadTime &&
        this.demoNextStep < TOTAL_SIXTEENTHS
      ) {
        if (this.noiseBuffer) {
          this.scheduleTandavStepOn(
            this.ctx,
            this.analyser!,
            this.noiseBuffer,
            this.demoNextStep,
            this.demoNextStepTime
          );
        }
        this.demoNextStepTime += SIXTEENTH_SEC;
        this.demoNextStep++;
      }
    }, 25);
  }

  private startTanpuraDroneOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    startTime: number,
    trackNodes: boolean
  ): void {
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(340, startTime);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, startTime);
    droneGain.gain.exponentialRampToValueAtTime(0.14, startTime + 0.6);

    droneFilter.connect(droneGain);
    droneGain.connect(dest);

    const freqs = [55.0, 82.41, 110.0, 110.35];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, startTime);
      osc.connect(droneFilter);
      osc.start(startTime);
      if (trackNodes) {
        this.demoDroneNodes.push(osc);
      }
    });

    if (trackNodes) {
      this.demoDroneNodes.push(droneFilter, droneGain);
    }
  }

  private scheduleTandavStepOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    const isIntro = bar < 2;
    const isBreakdown = bar >= 10 && bar < 12;
    const isFullDrop = !isIntro && !isBreakdown;

    const kickPattern = isFullDrop
      ? [0, 3, 6, 8, 10, 14]
      : isIntro
        ? [0, 8]
        : [0, 10];
    if (kickPattern.includes(stepInBar)) {
      const bassNote = BHAIRAV_BASS_NOTES[bar % BHAIRAV_BASS_NOTES.length];
      this.triggerSubKickOn(ctx, dest, time, isFullDrop ? 0.92 : 0.6, bassNote);
    }

    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnareOn(ctx, dest, noiseBuffer, time, isFullDrop ? 0.55 : 0.3);
    } else if (isFullDrop && (stepInBar === 7 || stepInBar === 15) && bar % 2 === 1) {
      this.triggerDamaruHitOn(ctx, dest, time, 0.38);
    }

    if (isFullDrop) {
      if (stepInBar % 2 === 0 || (bar % 4 === 3 && stepInBar >= 12)) {
        this.triggerHiHatOn(ctx, dest, noiseBuffer, time, stepInBar % 4 === 0 ? 0.22 : 0.12);
      }
    } else if (stepInBar % 4 === 2) {
      this.triggerHiHatOn(ctx, dest, noiseBuffer, time, 0.1);
    }

    if (isFullDrop || isBreakdown) {
      if (stepInBar % 2 === 0) {
        const noteIdx = (bar * 3 + stepInBar / 2) % BHAIRAV_ARP_NOTES.length;
        const freq = BHAIRAV_ARP_NOTES[noteIdx];
        this.triggerSacredSynthOn(
          ctx,
          dest,
          time,
          freq,
          isBreakdown ? 0.24 : 0.16,
          isBreakdown ? 0.35 : 0.18
        );
      }
    }
  }

  private triggerSubKickOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    time: number,
    gainAmount: number,
    tailFreq: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(tailFreq, time + 0.09);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, tailFreq * 0.72), time + 0.38);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainAmount, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.45);
  }

  private triggerSnareOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer,
    time: number,
    gainAmount: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(950, time);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainAmount, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(time);
    noise.stop(time + 0.19);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.08);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(gainAmount * 0.65, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(oGain);
    oGain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  private triggerDamaruHitOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    time: number,
    gainAmount: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, time);
    osc.frequency.exponentialRampToValueAtTime(160, time + 0.06);
    osc.frequency.exponentialRampToValueAtTime(240, time + 0.11);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmount, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.14);
  }

  private triggerHiHatOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer,
    time: number,
    gainAmount: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6800, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainAmount, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private triggerSacredSynthOn(
    ctx: BaseAudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    gainAmount: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, time);
    filter.frequency.exponentialRampToValueAtTime(420, time + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainAmount, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private stopDemoNodes(): void {
    if (this.demoSchedulerTimer !== null) {
      window.clearInterval(this.demoSchedulerTimer);
      this.demoSchedulerTimer = null;
    }
    this.demoDroneNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.demoDroneNodes = [];
  }

  public dispose(): void {
    ++this.actionToken;
    this.stopDemoNodes();
    this.cachedAudioBuffer = null;
    this.currentFile = null;
    const el = this.mediaElement;
    this.mediaElement = null;

    const cleanupEl = () => {
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        el.remove();
      }
      if (this.objectUrl) {
        URL.revokeObjectURL(this.objectUrl);
        this.objectUrl = null;
      }
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    };

    if (this.playPromise) {
      this.playPromise.then(cleanupEl, cleanupEl);
    } else {
      cleanupEl();
    }
  }
}
