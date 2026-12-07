import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Flame,
  Upload,
  AlertCircle,
  CheckCircle2,
  Youtube,
} from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import { ShivaVisualizerEngine } from './canvas/ShivaVisualizerEngine';
import { MOOD_PRESETS } from './presets/moodPresets';
import {
  AiSetupResponse,
  MoodPresetId,
  StudioSettings,
} from './types/studio';
import { StudioSidebar } from './components/StudioSidebar';
import { TransportBar } from './components/TransportBar';
import {
  RenderedVideoAsset,
  YouTubeStudioPanel,
} from './components/YouTubeStudioPanel';
import { exportVideoFast } from './utils/fastVideoExporter';
import { generateThemeForSong } from './utils/songThemeGenerator';
import {
  generateAutoCenterLogo,
  generateAutoCoverArtwork,
} from './utils/autoArtAndLogoGenerator';

const DEFAULT_PRESET = MOOD_PRESETS['tandav-fire'];

const INITIAL_SETTINGS: StudioSettings = {
  presetId: 'tandav-fire',
  aspectRatio: '16:9',
  exportQuality: 'fast-hd',
  geometryMotif: DEFAULT_PRESET.defaultGeometry,
  customPalette: null,
  bassPulseIntensity: DEFAULT_PRESET.defaultBassPulse,
  particleDensity: DEFAULT_PRESET.defaultParticleDensity,
  glowStrength: DEFAULT_PRESET.defaultGlowStrength,
  visualizerStyle: DEFAULT_PRESET.defaultVisualizer,
  trackTitle: 'MAHAKAL KA TANDAV',
  channelSubtitle: 'SHIVA FREQUENCY',
  mantraCaption: 'ॐ नमः शिवाय · हर हर महादेव',
  showOverlay: true,
  useSourceVideoBg: true,
  enableGodRays: true,
  enableWarpTunnel: true,
  enableChromaticDrop: true,
  enableReactiveFrame: true,
};

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settings, setSettings] = useState<StudioSettings>(INITIAL_SETTINGS);

  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [hasSourceVideo, setHasSourceVideo] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [artworkFileName, setArtworkFileName] = useState<string | null>(null);
  const [emblemFileName, setEmblemFileName] = useState<string | null>(null);
  const [autoArtworkLabel, setAutoArtworkLabel] = useState<string | null>(null);
  const [autoEmblemLabel, setAutoEmblemLabel] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoAsset | null>(null);

  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioInputQuickRef = useRef<HTMLInputElement | null>(null);

  const audioEngineRef = useRef<AudioEngine | null>(null);
  const visualizerRef = useRef<ShivaVisualizerEngine | null>(null);
  const settingsRef = useRef<StudioSettings>(INITIAL_SETTINGS);
  const isExportingRef = useRef(false);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const emblemImageRef = useRef<HTMLImageElement | null>(null);
  const manualArtworkRef = useRef(false);
  const manualEmblemRef = useRef(false);
  const autoVisualsGenRef = useRef(0);
  const songBaseNameRef = useRef<string>(INITIAL_SETTINGS.trackTitle);
  const exportAbortRef = useRef<AbortController | null>(null);
  const artworkUrlRef = useRef<string | null>(null);
  const emblemUrlRef = useRef<string | null>(null);
  const lastExportUrlRef = useRef<string | null>(null);
  const themeSaltRef = useRef(0);
  const durationRef = useRef(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    isExportingRef.current = isExporting;
  }, [isExporting]);

  const syncAutoVisuals = useCallback(
    async (songName: string, targetSettings: StudioSettings, salt: number) => {
      const genId = ++autoVisualsGenRef.current;
      const tasks: Promise<void>[] = [];

      if (!manualArtworkRef.current) {
        tasks.push(
          generateAutoCoverArtwork({
            songName,
            presetId: targetSettings.presetId,
            palette: targetSettings.customPalette,
            aspectRatio: targetSettings.aspectRatio,
            salt,
          }).then(({ image, label }) => {
            if (autoVisualsGenRef.current !== genId || manualArtworkRef.current) return;
            bgImageRef.current = image;
            visualizerRef.current?.setBackgroundImage(image, false);
            setAutoArtworkLabel(label);
          })
        );
      }

      if (!manualEmblemRef.current) {
        tasks.push(
          generateAutoCenterLogo({
            presetId: targetSettings.presetId,
            palette: targetSettings.customPalette,
            motif: targetSettings.geometryMotif,
          }).then(({ image, label }) => {
            if (autoVisualsGenRef.current !== genId || manualEmblemRef.current) return;
            emblemImageRef.current = image;
            visualizerRef.current?.setEmblemImage(image);
            setAutoEmblemLabel(label);
          })
        );
      }

      try {
        await Promise.all(tasks);
      } catch {
        // Fallback silently to procedural canvas background & sacred mandala
      }
    },
    []
  );

  // Initialize engines + 60fps live preview loop
  useEffect(() => {
    const audioEngine = new AudioEngine();
    const visualizer = new ShivaVisualizerEngine();
    audioEngineRef.current = audioEngine;
    visualizerRef.current = visualizer;
    void syncAutoVisuals(INITIAL_SETTINGS.trackTitle, INITIAL_SETTINGS, 0);

    audioEngine.setOnEnded(() => {
      setIsPlaying(false);
    });

    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastUiSync = 0;

    const tick = (now: number) => {
      const dt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;

      const canvas = canvasRef.current;
      if (canvas && !isExportingRef.current) {
        const currentSettings = settingsRef.current;
        const targetW = currentSettings.aspectRatio === '16:9' ? 1280 : 720;
        const targetH = currentSettings.aspectRatio === '16:9' ? 720 : 1280;

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const { freqData, timeData, metrics } = audioEngine.getAnalyserData();
          const sourceVideo = audioEngine.getVideoElement();
          visualizer.renderFrame(
            ctx,
            targetW,
            targetH,
            now / 1000,
            freqData,
            timeData,
            metrics,
            currentSettings,
            dt,
            sourceVideo
          );
        }
      }

      if (now - lastUiSync > 100) {
        lastUiSync = now;
        const mode = audioEngine.getMode();
        if (mode !== 'none') {
          setCurrentTime(audioEngine.getCurrentTime());
          const playingNow = audioEngine.isPlaying();
          setIsPlaying((prev) => (prev === playingNow ? prev : playingNow));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      exportAbortRef.current?.abort();
      if (artworkUrlRef.current) {
        URL.revokeObjectURL(artworkUrlRef.current);
      }
      if (emblemUrlRef.current) {
        URL.revokeObjectURL(emblemUrlRef.current);
      }
      if (lastExportUrlRef.current) {
        URL.revokeObjectURL(lastExportUrlRef.current);
      }
      audioEngine.dispose();
    };
  }, [syncAutoVisuals]);

  const showBanner = useCallback((type: 'error' | 'success', message: string) => {
    setStatusBanner({ type, message });
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = window.setTimeout(() => setStatusBanner(null), 5500);
    return () => window.clearTimeout(timer);
  }, [statusBanner]);

  const triggerDownload = useCallback((url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, []);

  const handleAudioUpload = useCallback(
    async (file: File) => {
      const engine = audioEngineRef.current;
      if (!engine) return;
      try {
        setStatusBanner(null);

        const { duration: dur, hasVideo } = await engine.loadFile(file);
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const cleanTitle = baseName.toUpperCase().slice(0, 48) || settingsRef.current.trackTitle;

        themeSaltRef.current = 0;
        durationRef.current = dur;
        songBaseNameRef.current = baseName;
        const songTheme = generateThemeForSong(baseName, dur, 0);

        setAudioFileName(file.name);
        setHasSourceVideo(hasVideo);
        setIsDemoMode(false);
        setRenderedVideo(null);
        setDuration(dur);
        setCurrentTime(0);

        const nextSettings: StudioSettings = {
          ...settingsRef.current,
          ...songTheme,
          trackTitle: cleanTitle,
          useSourceVideoBg: hasVideo,
        };
        settingsRef.current = nextSettings;
        setSettings(nextSettings);
        void syncAutoVisuals(baseName, nextSettings, 0);

        await engine.play();
        setIsPlaying(true);
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to load audio/video file.'
        );
      }
    },
    [showBanner, syncAutoVisuals]
  );

  const handlePlayDemoBeat = useCallback(async () => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    try {
      setStatusBanner(null);
      const dur = await engine.activateDemoMode();
      themeSaltRef.current += 1;
      durationRef.current = dur;
      songBaseNameRef.current = 'Mahakal Tandav Demo';
      const demoTheme = generateThemeForSong('Mahakal Tandav Demo', dur, themeSaltRef.current);

      setAudioFileName(null);
      setHasSourceVideo(false);
      setIsDemoMode(true);
      setRenderedVideo(null);
      setDuration(dur);
      setCurrentTime(0);

      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        ...demoTheme,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      void syncAutoVisuals('Mahakal Tandav Demo', nextSettings, themeSaltRef.current);

      await engine.play();
      setIsPlaying(true);
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Could not start Web Audio synthesizer.'
      );
    }
  }, [showBanner, syncAutoVisuals]);

  const handleArtworkUpload = useCallback(
    (file: File) => {
      const visualizer = visualizerRef.current;
      if (!visualizer) return;

      if (artworkUrlRef.current) {
        URL.revokeObjectURL(artworkUrlRef.current);
        artworkUrlRef.current = null;
      }

      const url = URL.createObjectURL(file);
      artworkUrlRef.current = url;

      const img = new Image();
      img.onload = () => {
        manualArtworkRef.current = true;
        bgImageRef.current = img;
        visualizer.setBackgroundImage(img, true);
        setArtworkFileName(file.name);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        artworkUrlRef.current = null;
        showBanner('error', 'Failed to decode artwork image. Please try JPG, PNG, or WebP.');
      };
      img.src = url;
    },
    [showBanner]
  );

  const handleClearArtwork = useCallback(() => {
    manualArtworkRef.current = false;
    bgImageRef.current = null;
    visualizerRef.current?.setBackgroundImage(null, false);
    if (artworkUrlRef.current) {
      URL.revokeObjectURL(artworkUrlRef.current);
      artworkUrlRef.current = null;
    }
    setArtworkFileName(null);
    void syncAutoVisuals(songBaseNameRef.current, settingsRef.current, themeSaltRef.current);
  }, [syncAutoVisuals]);

  const handleEmblemUpload = useCallback(
    (file: File) => {
      const visualizer = visualizerRef.current;
      if (!visualizer) return;

      if (emblemUrlRef.current) {
        URL.revokeObjectURL(emblemUrlRef.current);
        emblemUrlRef.current = null;
      }

      const url = URL.createObjectURL(file);
      emblemUrlRef.current = url;

      const img = new Image();
      img.onload = () => {
        manualEmblemRef.current = true;
        emblemImageRef.current = img;
        visualizer.setEmblemImage(img);
        setEmblemFileName(file.name);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        emblemUrlRef.current = null;
        showBanner('error', 'Failed to decode emblem image.');
      };
      img.src = url;
    },
    [showBanner]
  );

  const handleClearEmblem = useCallback(() => {
    manualEmblemRef.current = false;
    emblemImageRef.current = null;
    visualizerRef.current?.setEmblemImage(null);
    if (emblemUrlRef.current) {
      URL.revokeObjectURL(emblemUrlRef.current);
      emblemUrlRef.current = null;
    }
    setEmblemFileName(null);
    void syncAutoVisuals(songBaseNameRef.current, settingsRef.current, themeSaltRef.current);
  }, [syncAutoVisuals]);

  const handleSelectPreset = useCallback(
    (presetId: MoodPresetId) => {
      const preset = MOOD_PRESETS[presetId];
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId,
        customPalette: null,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: preset.defaultVisualizer,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
    },
    [syncAutoVisuals]
  );

  const handleShuffleSongTheme = useCallback(() => {
    themeSaltRef.current += 1;
    const activeTitle = songBaseNameRef.current || settingsRef.current.trackTitle || 'Shiva Frequency';
    const nextTheme = generateThemeForSong(
      activeTitle,
      durationRef.current,
      themeSaltRef.current
    );
    const nextSettings: StudioSettings = {
      ...settingsRef.current,
      ...nextTheme,
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    void syncAutoVisuals(activeTitle, nextSettings, themeSaltRef.current);
  }, [syncAutoVisuals]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<StudioSettings>) => {
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        ...patch,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      if (patch.aspectRatio !== undefined || patch.geometryMotif !== undefined) {
        void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
      }
    },
    [syncAutoVisuals]
  );

  const handleTogglePlay = useCallback(async () => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    try {
      if (engine.isPlaying()) {
        await engine.pause();
        setIsPlaying(false);
      } else {
        await engine.play();
        setIsPlaying(engine.isPlaying());
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showBanner('error', err instanceof Error ? err.message : 'Playback error.');
    }
  }, [showBanner]);

  const handleSeek = useCallback((time: number) => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    engine.seek(time);
    setCurrentTime(time);
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    setVolume(vol);
    audioEngineRef.current?.setVolume(vol);
  }, []);

  const renderAndMaybeDownload = useCallback(
    async (autoDownload: boolean) => {
      const engine = audioEngineRef.current;
      if (!engine || engine.getMode() === 'none' || isExporting) return;

      const abortController = new AbortController();
      exportAbortRef.current = abortController;

      try {
        setStatusBanner(null);
        setIsExporting(true);
        isExportingRef.current = true;
        setExportProgress(1);

        await engine.pause();
        setIsPlaying(false);

        const audioBuffer = await engine.getExportAudioBuffer();
        const { blob, blobUrl, filename } = await exportVideoFast({
          audioBuffer,
          settings: settingsRef.current,
          bgImage: bgImageRef.current,
          hasManualArtwork: manualArtworkRef.current,
          emblemImage: emblemImageRef.current,
          sourceVideoUrl: engine.getSourceUrl(),
          onProgress: setExportProgress,
          signal: abortController.signal,
        });

        if (lastExportUrlRef.current) {
          URL.revokeObjectURL(lastExportUrlRef.current);
        }
        lastExportUrlRef.current = blobUrl;
        setRenderedVideo({ blob, url: blobUrl, filename });

        if (autoDownload) {
          triggerDownload(blobUrl, filename);
          showBanner('success', `Downloaded: ${filename}`);
        } else {
          showBanner('success', `Video ready to upload: ${filename}`);
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'Export cancelled.') {
          showBanner('error', 'Video rendering cancelled.');
        } else {
          showBanner(
            'error',
            err instanceof Error ? err.message : 'Failed to generate video.'
          );
        }
      } finally {
        exportAbortRef.current = null;
        isExportingRef.current = false;
        setIsExporting(false);
        setExportProgress(0);
      }
    },
    [isExporting, showBanner, triggerDownload]
  );

  const handleDownloadVideo = useCallback(() => {
    void renderAndMaybeDownload(true);
  }, [renderAndMaybeDownload]);

  const handleRenderForYouTube = useCallback(() => {
    void renderAndMaybeDownload(false);
  }, [renderAndMaybeDownload]);

  const handleDownloadExistingVideo = useCallback(() => {
    if (!renderedVideo) return;
    triggerDownload(renderedVideo.url, renderedVideo.filename);
  }, [renderedVideo, triggerDownload]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const handleApplyAiSetup = useCallback(
    (setup: AiSetupResponse) => {
      const preset = MOOD_PRESETS[setup.presetId] ?? MOOD_PRESETS['tandav-fire'];
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId: preset.id,
        customPalette: null,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: setup.visualizerStyle,
        trackTitle: setup.trackTitle,
      };
      songBaseNameRef.current = setup.trackTitle;
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      void syncAutoVisuals(setup.trackTitle, nextSettings, themeSaltRef.current);
    },
    [syncAutoVisuals]
  );

  const handleOpenAiModal = useCallback(() => {
    setRightPanelOpen(true);
  }, []);

  const handleStageDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!isExporting) {
        setIsDraggingFile(true);
      }
    },
    [isExporting]
  );

  const handleStageDragLeave = useCallback(() => {
    setIsDraggingFile(false);
  }, []);

  const handleStageDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingFile(false);
      if (isExporting) return;

      const file = e.dataTransfer.files?.[0];
      if (!file) return;

      if (file.type.startsWith('image/')) {
        handleArtworkUpload(file);
      } else {
        void handleAudioUpload(file);
      }
    },
    [handleArtworkUpload, handleAudioUpload, isExporting]
  );

  const hasAudio = Boolean(audioFileName) || isDemoMode;
  const activePreset = MOOD_PRESETS[settings.presetId];
  const activeThemeLabel = settings.customPalette?.themeLabel || activePreset.name;
  const isFastHd = settings.exportQuality !== 'full-hd';
  const resolutionLabel =
    settings.aspectRatio === '16:9'
      ? isFastHd
        ? '1280×720'
        : '1920×1080'
      : isFastHd
        ? '720×1280'
        : '1080×1920';

  return (
    <div className="min-h-screen lg:h-screen w-full lg:overflow-hidden bg-[#07090F] text-slate-100 flex flex-col">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-30 lg:static h-14 shrink-0 border-b border-white/10 bg-[#0A0E18]/90 backdrop-blur-md px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? 'Collapse controls sidebar' : 'Expand controls sidebar'}
            className="p-1.5 sm:p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          <span
            className="text-[13px] sm:text-lg font-bold tracking-[0.08em] sm:tracking-[0.14em] text-white truncate"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            SHIVA FREQUENCY
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 text-xs text-slate-400 whitespace-nowrap min-w-0 overflow-hidden">
          <span className="text-slate-200 font-medium truncate">{activeThemeLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums shrink-0">{resolutionLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{settings.aspectRatio}</span>
          {audioFileName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="max-w-[180px] truncate text-[#00F0FF]">{audioFileName}</span>
            </>
          )}
          {isDemoMode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#FF8C38] shrink-0">Demo Tandav Beat</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRightPanelOpen((v) => !v)}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              rightPanelOpen
                ? 'border-[#FF6B00]/50 bg-[#FF6B00]/15 text-[#FF8C38]'
                : 'border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-slate-200'
            }`}
          >
            <Youtube className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
            <span className="sm:hidden">YouTube SEO</span>
            <span className="hidden sm:inline">YouTube & AI SEO</span>
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex-1 lg:min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        <StudioSidebar
          isOpen={sidebarOpen}
          settings={settings}
          audioFileName={audioFileName}
          hasSourceVideo={hasSourceVideo}
          isDemoMode={isDemoMode}
          artworkFileName={artworkFileName}
          emblemFileName={emblemFileName}
          autoArtworkLabel={autoArtworkLabel}
          autoEmblemLabel={autoEmblemLabel}
          isExporting={isExporting}
          onAudioUpload={handleAudioUpload}
          onPlayDemoBeat={handlePlayDemoBeat}
          onArtworkUpload={handleArtworkUpload}
          onClearArtwork={handleClearArtwork}
          onEmblemUpload={handleEmblemUpload}
          onClearEmblem={handleClearEmblem}
          onSelectPreset={handleSelectPreset}
          onShuffleSongTheme={handleShuffleSongTheme}
          onUpdateSettings={handleUpdateSettings}
          onOpenAiModal={handleOpenAiModal}
        />

        {/* Center/Right Live Canvas Stage + Transport */}
        <main
          className="order-1 lg:order-2 flex-1 min-w-0 lg:min-h-0 flex flex-col bg-[#05070C] relative"
          onDragOver={handleStageDragOver}
          onDragLeave={handleStageDragLeave}
          onDrop={handleStageDrop}
        >
          {/* Status Toast Banner */}
          {statusBanner && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 max-w-md w-[90%]">
              <div
                className={`px-4 py-2.5 rounded-lg border backdrop-blur-md shadow-xl flex items-center gap-2.5 text-xs font-medium ${
                  statusBanner.type === 'error'
                    ? 'bg-red-950/90 border-red-500/40 text-red-100'
                    : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
                }`}
              >
                {statusBanner.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span className="flex-1">{statusBanner.message}</span>
              </div>
            </div>
          )}

          {/* Live 60fps Canvas Viewport */}
          <div className="h-[52vh] min-h-[280px] lg:h-auto lg:flex-1 lg:min-h-0 p-4 lg:p-6 flex items-center justify-center relative overflow-hidden">
            <div className="relative w-full h-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={settings.aspectRatio === '16:9' ? 1920 : 1080}
                height={settings.aspectRatio === '16:9' ? 1080 : 1920}
                className={`max-w-full max-h-full w-auto h-auto rounded-xl border shadow-[0_0_60px_rgba(0,0,0,0.85)] bg-[#07090F] block transition-colors ${
                  isDraggingFile ? 'border-[#00F0FF]' : 'border-white/10'
                }`}
              />

              {/* Quick-Start One-Step Upload Overlay */}
              {!hasAudio && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 pointer-events-auto flex flex-col items-center gap-2.5 px-5 py-4 rounded-xl bg-[#0A0E18]/90 backdrop-blur-md border border-white/15 shadow-2xl max-w-[92%]">
                  <p className="text-xs text-slate-300 text-center">
                    Drop or upload your MP4 / Audio — best theme & animation auto-created for instant download
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <input
                      ref={audioInputQuickRef}
                      type="file"
                      accept=".mp3,.wav,.ogg,.mp4,audio/*,video/mp4"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleAudioUpload(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => audioInputQuickRef.current?.click()}
                      className="px-4 py-2 rounded-lg bg-[#00F0FF] hover:bg-[#52F6FF] text-xs font-semibold text-[#04070E] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload MP4 / Audio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handlePlayDemoBeat()}
                      className="px-4 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>Play Demo Tandav Beat</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <TransportBar
            hasAudio={hasAudio}
            isPlaying={isPlaying}
            isExporting={isExporting}
            exportProgress={exportProgress}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onVolumeChange={handleVolumeChange}
            onDownloadVideo={handleDownloadVideo}
            onCancelExport={handleCancelExport}
          />
        </main>

        <YouTubeStudioPanel
          isOpen={rightPanelOpen}
          hasAudio={hasAudio}
          audioFileName={audioFileName}
          isExporting={isExporting}
          exportProgress={exportProgress}
          renderedVideo={renderedVideo}
          defaultTitle={settings.trackTitle}
          onClose={() => setRightPanelOpen(false)}
          onRenderVideo={handleRenderForYouTube}
          onDownloadRendered={handleDownloadExistingVideo}
          onApplyAiSetup={handleApplyAiSetup}
          onNotify={showBanner}
        />
      </div>
    </div>
  );
}
