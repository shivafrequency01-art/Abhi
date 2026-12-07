import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Flame,
  Upload,
  AlertCircle,
  CheckCircle2,
  Youtube,
  Loader2,
  Download,
  RotateCcw,
  X,
} from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import { ShivaVisualizerEngine } from './canvas/ShivaVisualizerEngine';
import { MOOD_PRESETS } from './presets/moodPresets';
import {
  AiSetupResponse,
  AudioStyleAnalysis,
  CustomBackgroundAsset,
  DivineSceneMode,
  MoodPresetId,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaMusicStyle,
  StudioSettings,
} from './types/studio';
import { StudioSidebar } from './components/StudioSidebar';
import { TransportBar } from './components/TransportBar';
import {
  RenderedVideoAsset,
  YouTubeStudioPanel,
} from './components/YouTubeStudioPanel';
import { exportVideoFast } from './utils/fastVideoExporter';
import {
  cleanSongFilename,
  DEFAULT_SHIVA_STYLE,
  generateThemeForSong,
} from './utils/songThemeGenerator';
import { getPresetForShivaStyle } from './utils/audioStyleDetector';
import { matchDivineScene } from './utils/divineScenes';
import { generateAutoCenterLogo } from './utils/autoArtAndLogoGenerator';
import {
  clearSavedDivineAssetPack,
  getSavedDivineAssetPack,
  loadShivaAssetPackFromHtml,
  saveDivineAssetPackToStorage,
} from './utils/shivaAssetPackLoader';

const DEFAULT_PRESET = MOOD_PRESETS['tandav-fire'];

const INITIAL_SETTINGS: StudioSettings = {
  presetId: 'tandav-fire',
  sceneMode: 'auto',
  resolvedSceneId: 'mahakal-agni',
  autoEvolveScenes: true,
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
  enableGodRays: true,
  enableWarpTunnel: true,
  enableChromaticDrop: true,
  enableReactiveFrame: true,
};

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settings, setSettings] = useState<StudioSettings>(INITIAL_SETTINGS);

  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [customBgAssets, setCustomBgAssets] = useState<CustomBackgroundAsset[]>([]);
  const [emblemFileName, setEmblemFileName] = useState<string | null>(null);
  const [autoEmblemLabel, setAutoEmblemLabel] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [renderCancelled, setRenderCancelled] = useState(false);
  const [resetFileInputSignal, setResetFileInputSignal] = useState(0);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoAsset | null>(null);

  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [detectedStyle, setDetectedStyle] = useState<ShivaMusicStyle>(DEFAULT_SHIVA_STYLE);
  const [audioAnalysis, setAudioAnalysis] = useState<AudioStyleAnalysis | null>(null);
  const [autoSeoSignal, setAutoSeoSignal] = useState(0);
  const [assetPack, setAssetPack] = useState<ShivaAssetPackEngine | null>(null);
  const [assetPackName, setAssetPackName] = useState<string | null>(null);
  const [assetPackSelection, setAssetPackSelection] = useState<ShivaAssetSelection | null>(null);
  const [assetPackAutoMatch, setAssetPackAutoMatch] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioInputQuickRef = useRef<HTMLInputElement | null>(null);
  const stickyAudioInputRef = useRef<HTMLInputElement | null>(null);

  const audioEngineRef = useRef<AudioEngine | null>(null);
  const visualizerRef = useRef<ShivaVisualizerEngine | null>(null);
  const settingsRef = useRef<StudioSettings>(INITIAL_SETTINGS);
  const customBgAssetsRef = useRef<CustomBackgroundAsset[]>([]);
  const emblemImageRef = useRef<HTMLImageElement | null>(null);
  const manualEmblemRef = useRef(false);
  const autoVisualsGenRef = useRef(0);
  const songBaseNameRef = useRef<string>(INITIAL_SETTINGS.trackTitle);
  const mainTopicRef = useRef<string>('');
  const audioFileNameRef = useRef<string | null>(null);
  const detectedStyleRef = useRef<ShivaMusicStyle>(DEFAULT_SHIVA_STYLE);
  const assetPackRef = useRef<ShivaAssetPackEngine | null>(null);
  const assetPackNameRef = useRef<string | null>(null);
  const assetPackSelectionRef = useRef<ShivaAssetSelection | null>(null);
  const assetPackAutoMatchRef = useRef(true);
  const assetPackDestroyRef = useRef<(() => void) | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportJobIdRef = useRef(0);
  const uploadSeqRef = useRef(0);
  const manualCancelRef = useRef(false);
  const emblemUrlRef = useRef<string | null>(null);
  const lastExportUrlRef = useRef<string | null>(null);
  const renderedSignatureRef = useRef<string | null>(null);
  const themeSaltRef = useRef(0);
  const durationRef = useRef(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    audioFileNameRef.current = audioFileName;
  }, [audioFileName]);

  useEffect(() => {
    detectedStyleRef.current = detectedStyle;
  }, [detectedStyle]);

  const syncAutoVisuals = useCallback(
    async (_songName: string, targetSettings: StudioSettings, _salt: number) => {
      const genId = ++autoVisualsGenRef.current;
      if (manualEmblemRef.current) return;

      try {
        const { image, label } = await generateAutoCenterLogo({
          presetId: targetSettings.presetId,
          palette: targetSettings.customPalette,
          motif: targetSettings.geometryMotif,
        });
        if (autoVisualsGenRef.current !== genId || manualEmblemRef.current) return;
        emblemImageRef.current = image;
        visualizerRef.current?.setEmblemImage(image);
        setAutoEmblemLabel(label);
      } catch {
        // Fallback silently to procedural sacred mandala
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

    let unmounted = false;
    const savedPack = getSavedDivineAssetPack();
    if (savedPack) {
      void loadShivaAssetPackFromHtml(savedPack.htmlContent)
        .then(({ engine: packEngine, destroy }) => {
          if (unmounted) {
            destroy();
            return;
          }
          assetPackDestroyRef.current?.();
          assetPackDestroyRef.current = destroy;
          assetPackRef.current = packEngine;
          assetPackNameRef.current = savedPack.fileName;
          setAssetPack(packEngine);
          setAssetPackName(savedPack.fileName);

          const matched = packEngine.matchAssetForSong(
            mainTopicRef.current || songBaseNameRef.current,
            detectedStyleRef.current
          );
          const sel: ShivaAssetSelection = {
            emblemId: matched.emblem.id,
            backgroundId: matched.background.id,
            particleId: matched.particle.id,
          };
          assetPackSelectionRef.current = sel;
          setAssetPackSelection(sel);
          visualizer.setAssetPack(packEngine, sel);
        })
        .catch(() => {
          clearSavedDivineAssetPack();
        });
    }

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
      if (canvas) {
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
          const mode = audioEngine.getMode();
          const trackTime = mode !== 'none' ? audioEngine.getCurrentTime() : now / 1000;
          const trackDur = durationRef.current > 1 ? durationRef.current : 45;
          const progress01 =
            mode !== 'none'
              ? Math.min(1, Math.max(0, trackTime / trackDur))
              : ((now / 1000) % 45) / 45;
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
            progress01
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
      unmounted = true;
      cancelAnimationFrame(rafId);
      exportAbortRef.current?.abort();
      assetPackDestroyRef.current?.();
      assetPackDestroyRef.current = null;
      customBgAssetsRef.current.forEach((asset) => {
        URL.revokeObjectURL(asset.url);
      });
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

  const computeRenderSignature = useCallback(
    (s: StudioSettings, sourceTag: string) =>
      JSON.stringify({
        sourceTag,
        presetId: s.presetId,
        sceneMode: s.sceneMode,
        resolvedSceneId: s.resolvedSceneId,
        autoEvolveScenes: s.autoEvolveScenes,
        aspectRatio: s.aspectRatio,
        exportQuality: s.exportQuality,
        geometryMotif: s.geometryMotif,
        customPalette: s.customPalette?.themeLabel ?? null,
        bassPulseIntensity: s.bassPulseIntensity,
        particleDensity: s.particleDensity,
        glowStrength: s.glowStrength,
        visualizerStyle: s.visualizerStyle,
        trackTitle: s.trackTitle,
        channelSubtitle: s.channelSubtitle,
        mantraCaption: s.mantraCaption,
        showOverlay: s.showOverlay,
        enableGodRays: s.enableGodRays,
        enableWarpTunnel: s.enableWarpTunnel,
        enableChromaticDrop: s.enableChromaticDrop,
        enableReactiveFrame: s.enableReactiveFrame,
        customBgs: customBgAssetsRef.current.map((a) => a.id).join(','),
        manualEmblem: manualEmblemRef.current ? emblemUrlRef.current : 'auto',
        assetPackName: assetPackNameRef.current ?? null,
        assetPackSelection: assetPackSelectionRef.current
          ? `${assetPackSelectionRef.current.emblemId}|${assetPackSelectionRef.current.backgroundId}|${assetPackSelectionRef.current.particleId}`
          : null,
      }),
    []
  );

  const startRenderJob = useCallback(
    async (options: {
      autoDownload: boolean;
      fileSnapshot?: File | null;
      settingsSnapshot?: StudioSettings;
      sourceTag?: string;
    }) => {
      const engine = audioEngineRef.current;
      if (!engine || engine.getMode() === 'none') return;

      manualCancelRef.current = false;
      setRenderCancelled(false);
      exportAbortRef.current?.abort();

      const jobId = ++exportJobIdRef.current;
      const abortController = new AbortController();
      exportAbortRef.current = abortController;

      const targetFile =
        options.fileSnapshot !== undefined ? options.fileSnapshot : engine.getCurrentFile();
      const targetSettings = options.settingsSnapshot ?? settingsRef.current;
      const sourceTag = options.sourceTag ?? targetFile?.name ?? 'demo';

      try {
        setIsExporting(true);
        setExportProgress(1);

        const audioBuffer = await engine.getExportAudioBuffer(targetFile, abortController.signal);
        if (abortController.signal.aborted || exportJobIdRef.current !== jobId) {
          return;
        }

        const { blob, blobUrl, filename } = await exportVideoFast({
          audioBuffer,
          settings: targetSettings,
          customBgImages: customBgAssetsRef.current.map((a) => a.image),
          emblemImage: emblemImageRef.current,
          assetPack: assetPackRef.current,
          assetPackSelection: assetPackSelectionRef.current,
          onProgress: (pct) => {
            if (exportJobIdRef.current === jobId) {
              setExportProgress(pct);
            }
          },
          signal: abortController.signal,
        });

        if (abortController.signal.aborted || exportJobIdRef.current !== jobId) {
          URL.revokeObjectURL(blobUrl);
          return;
        }

        if (lastExportUrlRef.current) {
          URL.revokeObjectURL(lastExportUrlRef.current);
        }
        lastExportUrlRef.current = blobUrl;
        renderedSignatureRef.current = computeRenderSignature(targetSettings, sourceTag);
        setRenderedVideo({ blob, url: blobUrl, filename });

        if (options.autoDownload) {
          triggerDownload(blobUrl, filename);
          showBanner('success', `Downloaded: ${filename}`);
        } else {
          showBanner('success', `Video Ready for YouTube: ${filename}`);
        }
      } catch (err) {
        if (exportJobIdRef.current !== jobId) return;
        if (err instanceof Error && err.message === 'Export cancelled.') {
          if (manualCancelRef.current) {
            showBanner('error', 'Video rendering cancelled.');
          }
        } else {
          showBanner(
            'error',
            err instanceof Error ? err.message : 'Failed to generate video.'
          );
        }
      } finally {
        if (exportJobIdRef.current === jobId) {
          exportAbortRef.current = null;
          setIsExporting(false);
          setExportProgress(0);
        }
      }
    },
    [computeRenderSignature, showBanner, triggerDownload]
  );

  const handleAudioUpload = useCallback(
    async (file: File) => {
      const engine = audioEngineRef.current;
      if (!engine) return;
      const uploadSeq = ++uploadSeqRef.current;

      try {
        setStatusBanner(null);

        // Cleanly cancel any previous background render right away
        manualCancelRef.current = false;
        setRenderCancelled(false);
        exportAbortRef.current?.abort();
        exportJobIdRef.current += 1;
        setIsExporting(false);
        setExportProgress(0);
        renderedSignatureRef.current = null;
        setRenderedVideo(null);

        const { duration: dur } = await engine.loadFile(file);
        if (uploadSeqRef.current !== uploadSeq) return;

        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const cleanTitle =
          cleanSongFilename(baseName).toUpperCase().slice(0, 48) ||
          baseName.toUpperCase().slice(0, 48) ||
          settingsRef.current.trackTitle;

        themeSaltRef.current = 0;
        durationRef.current = dur;
        songBaseNameRef.current = baseName;

        setAudioFileName(file.name);
        setIsDemoMode(false);
        setDuration(dur);
        setCurrentTime(0);

        await engine.play();
        if (uploadSeqRef.current !== uploadSeq) return;
        setIsPlaying(true);

        const songTheme = generateThemeForSong(baseName, dur, 0);
        const analysis = await engine.analyzeStyle(baseName);
        if (uploadSeqRef.current !== uploadSeq) return;

        const stylePreset = MOOD_PRESETS[analysis.presetId];
        const useSongPalette = songTheme.presetId === analysis.presetId;

        const matchedSceneId = matchDivineScene({
          topic: mainTopicRef.current,
          filename: file.name,
          style: analysis.style,
        });

        const nextSettings: StudioSettings = {
          ...settingsRef.current,
          ...songTheme,
          presetId: stylePreset.id,
          resolvedSceneId:
            settingsRef.current.sceneMode === 'auto'
              ? matchedSceneId
              : settingsRef.current.sceneMode,
          customPalette: useSongPalette ? songTheme.customPalette ?? null : null,
          geometryMotif: useSongPalette
            ? songTheme.geometryMotif ?? stylePreset.defaultGeometry
            : stylePreset.defaultGeometry,
          bassPulseIntensity: stylePreset.defaultBassPulse,
          particleDensity: stylePreset.defaultParticleDensity,
          glowStrength: stylePreset.defaultGlowStrength,
          visualizerStyle: analysis.visualizerStyle,
          trackTitle: cleanTitle,
        };
        settingsRef.current = nextSettings;
        setSettings(nextSettings);
        setDetectedStyle(analysis.style);
        detectedStyleRef.current = analysis.style;
        setAudioAnalysis(analysis);
        setAutoSeoSignal((n) => n + 1);

        if (assetPackRef.current && assetPackAutoMatchRef.current) {
          const matched = assetPackRef.current.matchAssetForSong(
            mainTopicRef.current || cleanTitle || baseName,
            analysis.style
          );
          const nextSel: ShivaAssetSelection = {
            emblemId: matched.emblem.id,
            backgroundId: matched.background.id,
            particleId: matched.particle.id,
          };
          assetPackSelectionRef.current = nextSel;
          setAssetPackSelection(nextSel);
          visualizerRef.current?.setAssetPack(assetPackRef.current, nextSel);
        }

        await syncAutoVisuals(baseName, nextSettings, 0);
        if (uploadSeqRef.current !== uploadSeq) return;

        // Automatically start non-blocking background video rendering for upload
        void startRenderJob({
          autoDownload: false,
          fileSnapshot: file,
          settingsSnapshot: nextSettings,
          sourceTag: file.name,
        });
      } catch (err) {
        if (uploadSeqRef.current !== uploadSeq) return;
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to load audio/video file.'
        );
      }
    },
    [showBanner, startRenderJob, syncAutoVisuals]
  );

  const handlePlayDemoBeat = useCallback(async () => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    const uploadSeq = ++uploadSeqRef.current;

    try {
      setStatusBanner(null);
      manualCancelRef.current = false;
      setRenderCancelled(false);
      exportAbortRef.current?.abort();
      exportJobIdRef.current += 1;
      setIsExporting(false);
      setExportProgress(0);
      renderedSignatureRef.current = null;
      setRenderedVideo(null);

      const dur = await engine.activateDemoMode();
      if (uploadSeqRef.current !== uploadSeq) return;

      themeSaltRef.current += 1;
      durationRef.current = dur;
      songBaseNameRef.current = 'Mahakal Tandav Demo';
      const demoTheme = generateThemeForSong('Mahakal Tandav Demo', dur, themeSaltRef.current);

      setAudioFileName(null);
      setIsDemoMode(true);
      setDuration(dur);
      setCurrentTime(0);

      await engine.play();
      if (uploadSeqRef.current !== uploadSeq) return;
      setIsPlaying(true);

      const analysis = await engine.analyzeStyle('Mahakal Tandav Demo');
      if (uploadSeqRef.current !== uploadSeq) return;
      const stylePreset = MOOD_PRESETS[analysis.presetId];

      const matchedSceneId = matchDivineScene({
        topic: mainTopicRef.current,
        filename: 'Mahakal Tandav Demo',
        style: analysis.style,
      });

      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        ...demoTheme,
        presetId: stylePreset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? matchedSceneId
            : settingsRef.current.sceneMode,
        visualizerStyle: analysis.visualizerStyle,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setDetectedStyle(analysis.style);
      detectedStyleRef.current = analysis.style;
      setAudioAnalysis(analysis);
      setAutoSeoSignal((n) => n + 1);
      if (assetPackRef.current && assetPackAutoMatchRef.current) {
        const matched = assetPackRef.current.matchAssetForSong(
          mainTopicRef.current || 'Mahakal Tandav Demo',
          analysis.style
        );
        const nextSel: ShivaAssetSelection = {
          emblemId: matched.emblem.id,
          backgroundId: matched.background.id,
          particleId: matched.particle.id,
        };
        assetPackSelectionRef.current = nextSel;
        setAssetPackSelection(nextSel);
        visualizerRef.current?.setAssetPack(assetPackRef.current, nextSel);
      }
      void syncAutoVisuals('Mahakal Tandav Demo', nextSettings, themeSaltRef.current);
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Could not start Web Audio synthesizer.'
      );
    }
  }, [showBanner, syncAutoVisuals]);

  const handleAddCustomBackgrounds = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (fileArray.length === 0) return;

      const loaded: CustomBackgroundAsset[] = [];
      await Promise.all(
        fileArray.map(
          (file) =>
            new Promise<void>((resolve) => {
              const url = URL.createObjectURL(file);
              const img = new Image();
              img.onload = () => {
                loaded.push({
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  name: file.name,
                  url,
                  image: img,
                });
                resolve();
              };
              img.onerror = () => {
                URL.revokeObjectURL(url);
                resolve();
              };
              img.src = url;
            })
        )
      );

      if (loaded.length === 0) {
        showBanner('error', 'Failed to decode background image(s). Please try JPG, PNG, or WebP.');
        return;
      }

      const nextAssets = [...customBgAssetsRef.current, ...loaded];
      customBgAssetsRef.current = nextAssets;
      setCustomBgAssets(nextAssets);
      visualizerRef.current?.setCustomBackgroundImages(nextAssets.map((a) => a.image));
    },
    [showBanner]
  );

  const handleRemoveCustomBackground = useCallback((id: string) => {
    const target = customBgAssetsRef.current.find((a) => a.id === id);
    if (target) {
      URL.revokeObjectURL(target.url);
    }
    const nextAssets = customBgAssetsRef.current.filter((a) => a.id !== id);
    customBgAssetsRef.current = nextAssets;
    setCustomBgAssets(nextAssets);
    visualizerRef.current?.setCustomBackgroundImages(nextAssets.map((a) => a.image));
  }, []);

  const handleClearCustomBackgrounds = useCallback(() => {
    customBgAssetsRef.current.forEach((a) => URL.revokeObjectURL(a.url));
    customBgAssetsRef.current = [];
    setCustomBgAssets([]);
    visualizerRef.current?.setCustomBackgroundImages([]);
  }, []);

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

  const handleDownloadVideo = useCallback(() => {
    const sourceTag = audioFileName ?? 'demo';
    const currentSig = computeRenderSignature(settingsRef.current, sourceTag);
    if (renderedVideo && !isExporting && renderedSignatureRef.current === currentSig) {
      triggerDownload(renderedVideo.url, renderedVideo.filename);
      showBanner('success', `Downloaded: ${renderedVideo.filename}`);
      return;
    }
    void startRenderJob({ autoDownload: true, sourceTag });
  }, [audioFileName, computeRenderSignature, isExporting, renderedVideo, showBanner, startRenderJob, triggerDownload]);

  const handleRenderForYouTube = useCallback(() => {
    const sourceTag = audioFileName ?? 'demo';
    void startRenderJob({ autoDownload: false, sourceTag });
  }, [audioFileName, startRenderJob]);

  const handleDownloadExistingVideo = useCallback(() => {
    if (!renderedVideo) return;
    triggerDownload(renderedVideo.url, renderedVideo.filename);
  }, [renderedVideo, triggerDownload]);

  const handleCancelExport = useCallback(() => {
    manualCancelRef.current = true;
    exportJobIdRef.current += 1;
    exportAbortRef.current?.abort();
    exportAbortRef.current = null;
    setIsExporting(false);
    setExportProgress(0);
    setRenderCancelled(true);
    if (audioInputQuickRef.current) {
      audioInputQuickRef.current.value = '';
    }
    if (stickyAudioInputRef.current) {
      stickyAudioInputRef.current.value = '';
    }
    setResetFileInputSignal((n) => n + 1);
    showBanner('error', 'Render Cancelled');
  }, [showBanner]);

  const handleSelectMusicStyle = useCallback(
    (style: ShivaMusicStyle) => {
      setDetectedStyle(style);
      detectedStyleRef.current = style;
      const mapped = getPresetForShivaStyle(style);
      const preset = MOOD_PRESETS[mapped.presetId] ?? MOOD_PRESETS['tandav-fire'];
      const matchedSceneId = matchDivineScene({
        topic: mainTopicRef.current,
        filename: audioFileNameRef.current,
        style,
        preferStyle: true,
      });
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId: preset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? matchedSceneId
            : settingsRef.current.sceneMode,
        customPalette: null,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: mapped.visualizerStyle,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      if (assetPackRef.current && assetPackAutoMatchRef.current) {
        const matched = assetPackRef.current.matchAssetForSong(
          mainTopicRef.current || songBaseNameRef.current,
          style
        );
        const nextSel: ShivaAssetSelection = {
          emblemId: matched.emblem.id,
          backgroundId: matched.background.id,
          particleId: matched.particle.id,
        };
        assetPackSelectionRef.current = nextSel;
        setAssetPackSelection(nextSel);
        visualizerRef.current?.setAssetPack(assetPackRef.current, nextSel);
      }
      void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
    },
    [syncAutoVisuals]
  );

  const handleMainTopicChange = useCallback((topic: string) => {
    mainTopicRef.current = topic;
    if (settingsRef.current.sceneMode === 'auto') {
      const matchedSceneId = matchDivineScene({
        topic,
        filename: audioFileNameRef.current,
        style: detectedStyleRef.current,
      });
      if (settingsRef.current.resolvedSceneId !== matchedSceneId) {
        const nextSettings: StudioSettings = {
          ...settingsRef.current,
          resolvedSceneId: matchedSceneId,
        };
        settingsRef.current = nextSettings;
        setSettings(nextSettings);
      }
    }
    if (assetPackRef.current && assetPackAutoMatchRef.current) {
      const matched = assetPackRef.current.matchAssetForSong(
        topic || songBaseNameRef.current,
        detectedStyleRef.current
      );
      const nextSel: ShivaAssetSelection = {
        emblemId: matched.emblem.id,
        backgroundId: matched.background.id,
        particleId: matched.particle.id,
      };
      assetPackSelectionRef.current = nextSel;
      setAssetPackSelection(nextSel);
      visualizerRef.current?.setAssetPack(assetPackRef.current, nextSel);
    }
  }, []);

  const handleLoadAssetPackHtml = useCallback(
    async (file: File) => {
      try {
        const htmlContent = await file.text();
        const { engine: packEngine, destroy } = await loadShivaAssetPackFromHtml(htmlContent);
        assetPackDestroyRef.current?.();
        assetPackDestroyRef.current = destroy;
        assetPackRef.current = packEngine;
        assetPackNameRef.current = file.name;
        saveDivineAssetPackToStorage(htmlContent, file.name);

        setAssetPack(packEngine);
        setAssetPackName(file.name);
        assetPackAutoMatchRef.current = true;
        setAssetPackAutoMatch(true);

        const matched = packEngine.matchAssetForSong(
          mainTopicRef.current || songBaseNameRef.current,
          detectedStyleRef.current
        );
        const sel: ShivaAssetSelection = {
          emblemId: matched.emblem.id,
          backgroundId: matched.background.id,
          particleId: matched.particle.id,
        };
        assetPackSelectionRef.current = sel;
        setAssetPackSelection(sel);
        visualizerRef.current?.setAssetPack(packEngine, sel);
        showBanner(
          'success',
          `Loaded ${file.name} (${packEngine.totalCombinations.toLocaleString()} combinations)`
        );
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Failed to load Divine Assets Pack HTML.'
        );
      }
    },
    [showBanner]
  );

  const handleClearAssetPack = useCallback(() => {
    assetPackDestroyRef.current?.();
    assetPackDestroyRef.current = null;
    assetPackRef.current = null;
    assetPackNameRef.current = null;
    assetPackSelectionRef.current = null;
    clearSavedDivineAssetPack();
    setAssetPack(null);
    setAssetPackName(null);
    setAssetPackSelection(null);
    visualizerRef.current?.setAssetPack(null, null);
    showBanner('success', 'Unloaded Divine Assets Pack (using built-in scenes)');
  }, [showBanner]);

  const handleSelectAssetCombo = useCallback((selection: ShivaAssetSelection) => {
    assetPackAutoMatchRef.current = false;
    setAssetPackAutoMatch(false);
    assetPackSelectionRef.current = selection;
    setAssetPackSelection(selection);
    visualizerRef.current?.setAssetPack(assetPackRef.current, selection);
  }, []);

  const handleToggleAssetPackAutoMatch = useCallback((enabled: boolean) => {
    assetPackAutoMatchRef.current = enabled;
    setAssetPackAutoMatch(enabled);
    if (enabled && assetPackRef.current) {
      const matched = assetPackRef.current.matchAssetForSong(
        mainTopicRef.current || songBaseNameRef.current,
        detectedStyleRef.current
      );
      const sel: ShivaAssetSelection = {
        emblemId: matched.emblem.id,
        backgroundId: matched.background.id,
        particleId: matched.particle.id,
      };
      assetPackSelectionRef.current = sel;
      setAssetPackSelection(sel);
      visualizerRef.current?.setAssetPack(assetPackRef.current, sel);
    }
  }, []);

  const handleRandomAssetCombo = useCallback(() => {
    const pack = assetPackRef.current;
    if (!pack || pack.emblems.length === 0 || pack.backgrounds.length === 0 || pack.particles.length === 0) {
      return;
    }
    const sel: ShivaAssetSelection = {
      emblemId: pack.emblems[Math.floor(Math.random() * pack.emblems.length)].id,
      backgroundId: pack.backgrounds[Math.floor(Math.random() * pack.backgrounds.length)].id,
      particleId: pack.particles[Math.floor(Math.random() * pack.particles.length)].id,
    };
    assetPackAutoMatchRef.current = false;
    setAssetPackAutoMatch(false);
    assetPackSelectionRef.current = sel;
    setAssetPackSelection(sel);
    visualizerRef.current?.setAssetPack(pack, sel);
  }, []);

  const handleSelectSceneMode = useCallback((mode: DivineSceneMode) => {
    const resolvedSceneId =
      mode === 'auto'
        ? matchDivineScene({
            topic: mainTopicRef.current,
            filename: audioFileNameRef.current,
            style: detectedStyleRef.current,
          })
        : mode;
    const nextSettings: StudioSettings = {
      ...settingsRef.current,
      sceneMode: mode,
      resolvedSceneId,
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
  }, []);

  const handleToggleAutoEvolveScenes = useCallback((enabled: boolean) => {
    const nextSettings: StudioSettings = {
      ...settingsRef.current,
      autoEvolveScenes: enabled,
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
  }, []);

  const handleApplyAiSetup = useCallback(
    (setup: AiSetupResponse) => {
      const preset = MOOD_PRESETS[setup.presetId] ?? MOOD_PRESETS['tandav-fire'];
      const activeStyle = setup.detectedStyle ?? detectedStyleRef.current;
      const matchedSceneId = matchDivineScene({
        topic: mainTopicRef.current || setup.trackTitle,
        filename: audioFileNameRef.current,
        style: activeStyle,
      });
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId: preset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? matchedSceneId
            : settingsRef.current.sceneMode,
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
      if (assetPackRef.current && assetPackAutoMatchRef.current) {
        const matched = assetPackRef.current.matchAssetForSong(
          mainTopicRef.current || setup.trackTitle,
          activeStyle
        );
        const sel: ShivaAssetSelection = {
          emblemId: matched.emblem.id,
          backgroundId: matched.background.id,
          particleId: matched.particle.id,
        };
        assetPackSelectionRef.current = sel;
        setAssetPackSelection(sel);
        visualizerRef.current?.setAssetPack(assetPackRef.current, sel);
      }
      void syncAutoVisuals(setup.trackTitle, nextSettings, themeSaltRef.current);
    },
    [syncAutoVisuals]
  );

  const handleOpenAiModal = useCallback(() => {
    setRightPanelOpen(true);
  }, []);

  const handleStageDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  }, []);

  const handleStageDragLeave = useCallback(() => {
    setIsDraggingFile(false);
  }, []);

  const handleStageDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingFile(false);

      const files = Array.from(e.dataTransfer.files || []);
      if (files.length === 0) return;

      const htmlFile = files.find(
        (f) => /\.(html?)$/i.test(f.name) || f.type === 'text/html'
      );
      if (htmlFile) {
        void handleLoadAssetPackHtml(htmlFile);
        return;
      }

      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        void handleAddCustomBackgrounds(imageFiles);
        return;
      }

      void handleAudioUpload(files[0]);
    },
    [handleAddCustomBackgrounds, handleAudioUpload, handleLoadAssetPackHtml]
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

      {/* Slim Non-Blocking Sticky Render Status Bar */}
      {(isExporting || (renderedVideo && hasAudio) || (renderCancelled && hasAudio)) && (
        <div
          role="status"
          aria-live="polite"
          className={`sticky top-14 z-20 lg:static shrink-0 border-b px-3 sm:px-6 py-1.5 backdrop-blur-md flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs ${
            isExporting
              ? 'bg-[#091221]/95 border-[#00F0FF]/25'
              : renderedVideo
                ? 'bg-emerald-950/35 border-emerald-500/25'
                : 'bg-amber-950/35 border-amber-500/30'
          }`}
        >
          {isExporting ? (
            <>
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00F0FF] shrink-0" />
                <span className="font-mono font-semibold text-[#00F0FF] tabular-nums whitespace-nowrap">
                  Auto-Rendering Video: {exportProgress}%...
                </span>
              </div>
              <div className="flex-1 min-w-[80px] max-w-md h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FF6B00] to-[#00F0FF] transition-all duration-150"
                  style={{ width: `${Math.max(2, exportProgress)}%` }}
                />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden md:inline text-[11px] text-slate-400">
                  Play, scrub &amp; edit SEO freely
                </span>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  aria-label="Cancel background video render"
                  className="px-2 py-0.5 rounded border border-white/15 bg-white/[0.05] hover:bg-red-500/20 hover:border-red-500/40 text-[11px] text-slate-300 hover:text-red-200 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Cancel Render</span>
                </button>
              </div>
            </>
          ) : renderedVideo ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="font-semibold text-emerald-300 whitespace-nowrap">
                  Video Ready for YouTube ✓
                </span>
                <span className="hidden sm:inline text-slate-400 truncate max-w-[260px]">
                  · {renderedVideo.filename}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDownloadExistingVideo}
                className="px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-[11px] font-medium text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3 h-3 text-[#00F0FF]" />
                <span>Download MP4</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-semibold text-amber-200 whitespace-nowrap">
                  Render Cancelled
                </span>
                <span className="hidden md:inline text-slate-400">
                  · Preview remains playable
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={stickyAudioInputRef}
                  type="file"
                  accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.mov,.webm,.mkv,audio/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void handleAudioUpload(file);
                  }}
                />
                <button
                  type="button"
                  onClick={handleRenderForYouTube}
                  className="px-2.5 py-1 rounded-md bg-[#FF6B00]/20 hover:bg-[#FF6B00]/35 border border-[#FF6B00]/45 text-[11px] font-medium text-orange-100 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3 text-[#FF8C38]" />
                  <span>Re-Render Current File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (stickyAudioInputRef.current) {
                      stickyAudioInputRef.current.value = '';
                    }
                    stickyAudioInputRef.current?.click();
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-[11px] font-medium text-white flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3 h-3 text-[#00F0FF]" />
                  <span>Upload New MP4 / Audio</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Main Studio Workspace */}
      <div className="flex-1 lg:min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        <StudioSidebar
          isOpen={sidebarOpen}
          settings={settings}
          audioFileName={audioFileName}
          isDemoMode={isDemoMode}
          customBgAssets={customBgAssets}
          emblemFileName={emblemFileName}
          autoEmblemLabel={autoEmblemLabel}
          assetPack={assetPack}
          assetPackName={assetPackName}
          assetPackSelection={assetPackSelection}
          assetPackAutoMatch={assetPackAutoMatch}
          isExporting={isExporting}
          resetFileInputSignal={resetFileInputSignal}
          onAudioUpload={handleAudioUpload}
          onPlayDemoBeat={handlePlayDemoBeat}
          onAddCustomBackgrounds={handleAddCustomBackgrounds}
          onRemoveCustomBackground={handleRemoveCustomBackground}
          onClearCustomBackgrounds={handleClearCustomBackgrounds}
          onEmblemUpload={handleEmblemUpload}
          onClearEmblem={handleClearEmblem}
          onLoadAssetPackHtml={handleLoadAssetPackHtml}
          onClearAssetPack={handleClearAssetPack}
          onSelectAssetCombo={handleSelectAssetCombo}
          onToggleAssetPackAutoMatch={handleToggleAssetPackAutoMatch}
          onRandomAssetCombo={handleRandomAssetCombo}
          onSelectPreset={handleSelectPreset}
          onSelectSceneMode={handleSelectSceneMode}
          onToggleAutoEvolveScenes={handleToggleAutoEvolveScenes}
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
                    Drop or upload your MP3 / MP4 — extracts audio only &amp; auto-renders custom Shiva visuals
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <input
                      ref={audioInputQuickRef}
                      type="file"
                      accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.mov,.webm,.mkv,audio/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void handleAudioUpload(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (audioInputQuickRef.current) {
                          audioInputQuickRef.current.value = '';
                        }
                        audioInputQuickRef.current?.click();
                      }}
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
          detectedStyle={detectedStyle}
          audioAnalysis={audioAnalysis}
          autoSeoSignal={autoSeoSignal}
          isExporting={isExporting}
          exportProgress={exportProgress}
          renderCancelled={renderCancelled}
          resetFileInputSignal={resetFileInputSignal}
          renderedVideo={renderedVideo}
          defaultTitle={settings.trackTitle}
          sceneMode={settings.sceneMode}
          resolvedSceneId={settings.resolvedSceneId}
          autoEvolveScenes={settings.autoEvolveScenes}
          customBgCount={customBgAssets.length}
          onClose={() => setRightPanelOpen(false)}
          onRenderVideo={handleRenderForYouTube}
          onCancelExport={handleCancelExport}
          onDownloadRendered={handleDownloadExistingVideo}
          onAudioUpload={handleAudioUpload}
          onAddCustomBackgrounds={handleAddCustomBackgrounds}
          onSelectSceneMode={handleSelectSceneMode}
          onToggleAutoEvolveScenes={handleToggleAutoEvolveScenes}
          onMainTopicChange={handleMainTopicChange}
          onSelectStyle={handleSelectMusicStyle}
          onApplyAiSetup={handleApplyAiSetup}
          onNotify={showBanner}
        />
      </div>
    </div>
  );
}
