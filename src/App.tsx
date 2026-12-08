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
  Bell,
  Sparkles,
  Video,
} from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import { ShivaVisualizerEngine } from './canvas/ShivaVisualizerEngine';
import { MOOD_PRESETS } from './presets/moodPresets';
import {
  AiSetupResponse,
  AudioStyleAnalysis,
  BatchPreparedItemResult,
  BatchQueueItem,
  CustomBackgroundAsset,
  DivineSceneMode,
  GeometryMotif,
  LoadedVaultArtwork,
  MandalaFrameType,
  MoodPresetId,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaMusicStyle,
  ShivaVaultStats,
  StudioSettings,
  VisualDNA,
} from './types/studio';
import { StudioSidebar } from './components/StudioSidebar';
import { TransportBar } from './components/TransportBar';
import {
  RenderedVideoAsset,
  YouTubeStudioPanel,
} from './components/YouTubeStudioPanel';
import { exportVideoFast } from './utils/fastVideoExporter';
import {
  buildLiveYouTubeTitle,
  buildMasterDescription,
  cleanSongFilename,
  DEFAULT_SHIVA_STYLE,
  generateProYouTubeSeo,
  generateThemeForSong,
  SHIVA_MASTER_TAGS,
} from './utils/songThemeGenerator';
import {
  detectStyleFromFilenameFallback,
  getPresetForShivaStyle,
} from './utils/audioStyleDetector';
import { matchDivineScene } from './utils/divineScenes';
import { computeSongVisualDNA } from './utils/visualDnaEngine';
import { generateAutoCenterLogo } from './utils/autoArtAndLogoGenerator';
import { generateShivaThumbnail } from './utils/thumbnailGenerator';
import {
  clearSavedDivineAssetPack,
  getSavedDivineAssetPack,
  loadShivaAssetPackFromHtml,
  saveDivineAssetPackToStorage,
} from './utils/shivaAssetPackLoader';
import {
  clearSavedArtworkStudio,
  getSavedArtworkStudio,
  loadShivaArtworkStudioFromHtml,
  pickAndRecordUniqueArtwork,
  saveArtworkStudioToStorage,
} from './utils/shivaArtworkStudioLoader';
import {
  addImagesToVault,
  clearArtVault,
  getAllVaultMetadata,
  getVaultStats,
  loadVaultArtworkById,
  pickLeastUsedVaultArtwork,
  updateVaultArtworkBlendMode,
} from './utils/shivaArtVault';
import { getSignatureArtworkForArchetype, SHIVA_1200_ENGINE } from './utils/shiva1200Engine';
import { OUTRO_DURATION_SEC, renderShivaOutroFrame } from './utils/shivaOutroRenderer';
import { INTRO_DURATION_SEC, renderShivaIntroOverlay } from './utils/shivaIntroRenderer';

const VAULT_AUTO_PICK_STORAGE_KEY = 'shiva_vault_auto_pick';

const DEFAULT_PRESET = MOOD_PRESETS['tandav-fire'];

const MOTIF_TO_MANDALA: Record<GeometryMotif, MandalaFrameType> = {
  'trishul-lotus': 'lotus-12',
  'sri-yantra': 'sri-yantra',
  'damaru-vortex': 'kalabhairava-rings',
  'kailash-chakra': 'rudraksha-108',
  'cosmic-orbit': 'shockwave-ripples',
};

const SCENE_TO_ARCHETYPE: Record<string, string> = {
  'mahakal-agni': 'mahakal-inferno',
  'nataraja-tandav': 'nataraja-tandav',
  'adiyogi-kailash': 'adiyogi-kailash',
  'jyotirlinga-temple': 'jyotirlinga-sanctum',
  'cosmic-om-mandala': 'pranava-om',
  'trishul-storm': 'trishul-lightning',
  'kundalini-chakras': 'cosmic-shivshakti',
  'kashi-ganga-aarti': 'gangadharesha-flow',
};

const PRESET_TO_ARCHETYPE: Record<MoodPresetId, string> = {
  'tandav-fire': 'nataraja-tandav',
  'mahakal-storm': 'kalabhairava-fury',
  'kailash-dhyan': 'adiyogi-kailash',
  'cosmic-neon': 'neelakantha-cyan',
};

const MOTIF_TO_ARCHETYPE: Record<GeometryMotif, string> = {
  'trishul-lotus': 'vajra-damru',
  'sri-yantra': 'pranava-om',
  'damaru-vortex': 'kalabhairava-fury',
  'kailash-chakra': 'kailash-aurora',
  'cosmic-orbit': 'omkara-resonance',
};

const INITIAL_DNA_RESULT = computeSongVisualDNA({
  topic: 'MAHAKAL KA TANDAV',
  filename: 'Mahakal Ka Tandav',
  style: DEFAULT_SHIVA_STYLE,
  recordHistory: false,
});

const INITIAL_SETTINGS: StudioSettings = {
  presetId: 'tandav-fire',
  sceneMode: 'auto',
  resolvedSceneId: INITIAL_DNA_RESULT.primarySceneId,
  autoEvolveScenes: false,
  aspectRatio: '16:9',
  exportQuality: 'full-hd',
  geometryMotif: DEFAULT_PRESET.defaultGeometry,
  customPalette: INITIAL_DNA_RESULT.dna.palette,
  visualDna: INITIAL_DNA_RESULT.dna,
  bassPulseIntensity: DEFAULT_PRESET.defaultBassPulse,
  particleDensity: DEFAULT_PRESET.defaultParticleDensity,
  glowStrength: DEFAULT_PRESET.defaultGlowStrength,
  visualizerStyle: DEFAULT_PRESET.defaultVisualizer,
  trackTitle: 'MAHAKAL KA TANDAV',
  channelSubtitle: 'SHIVA FREQUENCY',
  mantraCaption: 'OM NAMAH SHIVAYA · HAR HAR MAHADEV',
  showOverlay: true,
  enableGodRays: false,
  enableWarpTunnel: false,
  enableChromaticDrop: false,
  enableReactiveFrame: false,
  enableCameraShake: false,
  enableMandalaOverlay: false,
  enableExtraParticles: false,
};

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settings, setSettings] = useState<StudioSettings>(INITIAL_SETTINGS);

  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [customBgAssets, setCustomBgAssets] = useState<CustomBackgroundAsset[]>([]);
  const [emblemFileName, setEmblemFileName] = useState<string | null>(null);
  const [autoEmblemLabel, setAutoEmblemLabel] = useState<string | null>(
    INITIAL_DNA_RESULT.dna.emblemLabel
  );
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
  const [artworkStudio, setArtworkStudio] = useState<ShivaArtworkStudioEngine | null>(
    () => SHIVA_1200_ENGINE
  );
  const [artworkStudioName, setArtworkStudioName] = useState<string | null>(
    () => 'Built-in 1,200 Artworks Engine'
  );
  const [activeArtwork, setActiveArtwork] = useState<ShivaArtworkItem | null>(
    () => SHIVA_1200_ENGINE.catalog[0]
  );
  const [artworkAutoMatch, setArtworkAutoMatch] = useState(true);
  const [vaultStats, setVaultStats] = useState<ShivaVaultStats>({
    totalCount: 0,
    unusedCount: 0,
  });
  const [activeVaultArtwork, setActiveVaultArtwork] = useState<LoadedVaultArtwork | null>(null);
  const [vaultAutoPick, setVaultAutoPick] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(VAULT_AUTO_PICK_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [vaultUploadProgress, setVaultUploadProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);
  const [enableIntro, setEnableIntro] = useState(true);
  const enableIntroRef = useRef(true);
  const [enableOutro, setEnableOutro] = useState(true);
  const enableOutroRef = useRef(true);
  const [isPreviewingIntro, setIsPreviewingIntro] = useState(false);
  const isPreviewingIntroRef = useRef(false);
  const introPreviewStartRef = useRef(0);
  const [isPreviewingOutro, setIsPreviewingOutro] = useState(false);
  const isPreviewingOutroRef = useRef(false);
  const outroPreviewStartRef = useRef(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioInputQuickRef = useRef<HTMLInputElement | null>(null);
  const stickyAudioInputRef = useRef<HTMLInputElement | null>(null);

  const audioEngineRef = useRef<AudioEngine>(null as any);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioEngine();
  }
  const visualizerRef = useRef<ShivaVisualizerEngine>(null as any);
  if (!visualizerRef.current) {
    visualizerRef.current = new ShivaVisualizerEngine();
  }
  const settingsRef = useRef<StudioSettings>(INITIAL_SETTINGS);
  const customBgAssetsRef = useRef<CustomBackgroundAsset[]>([]);
  const emblemImageRef = useRef<HTMLImageElement | null>(null);
  const manualEmblemRef = useRef(false);
  const autoVisualsGenRef = useRef(0);
  const songBaseNameRef = useRef<string>(INITIAL_SETTINGS.trackTitle);
  const mainTopicRef = useRef<string>('');
  const audioFileNameRef = useRef<string | null>(null);
  const detectedStyleRef = useRef<ShivaMusicStyle>(DEFAULT_SHIVA_STYLE);
  const audioAnalysisRef = useRef<AudioStyleAnalysis | null>(null);
  const assetPackRef = useRef<ShivaAssetPackEngine | null>(null);
  const assetPackNameRef = useRef<string | null>(null);
  const assetPackSelectionRef = useRef<ShivaAssetSelection | null>(null);
  const assetPackAutoMatchRef = useRef(true);
  const assetPackDestroyRef = useRef<(() => void) | null>(null);
  const artworkStudioRef = useRef<ShivaArtworkStudioEngine | null>(SHIVA_1200_ENGINE);
  const artworkStudioNameRef = useRef<string | null>('Built-in 1,200 Artworks Engine');
  const activeArtworkRef = useRef<ShivaArtworkItem | null>(SHIVA_1200_ENGINE.catalog[0]);
  const artworkAutoMatchRef = useRef(true);
  const artworkStudioDestroyRef = useRef<(() => void) | null>(null);
  const vaultStatsRef = useRef<ShivaVaultStats>({ totalCount: 0, unusedCount: 0 });
  const activeVaultArtworkRef = useRef<LoadedVaultArtwork | null>(null);
  const vaultAutoPickRef = useRef(vaultAutoPick);
  const topicArtworkDebounceRef = useRef<number | null>(null);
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

  useEffect(() => {
    audioAnalysisRef.current = audioAnalysis;
  }, [audioAnalysis]);

  useEffect(() => {
    artworkStudioRef.current = artworkStudio;
  }, [artworkStudio]);

  useEffect(() => {
    activeArtworkRef.current = activeArtwork;
  }, [activeArtwork]);

  useEffect(() => {
    activeVaultArtworkRef.current = activeVaultArtwork;
  }, [activeVaultArtwork]);

  const drawCurrentCanvasFrame = useCallback(
    (now: number = performance.now(), dt: number = 1 / 60) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const currentSettings = settingsRef.current;
      const targetW = currentSettings.aspectRatio === '16:9' ? 1280 : 720;
      const targetH = currentSettings.aspectRatio === '16:9' ? 720 : 1280;

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (isPreviewingOutroRef.current) {
        const outroElapsed =
          ((now - outroPreviewStartRef.current) / 1000) % OUTRO_DURATION_SEC;
        renderShivaOutroFrame(ctx, targetW, targetH, outroElapsed, OUTRO_DURATION_SEC);
        return;
      }

      const audioEngine = audioEngineRef.current;
      const visualizer = visualizerRef.current;
      visualizer.setArtworkStudio(artworkStudioRef.current, activeArtworkRef.current);
      visualizer.setVaultArtwork(activeVaultArtworkRef.current);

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

      if (isPreviewingIntroRef.current) {
        const introElapsed =
          ((now - introPreviewStartRef.current) / 1000) % INTRO_DURATION_SEC;
        renderShivaIntroOverlay(
          ctx,
          targetW,
          targetH,
          introElapsed,
          mainTopicRef.current || songBaseNameRef.current || currentSettings.trackTitle,
          INTRO_DURATION_SEC
        );
      } else if (
        enableIntroRef.current &&
        mode !== 'none' &&
        trackTime <= INTRO_DURATION_SEC
      ) {
        renderShivaIntroOverlay(
          ctx,
          targetW,
          targetH,
          trackTime,
          mainTopicRef.current || songBaseNameRef.current || currentSettings.trackTitle,
          INTRO_DURATION_SEC
        );
      }
    },
    []
  );

  useEffect(() => {
    drawCurrentCanvasFrame();
  }, [activeArtwork, activeVaultArtwork, artworkStudio, settings, drawCurrentCanvasFrame]);

  const applyActiveVaultArtwork = useCallback((next: LoadedVaultArtwork | null) => {
    const prev = activeVaultArtworkRef.current;
    activeVaultArtworkRef.current = next;
    setActiveVaultArtwork(next);
    visualizerRef.current?.setVaultArtwork(next);
    if (prev && prev.objectUrl !== next?.objectUrl) {
      URL.revokeObjectURL(prev.objectUrl);
    }
  }, []);

  const syncAutoVisuals = useCallback(
    async (_songName: string, targetSettings: StudioSettings, _salt: number) => {
      const genId = ++autoVisualsGenRef.current;
      if (manualEmblemRef.current) return;

      if (targetSettings.visualDna?.emblemLabel) {
        setAutoEmblemLabel(targetSettings.visualDna.emblemLabel);
      }

      try {
        const { image, label } = await generateAutoCenterLogo({
          presetId: targetSettings.presetId,
          palette: targetSettings.customPalette,
          motif: targetSettings.geometryMotif,
        });
        if (autoVisualsGenRef.current !== genId || manualEmblemRef.current) return;
        emblemImageRef.current = image;
        visualizerRef.current?.setEmblemImage(image, false);
        setAutoEmblemLabel(targetSettings.visualDna?.emblemLabel || label);
      } catch {
        // Fallback silently to procedural sacred mandala
      }
    },
    []
  );

  // Initialize engines + 60fps live preview loop
  useEffect(() => {
    const audioEngine = audioEngineRef.current;
    const visualizer = visualizerRef.current;
    artworkStudioRef.current = SHIVA_1200_ENGINE;
    visualizer.setArtworkStudio(SHIVA_1200_ENGINE, SHIVA_1200_ENGINE.catalog[0]);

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

    const savedArtworkStudio = getSavedArtworkStudio();
    if (savedArtworkStudio) {
      void loadShivaArtworkStudioFromHtml(savedArtworkStudio.htmlContent)
        .then(({ engine: studioEngine, destroy }) => {
          if (unmounted) {
            destroy();
            return;
          }
          artworkStudioDestroyRef.current?.();
          artworkStudioDestroyRef.current = destroy;
          artworkStudioRef.current = studioEngine;
          artworkStudioNameRef.current = savedArtworkStudio.fileName;
          setArtworkStudio(studioEngine);
          setArtworkStudioName(savedArtworkStudio.fileName);

          const picked = pickAndRecordUniqueArtwork(
            studioEngine,
            mainTopicRef.current || songBaseNameRef.current,
            detectedStyleRef.current
          );
          activeArtworkRef.current = picked;
          setActiveArtwork(picked);
          visualizer.setArtworkStudio(studioEngine, picked);
        })
        .catch(() => {
          clearSavedArtworkStudio();
        });
    }

    // Hydrate IndexedDB Shiva Art Vault stats and preview artwork
    void getVaultStats()
      .then(async (stats) => {
        if (unmounted) return;
        vaultStatsRef.current = stats;
        setVaultStats(stats);
        if (stats.totalCount > 0) {
          const picked = await pickLeastUsedVaultArtwork({ markUsed: false });
          if (unmounted) {
            if (picked) URL.revokeObjectURL(picked.objectUrl);
            return;
          }
          if (picked) {
            applyActiveVaultArtwork(picked);
          }
        }
      })
      .catch(() => {
        // Ignore IndexedDB hydration errors cleanly
      });

    audioEngine.setOnEnded(() => {
      setIsPlaying(false);
    });

    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastUiSync = 0;

    const tick = (now: number) => {
      const dt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;

      drawCurrentCanvasFrame(now, dt);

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
      if (topicArtworkDebounceRef.current !== null) {
        window.clearTimeout(topicArtworkDebounceRef.current);
      }
      assetPackDestroyRef.current?.();
      assetPackDestroyRef.current = null;
      artworkStudioDestroyRef.current?.();
      artworkStudioDestroyRef.current = null;
      customBgAssetsRef.current.forEach((asset) => {
        URL.revokeObjectURL(asset.url);
      });
      if (emblemUrlRef.current) {
        URL.revokeObjectURL(emblemUrlRef.current);
      }
      if (activeVaultArtworkRef.current) {
        URL.revokeObjectURL(activeVaultArtworkRef.current.objectUrl);
        activeVaultArtworkRef.current = null;
      }
      if (lastExportUrlRef.current) {
        URL.revokeObjectURL(lastExportUrlRef.current);
      }
      audioEngine.dispose();
    };
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]);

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
        customPalette: s.customPalette?.themeLabel ?? 'Mahakal Raudra Agni',
        visualDnaKey: s.visualDna?.dnaKey ?? null,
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
        enableCameraShake: Boolean(s.enableCameraShake),
        enableMandalaOverlay: Boolean(s.enableMandalaOverlay),
        enableExtraParticles: Boolean(s.enableExtraParticles),
        customBgs: customBgAssetsRef.current.map((a) => a.id).join(','),
        manualEmblem: manualEmblemRef.current ? emblemUrlRef.current : 'auto',
        assetPackName: assetPackNameRef.current ?? null,
        assetPackSelection: assetPackSelectionRef.current
          ? `${assetPackSelectionRef.current.emblemId}|${assetPackSelectionRef.current.backgroundId}|${assetPackSelectionRef.current.particleId}`
          : null,
        artworkStudioName: artworkStudioNameRef.current ?? null,
        activeArtworkId: activeArtworkRef.current?.id ?? null,
        vaultArtworkId: activeVaultArtworkRef.current?.meta.id ?? null,
        vaultBlendMode: activeVaultArtworkRef.current?.meta.blendMode ?? 'normal',
        enableIntro: enableIntroRef.current,
        enableOutro: enableOutroRef.current,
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

      let exportVaultSnapshot: LoadedVaultArtwork | null = null;
      try {
        setIsExporting(true);
        setExportProgress(1);

        const audioBuffer = await engine.getExportAudioBuffer(targetFile, abortController.signal);
        if (abortController.signal.aborted || exportJobIdRef.current !== jobId) {
          return;
        }

        const activeVaultId = activeVaultArtworkRef.current?.meta.id ?? null;
        if (activeVaultId) {
          try {
            exportVaultSnapshot = await loadVaultArtworkById(activeVaultId);
          } catch {
            exportVaultSnapshot = activeVaultArtworkRef.current;
          }
          if (abortController.signal.aborted || exportJobIdRef.current !== jobId) {
            return;
          }
        }

        const { blob, blobUrl, filename } = await exportVideoFast({
          audioBuffer,
          settings: targetSettings,
          customBgImages: customBgAssetsRef.current.map((a) => a.image),
          emblemImage: emblemImageRef.current,
          assetPack: assetPackRef.current,
          assetPackSelection: assetPackSelectionRef.current,
          artworkStudio: artworkStudioRef.current,
          activeArtwork: activeArtworkRef.current,
          vaultArtwork: exportVaultSnapshot,
          mainTopic: mainTopicRef.current || songBaseNameRef.current || targetSettings.trackTitle,
          enableIntro: enableIntroRef.current,
          enableOutro: enableOutroRef.current,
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
            showBanner('error', 'Render Cancelled');
          }
        } else {
          showBanner(
            'error',
            err instanceof Error ? err.message : 'Failed to generate video.'
          );
        }
      } finally {
        if (
          exportVaultSnapshot &&
          exportVaultSnapshot.objectUrl !== activeVaultArtworkRef.current?.objectUrl
        ) {
          URL.revokeObjectURL(exportVaultSnapshot.objectUrl);
        }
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

        audioAnalysisRef.current = analysis;
        const dnaResult = computeSongVisualDNA({
          topic: mainTopicRef.current || cleanTitle || baseName,
          filename: file.name,
          style: analysis.style,
          analysis,
          assetPack: assetPackRef.current,
          recordHistory: true,
        });

        const stylePreset = MOOD_PRESETS[analysis.presetId];

        const cleanAutoVisualizer =
          analysis.visualizerStyle === 'both' ? 'circular' : analysis.visualizerStyle;

        const nextSettings: StudioSettings = {
          ...settingsRef.current,
          ...songTheme,
          presetId: stylePreset.id,
          resolvedSceneId:
            settingsRef.current.sceneMode === 'auto'
              ? dnaResult.primarySceneId
              : settingsRef.current.sceneMode,
          customPalette: dnaResult.dna.palette,
          visualDna: dnaResult.dna,
          geometryMotif: stylePreset.defaultGeometry,
          bassPulseIntensity: stylePreset.defaultBassPulse,
          particleDensity: stylePreset.defaultParticleDensity,
          glowStrength: stylePreset.defaultGlowStrength,
          visualizerStyle: cleanAutoVisualizer,
          trackTitle: cleanTitle,
        };
        settingsRef.current = nextSettings;
        setSettings(nextSettings);
        setDetectedStyle(analysis.style);
        detectedStyleRef.current = analysis.style;
        setAudioAnalysis(analysis);
        setAutoEmblemLabel(dnaResult.dna.emblemLabel);
        setAutoSeoSignal((n) => n + 1);

        if (assetPackRef.current && assetPackAutoMatchRef.current && dnaResult.assetPackSelection) {
          assetPackSelectionRef.current = dnaResult.assetPackSelection;
          setAssetPackSelection(dnaResult.assetPackSelection);
          visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
        }

        if (artworkStudioRef.current && artworkAutoMatchRef.current) {
          const picked = pickAndRecordUniqueArtwork(
            artworkStudioRef.current,
            mainTopicRef.current || cleanTitle || baseName,
            analysis.style
          );
          activeArtworkRef.current = picked;
          setActiveArtwork(picked);
          visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
        }

        if (vaultStatsRef.current.totalCount > 0 && vaultAutoPickRef.current) {
          try {
            const nextVault = await pickLeastUsedVaultArtwork({
              excludeId: activeVaultArtworkRef.current?.meta.id ?? null,
              markUsed: true,
            });
            if (uploadSeqRef.current !== uploadSeq) {
              if (nextVault) URL.revokeObjectURL(nextVault.objectUrl);
              return;
            }
            if (nextVault) {
              applyActiveVaultArtwork(nextVault);
              const nextStats = await getVaultStats();
              if (uploadSeqRef.current === uploadSeq) {
                vaultStatsRef.current = nextStats;
                setVaultStats(nextStats);
              }
            }
          } catch {
            // Fall back gracefully if IndexedDB read fails
          }
        }

        await syncAutoVisuals(baseName, nextSettings, 0);
        if (uploadSeqRef.current !== uploadSeq) return;
        drawCurrentCanvasFrame();
      } catch (err) {
        if (uploadSeqRef.current !== uploadSeq) return;
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to load audio/video file.'
        );
      }
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner, syncAutoVisuals]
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
      audioAnalysisRef.current = analysis;
      const stylePreset = MOOD_PRESETS[analysis.presetId];

      const dnaResult = computeSongVisualDNA({
        topic: mainTopicRef.current || 'Mahakal Tandav Demo',
        filename: 'Mahakal Tandav Demo',
        style: analysis.style,
        analysis,
        assetPack: assetPackRef.current,
        recordHistory: true,
        forceSalt: themeSaltRef.current,
      });

      const cleanDemoVisualizer =
        analysis.visualizerStyle === 'both' ? 'circular' : analysis.visualizerStyle;

      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        ...demoTheme,
        presetId: stylePreset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? dnaResult.primarySceneId
            : settingsRef.current.sceneMode,
        customPalette: dnaResult.dna.palette,
        visualDna: dnaResult.dna,
        visualizerStyle: cleanDemoVisualizer,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setDetectedStyle(analysis.style);
      detectedStyleRef.current = analysis.style;
      setAudioAnalysis(analysis);
      setAutoEmblemLabel(dnaResult.dna.emblemLabel);
      setAutoSeoSignal((n) => n + 1);
      if (assetPackRef.current && assetPackAutoMatchRef.current && dnaResult.assetPackSelection) {
        assetPackSelectionRef.current = dnaResult.assetPackSelection;
        setAssetPackSelection(dnaResult.assetPackSelection);
        visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
      }
      if (artworkStudioRef.current && artworkAutoMatchRef.current) {
        const picked = pickAndRecordUniqueArtwork(
          artworkStudioRef.current,
          mainTopicRef.current || 'Mahakal Tandav Demo',
          analysis.style
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
      }
      if (vaultStatsRef.current.totalCount > 0 && vaultAutoPickRef.current) {
        try {
          const nextVault = await pickLeastUsedVaultArtwork({
            excludeId: activeVaultArtworkRef.current?.meta.id ?? null,
            markUsed: true,
          });
          if (uploadSeqRef.current !== uploadSeq) {
            if (nextVault) URL.revokeObjectURL(nextVault.objectUrl);
            return;
          }
          if (nextVault) {
            applyActiveVaultArtwork(nextVault);
            const nextStats = await getVaultStats();
            if (uploadSeqRef.current === uploadSeq) {
              vaultStatsRef.current = nextStats;
              setVaultStats(nextStats);
            }
          }
        } catch {
          // Ignore vault error during demo mode
        }
      }
      void syncAutoVisuals('Mahakal Tandav Demo', nextSettings, themeSaltRef.current);
      drawCurrentCanvasFrame();
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Could not start Web Audio synthesizer.'
      );
    }
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner, syncAutoVisuals]);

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
      applyActiveVaultArtwork(null);
      visualizerRef.current?.setCustomBackgroundImages(nextAssets.map((a) => a.image));
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner]
  );

  const handleRemoveCustomBackground = useCallback(
    (id: string) => {
      const target = customBgAssetsRef.current.find((a) => a.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      const nextAssets = customBgAssetsRef.current.filter((a) => a.id !== id);
      customBgAssetsRef.current = nextAssets;
      setCustomBgAssets(nextAssets);
      visualizerRef.current?.setCustomBackgroundImages(nextAssets.map((a) => a.image));
      drawCurrentCanvasFrame();
    },
    [drawCurrentCanvasFrame]
  );

  const handleClearCustomBackgrounds = useCallback(() => {
    customBgAssetsRef.current.forEach((a) => URL.revokeObjectURL(a.url));
    customBgAssetsRef.current = [];
    setCustomBgAssets([]);
    visualizerRef.current?.setCustomBackgroundImages([]);
    drawCurrentCanvasFrame();
  }, [drawCurrentCanvasFrame]);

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
        visualizer.setEmblemImage(img, true);
        setEmblemFileName(file.name);
        drawCurrentCanvasFrame();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        emblemUrlRef.current = null;
        showBanner('error', 'Failed to decode emblem image.');
      };
      img.src = url;
    },
    [drawCurrentCanvasFrame, showBanner]
  );

  const handleClearEmblem = useCallback(() => {
    manualEmblemRef.current = false;
    emblemImageRef.current = null;
    visualizerRef.current?.setEmblemImage(null, false);
    if (emblemUrlRef.current) {
      URL.revokeObjectURL(emblemUrlRef.current);
      emblemUrlRef.current = null;
    }
    setEmblemFileName(null);
    void syncAutoVisuals(songBaseNameRef.current, settingsRef.current, themeSaltRef.current);
    drawCurrentCanvasFrame();
  }, [drawCurrentCanvasFrame, syncAutoVisuals]);

  const handleSelectPreset = useCallback(
    (presetId: MoodPresetId) => {
      applyActiveVaultArtwork(null);
      setIsPreviewingOutro(false);
      isPreviewingOutroRef.current = false;

      const preset = MOOD_PRESETS[presetId];
      const existingDna = settingsRef.current.visualDna;
      const updatedDna: VisualDNA | null = existingDna
        ? {
            ...existingDna,
            mandalaFrame: MOTIF_TO_MANDALA[preset.defaultGeometry],
            visualizerGenreMode: 'vajra-bars',
            palette: {
              themeLabel: preset.name,
              primaryColor: preset.primaryColor,
              secondaryColor: preset.secondaryColor,
              accentColor: preset.accentColor,
              bgGradientTop: preset.bgGradientTop,
              bgGradientBottom: preset.bgGradientBottom,
            },
          }
        : null;
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId,
        customPalette: null,
        visualDna: updatedDna,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: preset.defaultVisualizer,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);

      const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
      const targetArchetype = PRESET_TO_ARCHETYPE[presetId];
      const matchedArt =
        studio === SHIVA_1200_ENGINE
          ? getSignatureArtworkForArchetype(targetArchetype)
          : studio.catalog.find((item) => item.archetype.id === targetArchetype) ||
            getSignatureArtworkForArchetype(targetArchetype);
      if (matchedArt) {
        activeArtworkRef.current = matchedArt;
        setActiveArtwork(matchedArt);
        visualizerRef.current?.setArtworkStudio(studio, matchedArt);
      }

      void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]
  );

  const handleShuffleSongTheme = useCallback(() => {
    applyActiveVaultArtwork(null);
    setIsPreviewingOutro(false);
    isPreviewingOutroRef.current = false;
    themeSaltRef.current += 1;
    const activeTitle = songBaseNameRef.current || settingsRef.current.trackTitle || 'Shiva Frequency';
    const nextTheme = generateThemeForSong(
      activeTitle,
      durationRef.current,
      themeSaltRef.current
    );
    const dnaResult = computeSongVisualDNA({
      topic: mainTopicRef.current || activeTitle,
      filename: audioFileNameRef.current || activeTitle,
      style: detectedStyleRef.current,
      analysis: audioAnalysisRef.current,
      assetPack: assetPackRef.current,
      recordHistory: true,
      forceSalt: themeSaltRef.current,
    });

    const nextSettings: StudioSettings = {
      ...settingsRef.current,
      ...nextTheme,
      resolvedSceneId:
        settingsRef.current.sceneMode === 'auto'
          ? dnaResult.primarySceneId
          : settingsRef.current.sceneMode,
      customPalette: dnaResult.dna.palette,
      visualDna: dnaResult.dna,
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    setAutoEmblemLabel(dnaResult.dna.emblemLabel);
    if (assetPackRef.current && dnaResult.assetPackSelection) {
      assetPackSelectionRef.current = dnaResult.assetPackSelection;
      setAssetPackSelection(dnaResult.assetPackSelection);
      visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
    }
    if (artworkStudioRef.current) {
      const picked = pickAndRecordUniqueArtwork(
        artworkStudioRef.current,
        mainTopicRef.current || activeTitle,
        detectedStyleRef.current
      );
      activeArtworkRef.current = picked;
      setActiveArtwork(picked);
      visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
    }
    void syncAutoVisuals(activeTitle, nextSettings, themeSaltRef.current);
    drawCurrentCanvasFrame();
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<StudioSettings>) => {
      let nextVisualDna = settingsRef.current.visualDna ?? null;
      if (nextVisualDna && (patch.geometryMotif !== undefined || patch.visualizerStyle !== undefined)) {
        nextVisualDna = {
          ...nextVisualDna,
          ...(patch.geometryMotif !== undefined
            ? { mandalaFrame: MOTIF_TO_MANDALA[patch.geometryMotif] }
            : {}),
          ...(patch.visualizerStyle !== undefined
            ? { visualizerGenreMode: 'vajra-bars' as const }
            : {}),
        };
      }
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        ...patch,
        ...(nextVisualDna !== (settingsRef.current.visualDna ?? null)
          ? { visualDna: nextVisualDna }
          : {}),
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);

      if (patch.geometryMotif !== undefined) {
        applyActiveVaultArtwork(null);
        const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
        const motifArch = MOTIF_TO_ARCHETYPE[patch.geometryMotif];
        const matchedArt =
          studio === SHIVA_1200_ENGINE
            ? getSignatureArtworkForArchetype(motifArch)
            : studio.catalog.find((item) => item.archetype.id === motifArch) ||
              getSignatureArtworkForArchetype(motifArch);
        if (matchedArt) {
          activeArtworkRef.current = matchedArt;
          setActiveArtwork(matchedArt);
          visualizerRef.current?.setArtworkStudio(studio, matchedArt);
        }
      }

      if (patch.aspectRatio !== undefined || patch.geometryMotif !== undefined) {
        void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
      }
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]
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
      const dnaResult = computeSongVisualDNA({
        topic: mainTopicRef.current || songBaseNameRef.current,
        filename: audioFileNameRef.current || songBaseNameRef.current,
        style,
        analysis: audioAnalysisRef.current,
        assetPack: assetPackRef.current,
        recordHistory: false,
        forceSalt: themeSaltRef.current,
      });
      const cleanStyleViz =
        mapped.visualizerStyle === 'both' ? 'circular' : mapped.visualizerStyle;

      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId: preset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? dnaResult.primarySceneId
            : settingsRef.current.sceneMode,
        customPalette: dnaResult.dna.palette,
        visualDna: dnaResult.dna,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: cleanStyleViz,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setAutoEmblemLabel(dnaResult.dna.emblemLabel);
      if (assetPackRef.current && assetPackAutoMatchRef.current && dnaResult.assetPackSelection) {
        assetPackSelectionRef.current = dnaResult.assetPackSelection;
        setAssetPackSelection(dnaResult.assetPackSelection);
        visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
      }
      if (artworkStudioRef.current && artworkAutoMatchRef.current) {
        applyActiveVaultArtwork(null);
        const picked = pickAndRecordUniqueArtwork(
          artworkStudioRef.current,
          mainTopicRef.current || songBaseNameRef.current,
          style
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
      }
      void syncAutoVisuals(songBaseNameRef.current, nextSettings, themeSaltRef.current);
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]
  );

  const handleMainTopicChange = useCallback((topic: string) => {
    mainTopicRef.current = topic;
    const dnaResult = computeSongVisualDNA({
      topic: topic || songBaseNameRef.current,
      filename: audioFileNameRef.current || songBaseNameRef.current,
      style: detectedStyleRef.current,
      analysis: audioAnalysisRef.current,
      assetPack: assetPackRef.current,
      recordHistory: false,
      forceSalt: themeSaltRef.current,
    });
    const nextSettings: StudioSettings = {
      ...settingsRef.current,
      resolvedSceneId:
        settingsRef.current.sceneMode === 'auto'
          ? dnaResult.primarySceneId
          : settingsRef.current.sceneMode,
      customPalette: dnaResult.dna.palette,
      visualDna: dnaResult.dna,
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    setAutoEmblemLabel(dnaResult.dna.emblemLabel);
    if (assetPackRef.current && assetPackAutoMatchRef.current && dnaResult.assetPackSelection) {
      assetPackSelectionRef.current = dnaResult.assetPackSelection;
      setAssetPackSelection(dnaResult.assetPackSelection);
      visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
    }

    if (topicArtworkDebounceRef.current !== null) {
      window.clearTimeout(topicArtworkDebounceRef.current);
      topicArtworkDebounceRef.current = null;
    }
    if (artworkStudioRef.current && artworkAutoMatchRef.current) {
      topicArtworkDebounceRef.current = window.setTimeout(() => {
        topicArtworkDebounceRef.current = null;
        if (!artworkStudioRef.current || !artworkAutoMatchRef.current) return;
        const picked = pickAndRecordUniqueArtwork(
          artworkStudioRef.current,
          topic || songBaseNameRef.current,
          detectedStyleRef.current
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
      }, 420);
    }
  }, []);

  const handleLoadAssetPackHtml = useCallback(
    async (file: File) => {
      try {
        setStatusBanner(null);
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

  const handleLoadArtworkStudioHtml = useCallback(
    async (file: File) => {
      try {
        setStatusBanner(null);
        const htmlContent = await file.text();
        const { engine: studioEngine, destroy } =
          await loadShivaArtworkStudioFromHtml(htmlContent);
        artworkStudioDestroyRef.current?.();
        artworkStudioDestroyRef.current = destroy;
        artworkStudioRef.current = studioEngine;
        artworkStudioNameRef.current = file.name;
        saveArtworkStudioToStorage(htmlContent, file.name);

        setArtworkStudio(studioEngine);
        setArtworkStudioName(file.name);
        artworkAutoMatchRef.current = true;
        setArtworkAutoMatch(true);

        const picked = pickAndRecordUniqueArtwork(
          studioEngine,
          mainTopicRef.current || songBaseNameRef.current,
          detectedStyleRef.current
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(studioEngine, picked);
        showBanner(
          'success',
          `Loaded ${file.name} (${studioEngine.totalArtworks.toLocaleString()} Shiva artworks)`
        );
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error
            ? err.message
            : 'Failed to load Shiva 1,200 Artworks HTML.'
        );
      }
    },
    [showBanner]
  );

  const handleClearArtworkStudio = useCallback(() => {
    artworkStudioDestroyRef.current?.();
    artworkStudioDestroyRef.current = null;
    artworkStudioRef.current = null;
    artworkStudioNameRef.current = null;
    activeArtworkRef.current = null;
    clearSavedArtworkStudio();
    setArtworkStudio(null);
    setArtworkStudioName(null);
    setActiveArtwork(null);
    visualizerRef.current?.setArtworkStudio(null, null);
    showBanner('success', 'Unloaded Shiva 1,200 Artworks Studio');
  }, [showBanner]);

  const handleSelectArtworkItem = useCallback(
    (artwork: ShivaArtworkItem) => {
      applyActiveVaultArtwork(null);
      setIsPreviewingOutro(false);
      isPreviewingOutroRef.current = false;
      artworkAutoMatchRef.current = false;
      setArtworkAutoMatch(false);
      activeArtworkRef.current = artwork;
      setActiveArtwork(artwork);
      visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, artwork);
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame]
  );

  const handleToggleArtworkAutoMatch = useCallback(
    (enabled: boolean) => {
      artworkAutoMatchRef.current = enabled;
      setArtworkAutoMatch(enabled);
      if (enabled && artworkStudioRef.current) {
        applyActiveVaultArtwork(null);
        setIsPreviewingOutro(false);
        isPreviewingOutroRef.current = false;
        const picked = pickAndRecordUniqueArtwork(
          artworkStudioRef.current,
          mainTopicRef.current || songBaseNameRef.current,
          detectedStyleRef.current
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
        drawCurrentCanvasFrame();
      }
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame]
  );

  const handlePickUniqueArtwork = useCallback(() => {
    applyActiveVaultArtwork(null);
    setIsPreviewingOutro(false);
    isPreviewingOutroRef.current = false;
    artworkAutoMatchRef.current = false;
    setArtworkAutoMatch(false);
    const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
    const picked = pickAndRecordUniqueArtwork(
      studio,
      mainTopicRef.current || songBaseNameRef.current,
      detectedStyleRef.current
    );
    activeArtworkRef.current = picked;
    setActiveArtwork(picked);
    visualizerRef.current?.setArtworkStudio(studio, picked);
    drawCurrentCanvasFrame();
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame]);

  const handlePrev1200Artwork = useCallback(() => {
    applyActiveVaultArtwork(null);
    setIsPreviewingOutro(false);
    isPreviewingOutroRef.current = false;
    artworkAutoMatchRef.current = false;
    setArtworkAutoMatch(false);
    const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
    const curIndex = activeArtworkRef.current ? activeArtworkRef.current.index - 1 : 0;
    const nextIdx = (curIndex - 1 + studio.catalog.length) % studio.catalog.length;
    const picked = studio.getArtworkByIndex(nextIdx);
    activeArtworkRef.current = picked;
    setActiveArtwork(picked);
    visualizerRef.current?.setArtworkStudio(studio, picked);
    drawCurrentCanvasFrame();
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame]);

  const handleNext1200Artwork = useCallback(() => {
    applyActiveVaultArtwork(null);
    setIsPreviewingOutro(false);
    isPreviewingOutroRef.current = false;
    artworkAutoMatchRef.current = false;
    setArtworkAutoMatch(false);
    const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
    const curIndex = activeArtworkRef.current ? activeArtworkRef.current.index - 1 : 0;
    const nextIdx = (curIndex + 1) % studio.catalog.length;
    const picked = studio.getArtworkByIndex(nextIdx);
    activeArtworkRef.current = picked;
    setActiveArtwork(picked);
    visualizerRef.current?.setArtworkStudio(studio, picked);
    drawCurrentCanvasFrame();
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame]);

  const handleSelectArchetype1200 = useCallback(
    (archetypeId: string) => {
      applyActiveVaultArtwork(null);
      setIsPreviewingOutro(false);
      isPreviewingOutroRef.current = false;
      artworkAutoMatchRef.current = false;
      setArtworkAutoMatch(false);
      const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
      const found =
        studio === SHIVA_1200_ENGINE
          ? getSignatureArtworkForArchetype(archetypeId)
          : studio.catalog.find((item) => item.archetype.id === archetypeId) ||
            getSignatureArtworkForArchetype(archetypeId);
      if (found) {
        activeArtworkRef.current = found;
        setActiveArtwork(found);
        visualizerRef.current?.setArtworkStudio(studio, found);
        drawCurrentCanvasFrame();
      }
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame]
  );

  const handleToggleEnableIntro = useCallback(() => {
    setEnableIntro((prev) => {
      const next = !prev;
      enableIntroRef.current = next;
      return next;
    });
  }, []);

  const handleToggleEnableOutro = useCallback(() => {
    setEnableOutro((prev) => {
      const next = !prev;
      enableOutroRef.current = next;
      return next;
    });
  }, []);

  const handleTogglePreviewIntro = useCallback(() => {
    setIsPreviewingIntro((prev) => {
      const next = !prev;
      isPreviewingIntroRef.current = next;
      if (next) {
        introPreviewStartRef.current = performance.now();
        setIsPreviewingOutro(false);
        isPreviewingOutroRef.current = false;
      }
      return next;
    });
    drawCurrentCanvasFrame();
  }, [drawCurrentCanvasFrame]);

  const handleTogglePreviewOutro = useCallback(() => {
    setIsPreviewingOutro((prev) => {
      const next = !prev;
      isPreviewingOutroRef.current = next;
      if (next) {
        outroPreviewStartRef.current = performance.now();
        setIsPreviewingIntro(false);
        isPreviewingIntroRef.current = false;
      }
      return next;
    });
    drawCurrentCanvasFrame();
  }, [drawCurrentCanvasFrame]);

  const handleShuffleThumbnailDesign = useCallback(() => {
    handleShuffleSongTheme();
  }, [handleShuffleSongTheme]);

  const handleUploadVaultImages = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      setVaultUploadProgress({ processed: 0, total: list.length });
      try {
        const { addedCount, stats } = await addImagesToVault(list, (processed, total) => {
          setVaultUploadProgress({ processed, total });
        });
        vaultStatsRef.current = stats;
        setVaultStats(stats);

        if (addedCount === 0) {
          showBanner('error', 'No valid JPG, PNG, or WebP images found to add to vault.');
          return;
        }

        const picked = await pickLeastUsedVaultArtwork({ markUsed: false });
        if (picked) {
          applyActiveVaultArtwork(picked);
          drawCurrentCanvasFrame();
        }

        showBanner(
          'success',
          `Added ${addedCount} Shiva artwork${addedCount > 1 ? 's' : ''} to Vault (${stats.totalCount} Total · ${stats.unusedCount} Unused)`
        );
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Failed to store artworks in IndexedDB vault.'
        );
      } finally {
        setVaultUploadProgress(null);
      }
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner]
  );

  const handleShuffleVaultArtwork = useCallback(async () => {
    try {
      const picked = await pickLeastUsedVaultArtwork({
        excludeId: activeVaultArtworkRef.current?.meta.id ?? null,
        markUsed: false,
      });
      if (picked) {
        applyActiveVaultArtwork(picked);
        drawCurrentCanvasFrame();
      }
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Unable to load another artwork from Vault.'
      );
    }
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner]);

  const handleClearArtVault = useCallback(async () => {
    try {
      await clearArtVault();
      applyActiveVaultArtwork(null);
      const emptyStats = { totalCount: 0, unusedCount: 0 };
      vaultStatsRef.current = emptyStats;
      setVaultStats(emptyStats);
      drawCurrentCanvasFrame();
      showBanner('success', 'Cleared Shiva Art Vault');
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Failed to clear Shiva Art Vault.'
      );
    }
  }, [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner]);

  const handleToggleVaultAutoPick = useCallback((enabled: boolean) => {
    vaultAutoPickRef.current = enabled;
    setVaultAutoPick(enabled);
    try {
      localStorage.setItem(VAULT_AUTO_PICK_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleToggleVaultBlendMode = useCallback(
    async (id: string, blendMode: 'normal' | 'screen') => {
      try {
        const updatedMeta = await updateVaultArtworkBlendMode(id, blendMode);
        const cur = activeVaultArtworkRef.current;
        if (cur && cur.meta.id === id) {
          const nextLoaded: LoadedVaultArtwork = {
            ...cur,
            meta: updatedMeta ?? {
              ...cur.meta,
              blendMode,
              hasDarkBg: blendMode === 'screen',
            },
          };
          activeVaultArtworkRef.current = nextLoaded;
          setActiveVaultArtwork(nextLoaded);
          visualizerRef.current?.setVaultArtwork(nextLoaded);
          drawCurrentCanvasFrame();
        }
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Failed to update artwork blend mode.'
        );
      }
    },
    [drawCurrentCanvasFrame, showBanner]
  );

  const handleSelectSceneMode = useCallback(
    (mode: DivineSceneMode) => {
      applyActiveVaultArtwork(null);
      setIsPreviewingOutro(false);
      isPreviewingOutroRef.current = false;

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

      const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
      const sceneArch = SCENE_TO_ARCHETYPE[resolvedSceneId];
      if (sceneArch) {
        const matchedArt =
          studio === SHIVA_1200_ENGINE
            ? getSignatureArtworkForArchetype(sceneArch)
            : studio.catalog.find((item) => item.archetype.id === sceneArch) ||
              getSignatureArtworkForArchetype(sceneArch);
        if (matchedArt) {
          activeArtworkRef.current = matchedArt;
          setActiveArtwork(matchedArt);
          visualizerRef.current?.setArtworkStudio(studio, matchedArt);
        }
      }
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame]
  );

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
      const dnaResult = computeSongVisualDNA({
        topic: mainTopicRef.current || setup.trackTitle,
        filename: audioFileNameRef.current || setup.trackTitle,
        style: activeStyle,
        analysis: audioAnalysisRef.current,
        assetPack: assetPackRef.current,
        recordHistory: false,
        forceSalt: themeSaltRef.current,
      });
      const cleanAiViz =
        setup.visualizerStyle === 'both' ? 'circular' : setup.visualizerStyle;
      const nextSettings: StudioSettings = {
        ...settingsRef.current,
        presetId: preset.id,
        resolvedSceneId:
          settingsRef.current.sceneMode === 'auto'
            ? dnaResult.primarySceneId
            : settingsRef.current.sceneMode,
        customPalette: dnaResult.dna.palette,
        visualDna: dnaResult.dna,
        geometryMotif: preset.defaultGeometry,
        bassPulseIntensity: preset.defaultBassPulse,
        particleDensity: preset.defaultParticleDensity,
        glowStrength: preset.defaultGlowStrength,
        visualizerStyle: cleanAiViz,
        trackTitle: setup.trackTitle,
      };
      songBaseNameRef.current = setup.trackTitle;
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      setAutoEmblemLabel(dnaResult.dna.emblemLabel);
      if (assetPackRef.current && assetPackAutoMatchRef.current && dnaResult.assetPackSelection) {
        assetPackSelectionRef.current = dnaResult.assetPackSelection;
        setAssetPackSelection(dnaResult.assetPackSelection);
        visualizerRef.current?.setAssetPack(assetPackRef.current, dnaResult.assetPackSelection);
      }
      if (artworkStudioRef.current && artworkAutoMatchRef.current) {
        applyActiveVaultArtwork(null);
        const picked = pickAndRecordUniqueArtwork(
          artworkStudioRef.current,
          mainTopicRef.current || setup.trackTitle,
          activeStyle
        );
        activeArtworkRef.current = picked;
        setActiveArtwork(picked);
        visualizerRef.current?.setArtworkStudio(artworkStudioRef.current, picked);
      }
      void syncAutoVisuals(setup.trackTitle, nextSettings, themeSaltRef.current);
      drawCurrentCanvasFrame();
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, syncAutoVisuals]
  );

  const handleBuildBatchQueueItems = useCallback(
    async (files: File[], existingItems: BatchQueueItem[]): Promise<BatchQueueItem[]> => {
      const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
      const baseSettings = settingsRef.current;

      let sortedVaultIds: string[] = [];
      try {
        const allMeta = await getAllVaultMetadata();
        if (allMeta.length > 0) {
          const usedInQueue = new Set(
            existingItems.map((it) => it.vaultArtworkId).filter(Boolean) as string[]
          );
          const sorted = [...allMeta].sort((a, b) => {
            const uDiff = (a.usedCount ?? 0) - (b.usedCount ?? 0);
            if (uDiff !== 0) return uDiff;
            return (a.lastUsedAt ?? 0) - (b.lastUsedAt ?? 0);
          });
          const unusedFirst = sorted.filter((m) => !usedInQueue.has(m.id));
          const remainder = sorted.filter((m) => usedInQueue.has(m.id));
          sortedVaultIds = [...unusedFirst, ...remainder].map((m) => m.id);
        }
      } catch {
        sortedVaultIds = [];
      }

      return files.map((file, idx) => {
        const cleanTopic =
          cleanSongFilename(file.name) ||
          file.name.replace(/\.[^/.]+$/, '') ||
          `Shiva Frequency ${existingItems.length + idx + 1}`;
        const initialAnalysis = detectStyleFromFilenameFallback(file.name);
        const dnaResult = computeSongVisualDNA({
          topic: cleanTopic,
          filename: file.name,
          style: initialAnalysis.style,
          analysis: initialAnalysis,
          assetPack: assetPackRef.current,
          recordHistory: true,
        });

        const stylePreset = MOOD_PRESETS[initialAnalysis.presetId] ?? MOOD_PRESETS['tandav-fire'];
        const cleanViz =
          initialAnalysis.visualizerStyle === 'both'
            ? 'circular'
            : initialAnalysis.visualizerStyle;

        const pickedArtwork = pickAndRecordUniqueArtwork(
          studio,
          cleanTopic,
          initialAnalysis.style
        );
        const vaultArtworkId =
          sortedVaultIds.length > 0 && vaultAutoPickRef.current
            ? sortedVaultIds[idx % sortedVaultIds.length]
            : null;

        const itemVisualSettings: StudioSettings = {
          ...baseSettings,
          presetId: stylePreset.id,
          sceneMode: 'auto',
          resolvedSceneId: dnaResult.primarySceneId,
          customPalette: dnaResult.dna.palette,
          visualDna: dnaResult.dna,
          geometryMotif: stylePreset.defaultGeometry,
          bassPulseIntensity: stylePreset.defaultBassPulse,
          particleDensity: stylePreset.defaultParticleDensity,
          glowStrength: stylePreset.defaultGlowStrength,
          visualizerStyle: cleanViz,
          trackTitle: cleanTopic.toUpperCase().slice(0, 48),
          enableGodRays: false,
          enableWarpTunnel: false,
          enableChromaticDrop: false,
          enableReactiveFrame: false,
          enableCameraShake: false,
          enableMandalaOverlay: false,
          enableExtraParticles: false,
        };

        const defaultYtTitle = buildLiveYouTubeTitle(cleanTopic, initialAnalysis.style);

        return {
          id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          fileName: file.name,
          fileSizeBytes: file.size,
          mainTopic: cleanTopic,
          detectedStyle: initialAnalysis.style,
          artworkId: pickedArtwork?.id ?? null,
          vaultArtworkId,
          visualSettings: itemVisualSettings,
          assetPackSelection: dnaResult.assetPackSelection ?? null,
          scheduledAt: Date.now(),
          status: 'pending',
          progress: 0,
          renderedVideoBlob: null,
          thumbnailBlob: null,
          seo: {
            title: defaultYtTitle,
            description: buildMasterDescription(defaultYtTitle),
            tags: [...SHIVA_MASTER_TAGS],
          },
        };
      });
    },
    []
  );

  const handleActivateBatchItem = useCallback(
    async (item: BatchQueueItem) => {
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

        // Resume Web Audio immediately within user gesture stack
        void engine.resumeContext().catch(() => {});

        // Immediately restore this song's visual settings, style, asset pack, and artwork
        songBaseNameRef.current = item.mainTopic;
        mainTopicRef.current = item.mainTopic;
        settingsRef.current = item.visualSettings;
        setSettings(item.visualSettings);
        setDetectedStyle(item.detectedStyle);
        detectedStyleRef.current = item.detectedStyle;
        setAutoEmblemLabel(item.visualSettings.visualDna?.emblemLabel ?? null);

        if (assetPackRef.current && item.assetPackSelection) {
          assetPackSelectionRef.current = item.assetPackSelection;
          setAssetPackSelection(item.assetPackSelection);
          visualizerRef.current?.setAssetPack(assetPackRef.current, item.assetPackSelection);
        }

        const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
        if (item.artworkId) {
          const foundArt =
            studio.catalog.find((a) => a.id === item.artworkId) || studio.catalog[0];
          if (foundArt) {
            activeArtworkRef.current = foundArt;
            setActiveArtwork(foundArt);
            visualizerRef.current?.setArtworkStudio(studio, foundArt);
          }
        }

        if (item.vaultArtworkId) {
          try {
            const loadedVault = await loadVaultArtworkById(item.vaultArtworkId);
            if (uploadSeqRef.current !== uploadSeq) {
              if (loadedVault) URL.revokeObjectURL(loadedVault.objectUrl);
              return;
            }
            applyActiveVaultArtwork(loadedVault);
          } catch {
            applyActiveVaultArtwork(null);
          }
        } else {
          applyActiveVaultArtwork(null);
        }

        void syncAutoVisuals(item.mainTopic, item.visualSettings, 0);
        drawCurrentCanvasFrame();

        // Load audio track into main player
        const { duration: dur } = await engine.loadFile(item.file);
        if (uploadSeqRef.current !== uploadSeq) return;

        durationRef.current = dur;
        setAudioFileName(item.file.name);
        setIsDemoMode(false);
        setDuration(dur);
        setCurrentTime(0);

        try {
          await engine.play();
          if (uploadSeqRef.current !== uploadSeq) return;
          setIsPlaying(engine.isPlaying());
        } catch {
          if (uploadSeqRef.current !== uploadSeq) return;
          setIsPlaying(false);
        }

        drawCurrentCanvasFrame();
      } catch (err) {
        if (uploadSeqRef.current !== uploadSeq) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Unable to load queued audio track.'
        );
      }
    },
    [applyActiveVaultArtwork, drawCurrentCanvasFrame, showBanner, syncAutoVisuals]
  );

  const handleBatchRenderOnlyItem = useCallback(
    async (options: {
      item: BatchQueueItem;
      userApiKey?: string;
      signal: AbortSignal;
      onProgress: (percent: number, stageLabel?: string) => void;
    }): Promise<BatchPreparedItemResult> => {
      const { item, userApiKey, signal, onProgress } = options;
      const engine = audioEngineRef.current;
      if (!engine) {
        throw new Error('Audio engine is not initialized.');
      }
      if (signal.aborted) {
        throw new Error('Render stopped.');
      }

      const cleanTopic =
        item.mainTopic.trim() ||
        cleanSongFilename(item.file.name) ||
        item.file.name.replace(/\.[^/.]+$/, '') ||
        'Mahakal Frequency';

      onProgress(2, 'Decoding audio...');
      const audioBuffer = await engine.getExportAudioBuffer(item.file, signal);
      if (signal.aborted) {
        throw new Error('Render stopped.');
      }

      const studio = artworkStudioRef.current || SHIVA_1200_ENGINE;
      const itemArtwork =
        (item.artworkId
          ? studio.catalog.find((a) => a.id === item.artworkId)
          : null) ||
        activeArtworkRef.current ||
        studio.catalog[0];

      let vaultSnapshot: LoadedVaultArtwork | null = null;
      if (item.vaultArtworkId) {
        try {
          vaultSnapshot = await loadVaultArtworkById(item.vaultArtworkId);
          if (signal.aborted) {
            if (vaultSnapshot) URL.revokeObjectURL(vaultSnapshot.objectUrl);
            throw new Error('Render stopped.');
          }
        } catch (err) {
          if (err instanceof Error && err.message === 'Render stopped.') throw err;
          vaultSnapshot = null;
        }
      }

      try {
        const itemSettings: StudioSettings = {
          ...item.visualSettings,
          trackTitle: cleanTopic.toUpperCase().slice(0, 48),
        };

        let seoTitle = item.seo?.title?.trim() || buildLiveYouTubeTitle(cleanTopic, item.detectedStyle);
        let seoDescription = item.seo?.description?.trim() || buildMasterDescription(seoTitle);
        let seoTags =
          item.seo?.tags && item.seo.tags.length > 0 ? item.seo.tags : [...SHIVA_MASTER_TAGS];

        onProgress(6, 'Generating SEO & 1280×720 thumbnail...');
        try {
          const aiSeo = await generateProYouTubeSeo({
            topic: cleanTopic,
            style: item.detectedStyle,
            userApiKey,
          });
          if (aiSeo.youtubeTitle?.trim()) seoTitle = aiSeo.youtubeTitle.trim();
          if (aiSeo.youtubeDescription?.trim()) seoDescription = aiSeo.youtubeDescription.trim();
          if (aiSeo.youtubeTags && aiSeo.youtubeTags.length > 0) {
            seoTags = aiSeo.youtubeTags;
          }
        } catch {
          // Keep existing/master SEO if offline or API key omitted
        }

        if (signal.aborted) {
          throw new Error('Render stopped.');
        }

        const thumbResult = await generateShivaThumbnail({
          mainTopic: cleanTopic,
          detectedStyle: item.detectedStyle,
          assetSelection: item.assetPackSelection ?? assetPackSelectionRef.current,
          assetPack: assetPackRef.current,
          artworkStudio: studio,
          activeArtwork: itemArtwork,
          vaultArtwork: vaultSnapshot,
          customBgImage: customBgAssetsRef.current[0]?.image ?? null,
          resolvedSceneId: itemSettings.resolvedSceneId,
          presetId: itemSettings.presetId,
          visualDna: itemSettings.visualDna,
        });

        if (signal.aborted) {
          throw new Error('Render stopped.');
        }

        onProgress(10, 'Rendering video...');
        const exported = await exportVideoFast({
          audioBuffer,
          settings: itemSettings,
          customBgImages: customBgAssetsRef.current.map((a) => a.image),
          emblemImage: emblemImageRef.current,
          assetPack: assetPackRef.current,
          assetPackSelection: item.assetPackSelection ?? assetPackSelectionRef.current,
          artworkStudio: studio,
          activeArtwork: itemArtwork,
          vaultArtwork: vaultSnapshot,
          mainTopic: cleanTopic,
          enableIntro: enableIntroRef.current,
          enableOutro: enableOutroRef.current,
          onProgress: (pct) => {
            const scaled = Math.min(99, Math.max(10, Math.round(10 + pct * 0.9)));
            onProgress(scaled, `Rendering ${pct}%`);
          },
          signal,
        });

        // Release temporary URL immediately since batch item retains the Blob directly
        URL.revokeObjectURL(exported.blobUrl);

        return {
          videoBlob: exported.blob,
          filename: exported.filename,
          thumbnailBlob: thumbResult.blob,
          thumbnailPreviewUrl: thumbResult.dataUrl,
          seo: {
            title: seoTitle,
            description: seoDescription,
            tags: seoTags,
          },
        };
      } finally {
        if (
          vaultSnapshot &&
          vaultSnapshot.objectUrl !== activeVaultArtworkRef.current?.objectUrl
        ) {
          URL.revokeObjectURL(vaultSnapshot.objectUrl);
        }
      }
    },
    []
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
        void htmlFile.text().then((content) => {
          if (
            content.includes('shiva-1200-artworks-engine') ||
            content.includes('SHIVA_ARTWORK_STUDIO')
          ) {
            void handleLoadArtworkStudioHtml(htmlFile);
          } else {
            void handleLoadAssetPackHtml(htmlFile);
          }
        });
        return;
      }

      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        void handleAddCustomBackgrounds(imageFiles);
        return;
      }

      void handleAudioUpload(files[0]);
    },
    [
      handleAddCustomBackgrounds,
      handleAudioUpload,
      handleLoadArtworkStudioHtml,
      handleLoadAssetPackHtml,
    ]
  );

  const hasAudio = Boolean(audioFileName) || isDemoMode;
  const activePreset = MOOD_PRESETS[settings.presetId] || MOOD_PRESETS['tandav-fire'];
  const activeThemeLabel =
    settings.customPalette?.themeLabel ??
    activeArtwork?.title ??
    activePreset?.name ??
    'Mahakal Raudra Agni';
  const isFastHd = settings.exportQuality !== 'full-hd';
  const resolutionLabel =
    settings.aspectRatio === '16:9'
      ? isFastHd
        ? '1280×720'
        : '1920×1080'
      : isFastHd
        ? '720×1280'
        : '1080×1920';

  const desktopGridClass =
    sidebarOpen && rightPanelOpen
      ? 'lg:grid-cols-[296px_minmax(0,1fr)_320px] xl:grid-cols-[316px_minmax(0,1fr)_355px]'
      : sidebarOpen
        ? 'lg:grid-cols-[296px_minmax(0,1fr)] xl:grid-cols-[316px_minmax(0,1fr)]'
        : rightPanelOpen
          ? 'lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_355px]'
          : 'lg:grid-cols-[minmax(0,1fr)]';

  const centerColClass = sidebarOpen ? 'lg:col-start-2' : 'lg:col-start-1';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#07090F] text-slate-100 flex flex-col lg:h-screen lg:overflow-hidden">
      {/* Top Studio Bar */}
      <header className="h-14 shrink-0 w-full max-w-full border-b border-white/10 bg-[#0A0E18]/95 backdrop-blur-md px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">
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

      {/* Main Studio Workspace (Sticky Top Canvas + Scrollable Below Controls on Mobile, 3-Column Grid on Desktop) */}
      <div
        className={`flex-1 w-full max-w-full flex flex-col lg:grid lg:grid-rows-[minmax(0,1fr)_auto] lg:min-h-0 lg:overflow-hidden ${desktopGridClass}`}
        onDragOver={handleStageDragOver}
        onDragLeave={handleStageDragLeave}
        onDrop={handleStageDrop}
      >
        {/* 1. Sticky Top Animation Screen */}
        <section
          className={`order-1 lg:order-none ${centerColClass} lg:row-start-1 sticky top-0 z-30 lg:static w-full max-w-full bg-[#07080f]/95 backdrop-blur-md border-b border-white/10 lg:border-b-0 h-[33vh] min-h-[188px] max-h-[280px] sm:h-[40vh] sm:max-h-[340px] lg:h-full lg:max-h-none p-2 sm:p-4 lg:p-6 flex items-center justify-center relative overflow-hidden`}
        >
          {/* Status Toast Banner */}
          {statusBanner && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-md w-[90%]">
              <div
                className={`px-3.5 py-2 rounded-lg border backdrop-blur-md shadow-xl flex items-center gap-2 text-xs font-medium ${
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
                <span className="flex-1 truncate">{statusBanner.message}</span>
              </div>
            </div>
          )}

          <div className="relative w-full h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={settings.aspectRatio === '16:9' ? 1280 : 720}
              height={settings.aspectRatio === '16:9' ? 720 : 1280}
              className={`max-w-full max-h-full w-auto h-auto rounded-xl border shadow-[0_0_50px_rgba(0,0,0,0.85)] bg-[#07090F] block transition-colors ${
                isDraggingFile ? 'border-[#00F0FF]' : 'border-white/10'
              }`}
            />
          </div>
        </section>

        {/* 2. Below-Canvas Controls (Upload / Drop MP4 + Start Render Video + Artwork Switcher + TransportBar) */}
        <section
          className={`order-2 lg:order-none ${centerColClass} lg:row-start-2 w-full max-w-full bg-[#060911] flex flex-col`}
        >
          {/* Upload / Drop MP4 & Manual Render Strip Below Animation Screen */}
          <div
            className={`w-full max-w-full px-3 sm:px-4 py-2.5 border-b transition-colors flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDraggingFile
                ? 'bg-[#00F0FF]/10 border-[#00F0FF]/50'
                : 'bg-[#090D18] border-white/10'
            }`}
          >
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

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (audioInputQuickRef.current) {
                    audioInputQuickRef.current.value = '';
                  }
                  audioInputQuickRef.current?.click();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00F0FF] hover:bg-[#52F6FF] text-[11px] sm:text-xs font-semibold text-[#04070E] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Upload / Drop MP4 or Audio</span>
              </button>

              <button
                type="button"
                onClick={() => void handlePlayDemoBeat()}
                className="px-3 py-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] text-[11px] sm:text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>Play Demo Tandav Beat</span>
              </button>

              {hasAudio && (
                <span className="text-[11px] text-slate-300 truncate max-w-[200px] sm:max-w-[260px]">
                  {audioFileName || 'Demo Tandav Beat'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isExporting ? (
                <>
                  <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#091221] border border-[#00F0FF]/35">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00F0FF] shrink-0" />
                    <span className="font-mono text-[11px] font-semibold text-[#00F0FF] tabular-nums whitespace-nowrap">
                      Rendering Video: {exportProgress}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    aria-label="Cancel background video render"
                    className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/[0.05] hover:bg-red-500/20 hover:border-red-500/40 text-[11px] text-slate-200 hover:text-red-200 flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Cancel Render</span>
                  </button>
                </>
              ) : renderedVideo && hasAudio ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Video Ready</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadExistingVideo}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/45 text-[11px] font-semibold text-emerald-100 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-emerald-300" />
                    <span>Download MP4</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRenderForYouTube}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-[#FF8C38]" />
                    <span>Re-Render Video</span>
                  </button>
                </>
              ) : (
                <>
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
                    disabled={!hasAudio}
                    onClick={handleRenderForYouTube}
                    className="px-3 py-1.5 rounded-lg bg-[#FF6B00]/20 hover:bg-[#FF6B00]/35 disabled:opacity-40 disabled:cursor-not-allowed border border-[#FF6B00]/50 text-[11px] sm:text-xs font-semibold text-orange-100 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5 text-[#FF8C38] shrink-0" />
                    <span>Start Render Video</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick 1,200 Shiva Artworks Switcher + Intro/Outro Controls Bar */}
          <div className="w-full max-w-full px-3 sm:px-4 py-2 bg-[#080C16] border-b border-white/10 flex flex-col gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 w-full">
              <Flame className="w-3.5 h-3.5 text-[#FF8C38] shrink-0" />
              <span className="text-[#FF8C38] font-medium shrink-0">Active Shiva Art:</span>
              <span className="text-white font-medium truncate min-w-0 flex-1">
                {activeVaultArtwork
                  ? `${activeVaultArtwork.meta.name} (${activeVaultArtwork.meta.blendMode === 'screen' ? 'Black-BG Screen' : 'Original Colors'})`
                  : activeArtwork
                    ? `${activeArtwork.code} · ${activeArtwork.title} (${activeArtwork.subtitle})`
                    : 'Meditating Golden Silhouette Shiva'}
              </span>
            </div>

            <div className="flex flex-wrap w-full items-center gap-1.5 sm:gap-2">
              <select
                value={activeArtwork?.archetype.id || ''}
                onChange={(e) => handleSelectArchetype1200(e.target.value)}
                className="max-w-full min-w-0 flex-1 sm:flex-initial px-2 py-1 rounded-md bg-[#0A0E18] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] cursor-pointer"
                aria-label="Select Shiva Archetype"
              >
                {SHIVA_1200_ENGINE.archetypes.map((arch) => (
                  <option key={arch.id} value={arch.id}>
                    {arch.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handlePrev1200Artwork}
                className="px-2 py-1 rounded border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                title="Previous Artwork"
              >
                Prev
              </button>

              <button
                type="button"
                onClick={handleNext1200Artwork}
                className="px-2 py-1 rounded border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
                title="Next Artwork"
              >
                Next
              </button>

              <button
                type="button"
                onClick={handlePickUniqueArtwork}
                className="px-2 py-1 rounded bg-[#FF6B00]/20 hover:bg-[#FF6B00]/35 border border-[#FF6B00]/45 text-[11px] font-semibold text-orange-100 flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                title="Shuffle 1,200 Artworks"
              >
                <Flame className="w-3 h-3 text-[#FF8C38] shrink-0" />
                <span>Shuffle (1,200)</span>
              </button>

              <button
                type="button"
                onClick={handleToggleEnableIntro}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  enableIntro
                    ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                    : 'bg-white/[0.04] border border-white/15 text-slate-400 hover:text-slate-200'
                }`}
                title="Enable or disable 2.5s Brand Intro Overlay"
              >
                <span>{enableIntro ? '✓' : '○'}</span>
                <span>Intro (2.5s)</span>
              </button>

              <button
                type="button"
                onClick={handleToggleEnableOutro}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  enableOutro
                    ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                    : 'bg-white/[0.04] border border-white/15 text-slate-400 hover:text-slate-200'
                }`}
                title="Enable or disable 5s Animated Outro End-Screen"
              >
                <span>{enableOutro ? '✓' : '○'}</span>
                <span>Outro (5s)</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePreviewIntro}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  isPreviewingIntro
                    ? 'bg-cyan-500/30 border border-cyan-400 text-cyan-100 shadow-[0_0_12px_rgba(6,182,212,0.5)]'
                    : 'border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200'
                }`}
                title={
                  isPreviewingIntro
                    ? 'Stop Intro Preview'
                    : 'Preview 2.5-Second Brand Intro Overlay'
                }
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{isPreviewingIntro ? 'Stop Intro' : 'Preview Intro'}</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePreviewOutro}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  isPreviewingOutro
                    ? 'bg-red-500/30 border border-red-500 text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.5)]'
                    : 'border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'
                }`}
                title={
                  isPreviewingOutro
                    ? 'Stop Outro Preview'
                    : 'Preview 5-Second Animated Outro End-Screen'
                }
              >
                <Bell className="w-3 h-3 shrink-0" />
                <span>{isPreviewingOutro ? 'Stop Outro' : 'Preview Outro'}</span>
              </button>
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
        </section>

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
          artworkStudio={artworkStudio}
          artworkStudioName={artworkStudioName}
          activeArtwork={activeArtwork}
          artworkAutoMatch={artworkAutoMatch}
          vaultStats={vaultStats}
          activeVaultArtwork={activeVaultArtwork}
          vaultAutoPick={vaultAutoPick}
          vaultUploadProgress={vaultUploadProgress}
          isExporting={isExporting}
          resetFileInputSignal={resetFileInputSignal}
          onAudioUpload={handleAudioUpload}
          onPlayDemoBeat={handlePlayDemoBeat}
          onAddCustomBackgrounds={handleAddCustomBackgrounds}
          onRemoveCustomBackground={handleRemoveCustomBackground}
          onClearCustomBackgrounds={handleClearCustomBackgrounds}
          onEmblemUpload={handleEmblemUpload}
          onClearEmblem={handleClearEmblem}
          onUploadVaultImages={handleUploadVaultImages}
          onShuffleVaultArtwork={handleShuffleVaultArtwork}
          onClearArtVault={handleClearArtVault}
          onToggleVaultAutoPick={handleToggleVaultAutoPick}
          onToggleVaultBlendMode={handleToggleVaultBlendMode}
          onLoadAssetPackHtml={handleLoadAssetPackHtml}
          onClearAssetPack={handleClearAssetPack}
          onSelectAssetCombo={handleSelectAssetCombo}
          onToggleAssetPackAutoMatch={handleToggleAssetPackAutoMatch}
          onRandomAssetCombo={handleRandomAssetCombo}
          onLoadArtworkStudioHtml={handleLoadArtworkStudioHtml}
          onClearArtworkStudio={handleClearArtworkStudio}
          onSelectArtworkItem={handleSelectArtworkItem}
          onToggleArtworkAutoMatch={handleToggleArtworkAutoMatch}
          onPickUniqueArtwork={handlePickUniqueArtwork}
          onSelectPreset={handleSelectPreset}
          onSelectSceneMode={handleSelectSceneMode}
          onToggleAutoEvolveScenes={handleToggleAutoEvolveScenes}
          onShuffleSongTheme={handleShuffleSongTheme}
          onUpdateSettings={handleUpdateSettings}
          onOpenAiModal={handleOpenAiModal}
        />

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
          settings={settings}
          defaultTitle={settings.trackTitle}
          sceneMode={settings.sceneMode}
          resolvedSceneId={settings.resolvedSceneId}
          autoEvolveScenes={settings.autoEvolveScenes}
          customBgCount={customBgAssets.length}
          presetId={settings.presetId}
          assetPack={assetPack}
          assetPackSelection={assetPackSelection}
          artworkStudio={artworkStudio}
          activeArtwork={activeArtwork}
          vaultArtwork={activeVaultArtwork}
          vaultStats={vaultStats}
          firstCustomBgImage={customBgAssets[0]?.image ?? null}
          visualDna={settings.visualDna ?? null}
          onClose={() => setRightPanelOpen(false)}
          onRenderVideo={handleRenderForYouTube}
          onCancelExport={handleCancelExport}
          onDownloadRendered={handleDownloadExistingVideo}
          onAudioUpload={handleAudioUpload}
          onAddCustomBackgrounds={handleAddCustomBackgrounds}
          onSelectSceneMode={handleSelectSceneMode}
          onToggleAutoEvolveScenes={handleToggleAutoEvolveScenes}
          onShuffleThumbnailDesign={handleShuffleThumbnailDesign}
          onShuffleVaultArtwork={handleShuffleVaultArtwork}
          onMainTopicChange={handleMainTopicChange}
          onSelectStyle={handleSelectMusicStyle}
          onApplyAiSetup={handleApplyAiSetup}
          onBuildBatchQueueItems={handleBuildBatchQueueItems}
          onActivateBatchItem={handleActivateBatchItem}
          onBatchRenderOnlyItem={handleBatchRenderOnlyItem}
          onNotify={showBanner}
        />
      </div>
    </div>
  );
}
