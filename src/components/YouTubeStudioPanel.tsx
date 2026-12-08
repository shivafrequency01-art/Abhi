import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Youtube,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Download,
  RotateCcw,
  Upload,
  Image as ImageIcon,
  X,
  ChevronDown,
  ChevronRight,
  Shuffle,
  MapPin,
  CalendarClock,
  ListVideo,
  Play,
  Square,
  Trash2,
  PauseCircle,
} from 'lucide-react';
import {
  AiSetupResponse,
  AudioStyleAnalysis,
  BatchPreparedItemResult,
  BatchQueueItem,
  BatchScheduleInterval,
  DivineSceneId,
  DivineSceneMode,
  LoadedVaultArtwork,
  MoodPresetId,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaMusicStyle,
  ShivaVaultStats,
  StudioSettings,
  VisualDNA,
} from '../types/studio';
import { MOOD_PRESETS } from '../presets/moodPresets';
import { SHIVA_MUSIC_STYLES } from '../utils/audioStyleDetector';
import { DIVINE_SCENES } from '../utils/divineScenes';
import {
  buildLiveYouTubeTitle,
  buildMasterDescription,
  cleanSongFilename,
  DEFAULT_MAIN_TOPIC,
  generateProYouTubeSeo,
  resolveClientGeminiKey,
  SHIVA_MASTER_TAGS,
  syncDescriptionTitleLine,
} from '../utils/songThemeGenerator';
import {
  clearYouTubeCredentials,
  ensureValidYouTubeAccessToken,
  fetchYouTubeOAuthStatus,
  getOrCreateShivaDeviceId,
  getSavedYouTubeCredentials,
  isInsideIframe,
  isTokenExpiredOrExpiring,
  isYouTubeQuotaError,
  parseAndApplyConnectionCode,
  saveYouTubeCredentials,
  uploadVideoToYouTube,
  uploadYouTubeThumbnail,
  YouTubePrivacyStatus,
} from '../utils/youtubeUploader';
import {
  generateShivaThumbnail,
  normalizeCustomThumbnailFile,
} from '../utils/thumbnailGenerator';

export interface RenderedVideoAsset {
  blob: Blob;
  url: string;
  filename: string;
}

interface YouTubeStudioPanelProps {
  isOpen: boolean;
  hasAudio: boolean;
  audioFileName: string | null;
  detectedStyle: ShivaMusicStyle;
  audioAnalysis: AudioStyleAnalysis | null;
  autoSeoSignal: number;
  isExporting: boolean;
  exportProgress: number;
  renderCancelled: boolean;
  resetFileInputSignal: number;
  renderedVideo: RenderedVideoAsset | null;
  settings: StudioSettings;
  defaultTitle: string;
  sceneMode: DivineSceneMode;
  resolvedSceneId: DivineSceneId;
  autoEvolveScenes: boolean;
  customBgCount: number;
  presetId: MoodPresetId;
  assetPack: ShivaAssetPackEngine | null;
  assetPackSelection: ShivaAssetSelection | null;
  artworkStudio: ShivaArtworkStudioEngine | null;
  activeArtwork: ShivaArtworkItem | null;
  vaultArtwork: LoadedVaultArtwork | null;
  vaultStats: ShivaVaultStats;
  firstCustomBgImage: HTMLImageElement | null;
  visualDna: VisualDNA | null;
  onClose: () => void;
  onRenderVideo: () => void;
  onCancelExport: () => void;
  onDownloadRendered: () => void;
  onAudioUpload: (file: File) => void;
  onAddCustomBackgrounds: (files: FileList | File[]) => void;
  onSelectSceneMode: (mode: DivineSceneMode) => void;
  onToggleAutoEvolveScenes: (enabled: boolean) => void;
  onShuffleThumbnailDesign: () => void;
  onShuffleVaultArtwork: () => void;
  onMainTopicChange: (topic: string) => void;
  onSelectStyle: (style: ShivaMusicStyle) => void;
  onApplyAiSetup: (setup: AiSetupResponse) => void;
  onBuildBatchQueueItems: (
    files: File[],
    existingItems: BatchQueueItem[]
  ) => Promise<BatchQueueItem[]>;
  onActivateBatchItem: (item: BatchQueueItem) => Promise<void>;
  onBatchRenderOnlyItem: (options: {
    item: BatchQueueItem;
    userApiKey?: string;
    signal: AbortSignal;
    onProgress: (percent: number, stageLabel?: string) => void;
  }) => Promise<BatchPreparedItemResult>;
  onNotify: (type: 'error' | 'success', message: string) => void;
}

const GEMINI_API_KEY_STORAGE_KEY = 'shiva_freq_gemini_api_key';
const MAX_BATCH_VIDEOS = 10;

const INTERVAL_MS_MAP: Record<BatchScheduleInterval, number> = {
  '12h': 12 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '2d': 48 * 60 * 60 * 1000,
};

function getTomorrowLocalDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeScheduleTimestamp(
  startDateStr: string,
  publishTimeStr: string,
  interval: BatchScheduleInterval,
  offsetIndex: number
): number {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(publishTimeStr.trim());

  const now = new Date();
  const baseDate = dateMatch
    ? new Date(
        Number(dateMatch[1]),
        Number(dateMatch[2]) - 1,
        Number(dateMatch[3]),
        timeMatch ? Number(timeMatch[1]) : 18,
        timeMatch ? Number(timeMatch[2]) : 0,
        0,
        0
      )
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0, 0);

  let baseMs = baseDate.getTime();
  if (!Number.isFinite(baseMs)) {
    baseMs = Date.now() + 24 * 60 * 60 * 1000;
  }

  const stepMs = INTERVAL_MS_MAP[interval] ?? INTERVAL_MS_MAP['1d'];
  let ts = baseMs + offsetIndex * stepMs;
  const minFutureMs = Date.now() + 3 * 60 * 1000;
  if (ts <= minFutureMs) {
    const bumps = Math.ceil((minFutureMs - ts) / stepMs);
    ts += Math.max(1, bumps) * stepMs;
  }
  return ts;
}

function recomputeQueueSchedules(
  items: BatchQueueItem[],
  startDateStr: string,
  publishTimeStr: string,
  interval: BatchScheduleInterval
): BatchQueueItem[] {
  let slotIdx = 0;
  return items.map((item) => {
    if (item.status === 'scheduled') {
      return item;
    }
    const scheduledAt = computeScheduleTimestamp(
      startDateStr,
      publishTimeStr,
      interval,
      slotIdx
    );
    slotIdx += 1;
    return { ...item, scheduledAt };
  });
}

function formatScheduledBadge(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

function toLocalDateTimeInputValue(ts: number): string {
  const d = new Date(ts);
  if (!Number.isFinite(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

const SACRED_LOCATIONS: Array<{
  label: string;
  latitude: number;
  longitude: number;
}> = [
  { label: 'India', latitude: 20.5937, longitude: 78.9629 },
  { label: 'Kashi, India', latitude: 25.3176, longitude: 82.9739 },
  { label: 'Ujjain, India', latitude: 23.1765, longitude: 75.7885 },
  { label: 'Kedarnath, India', latitude: 30.7346, longitude: 79.0669 },
];

export const YouTubeStudioPanel: React.FC<YouTubeStudioPanelProps> = React.memo(
  ({
    isOpen,
    hasAudio,
    audioFileName,
    detectedStyle,
    audioAnalysis,
    autoSeoSignal,
    isExporting,
    exportProgress,
    renderCancelled,
    resetFileInputSignal,
    renderedVideo,
    settings,
    defaultTitle,
    sceneMode,
    resolvedSceneId,
    autoEvolveScenes,
    customBgCount,
    presetId,
    assetPack,
    assetPackSelection,
    artworkStudio,
    activeArtwork,
    vaultArtwork,
    vaultStats,
    firstCustomBgImage,
    visualDna,
    onClose,
    onRenderVideo,
    onCancelExport,
    onDownloadRendered,
    onAudioUpload,
    onAddCustomBackgrounds,
    onSelectSceneMode,
    onToggleAutoEvolveScenes,
    onShuffleThumbnailDesign,
    onShuffleVaultArtwork,
    onMainTopicChange,
    onSelectStyle,
    onApplyAiSetup,
    onBuildBatchQueueItems,
    onActivateBatchItem,
    onBatchRenderOnlyItem,
    onNotify,
  }) => {
    const panelAudioInputRef = useRef<HTMLInputElement | null>(null);
    const panelBgImagesInputRef = useRef<HTMLInputElement | null>(null);
    const customThumbInputRef = useRef<HTMLInputElement | null>(null);
    const batchFilesInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (panelAudioInputRef.current) {
        panelAudioInputRef.current.value = '';
      }
    }, [resetFileInputSignal]);

    const [themeTopic, setThemeTopic] = useState('');
    const themeTopicRef = useRef(themeTopic);
    themeTopicRef.current = themeTopic;

    const [seoLoading, setSeoLoading] = useState(false);
    const [seoSummary, setSeoSummary] = useState<string | null>(null);
    const [seoError, setSeoError] = useState<string | null>(null);
    const [seoUpdated, setSeoUpdated] = useState(false);

    const [geminiApiKey, setGeminiApiKey] = useState(() => {
      try {
        return localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '';
      } catch {
        return '';
      }
    });
    const [geminiKeyDraft, setGeminiKeyDraft] = useState(() => {
      try {
        return localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '';
      } catch {
        return '';
      }
    });
    const [geminiKeyOpen, setGeminiKeyOpen] = useState(false);
    const [geminiKeySavedNotice, setGeminiKeySavedNotice] = useState(false);

    const [deviceId] = useState(() => getOrCreateShivaDeviceId());
    const [accessToken, setAccessToken] = useState<string | null>(() => {
      const saved = getSavedYouTubeCredentials();
      if (saved.accessToken && !isTokenExpiredOrExpiring(saved.expiresAt)) {
        return saved.accessToken;
      }
      return null;
    });
    const [channelTitle, setChannelTitle] = useState<string | null>(
      () => getSavedYouTubeCredentials().channelTitle
    );
    const [connectingYt, setConnectingYt] = useState(false);
    const [connectSecondsLeft, setConnectSecondsLeft] = useState(30);
    const [connectError, setConnectError] = useState<string | null>(null);
    const [connectionCodeInput, setConnectionCodeInput] = useState('');
    const [inIframe] = useState(() => isInsideIframe());

    const initialLiveTitle = buildLiveYouTubeTitle(DEFAULT_MAIN_TOPIC, detectedStyle);
    const [ytTitle, setYtTitle] = useState(initialLiveTitle);
    const [ytDescription, setYtDescription] = useState(() =>
      buildMasterDescription(initialLiveTitle)
    );
    const [ytTagsText, setYtTagsText] = useState(() => SHIVA_MASTER_TAGS.join(', '));
    const [privacyStatus, setPrivacyStatus] = useState<YouTubePrivacyStatus>('private');
    const [categoryId, setCategoryId] = useState('10');
    const [videoLocation, setVideoLocation] = useState('India');
    const [selectedCoords, setSelectedCoords] = useState<{
      latitude: number;
      longitude: number;
    }>({ latitude: 20.5937, longitude: 78.9629 });

    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadStage, setUploadStage] = useState<
      'idle' | 'uploading-video' | 'applying-thumbnail'
    >('idle');
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [waitingForRenderNotice, setWaitingForRenderNotice] = useState(false);
    const [uploadResult, setUploadResult] = useState<{
      videoId: string;
      studioUrl: string;
      watchUrl: string;
    } | null>(null);
    const [thumbnailPublishNote, setThumbnailPublishNote] = useState<{
      status: 'success' | 'warning';
      message: string;
    } | null>(null);

    const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
    const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
    const [thumbnailSizeKb, setThumbnailSizeKb] = useState<number | null>(null);
    const [isCustomThumbnail, setIsCustomThumbnail] = useState(false);
    const [thumbnailVariantSeed, setThumbnailVariantSeed] = useState(0);
    const [thumbnailBusy, setThumbnailBusy] = useState(false);

    // Batch Queue & Auto-Schedule state (Strict 3-Step Manual Workflow)
    const [batchOpen, setBatchOpen] = useState(false);
    const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
    const [activeBatchItemId, setActiveBatchItemId] = useState<string | null>(null);
    const [batchStartDate, setBatchStartDate] = useState<string>(() => getTomorrowLocalDateStr());
    const [batchPublishTime, setBatchPublishTime] = useState<string>('18:00');
    const [batchInterval, setBatchInterval] = useState<BatchScheduleInterval>('1d');
    const [batchOpMode, setBatchOpMode] = useState<'idle' | 'rendering' | 'uploading'>('idle');
    const [batchNotice, setBatchNotice] = useState<{
      type: 'info' | 'warning' | 'success' | 'error';
      message: string;
    } | null>(null);

    const seoReqIdRef = useRef(0);
    const thumbGenSeqRef = useRef(0);
    const debounceTimerRef = useRef<number | null>(null);
    const prevAutoSeoSignalRef = useRef(autoSeoSignal);
    const statusCheckInFlightRef = useRef(false);
    const geminiApiKeyRef = useRef(geminiApiKey);
    geminiApiKeyRef.current = geminiApiKey;
    const detectedStyleRef = useRef(detectedStyle);
    detectedStyleRef.current = detectedStyle;
    const onApplyAiSetupRef = useRef(onApplyAiSetup);
    onApplyAiSetupRef.current = onApplyAiSetup;
    const onNotifyRef = useRef(onNotify);
    onNotifyRef.current = onNotify;
    const batchQueueRef = useRef<BatchQueueItem[]>(batchQueue);
    batchQueueRef.current = batchQueue;
    const batchAbortRef = useRef<AbortController | null>(null);
    const batchStopRequestedRef = useRef(false);
    const restoringBatchRef = useRef(false);
    const restoreTimerRef = useRef<number | null>(null);
    const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

    useEffect(() => {
      return () => {
        batchStopRequestedRef.current = true;
        batchAbortRef.current?.abort();
        if (restoreTimerRef.current !== null) {
          window.clearTimeout(restoreTimerRef.current);
        }
        void wakeLockRef.current?.release().catch(() => {});
      };
    }, []);

    // Automatically save any visual/artwork/style customizations back onto the Active Queue Item
    useEffect(() => {
      if (!activeBatchItemId || restoringBatchRef.current) return;
      const nextArtId = activeArtwork?.id ?? null;
      const nextVaultId = vaultArtwork?.meta.id ?? null;
      setBatchQueue((prev) => {
        let changed = false;
        const next = prev.map((it) => {
          if (it.id !== activeBatchItemId) return it;
          if (
            it.visualSettings === settings &&
            it.artworkId === nextArtId &&
            it.vaultArtworkId === nextVaultId &&
            it.detectedStyle === detectedStyle &&
            it.assetPackSelection === assetPackSelection
          ) {
            return it;
          }
          changed = true;
          return {
            ...it,
            visualSettings: settings,
            artworkId: nextArtId,
            vaultArtworkId: nextVaultId,
            detectedStyle,
            assetPackSelection,
          };
        });
        return changed ? next : prev;
      });
    }, [
      activeBatchItemId,
      settings,
      activeArtwork,
      vaultArtwork,
      detectedStyle,
      assetPackSelection,
    ]);

    // On app startup: silently verify/refresh YouTube access token if refresh token exists
    useEffect(() => {
      let active = true;
      const saved = getSavedYouTubeCredentials();
      if (saved.channelTitle) {
        setChannelTitle(saved.channelTitle);
      }

      if (saved.accessToken && !isTokenExpiredOrExpiring(saved.expiresAt)) {
        setAccessToken(saved.accessToken);
        return;
      }

      if (saved.refreshToken) {
        void ensureValidYouTubeAccessToken()
          .then((valid) => {
            if (!active || !valid) return;
            setAccessToken(valid.accessToken);
            if (valid.channelTitle) setChannelTitle(valid.channelTitle);
          })
          .catch(() => {
            if (!active) return;
            setAccessToken(null);
          });
      }

      return () => {
        active = false;
      };
    }, []);

    // Automatic app-return detection + 2.5s gentle polling + 30s timeout while connecting
    useEffect(() => {
      if (!connectingYt) return;

      let cancelled = false;
      setConnectSecondsLeft(30);

      const checkStatus = async () => {
        if (cancelled || statusCheckInFlightRef.current) return;
        statusCheckInFlightRef.current = true;
        try {
          const status = await fetchYouTubeOAuthStatus(deviceId);
          if (cancelled) return;
          if (status.connected && status.access_token) {
            const expiresAt =
              typeof status.expires_at === 'number' && status.expires_at > 0
                ? status.expires_at
                : Date.now() + 3600 * 1000;

            saveYouTubeCredentials({
              refreshToken: status.refresh_token,
              accessToken: status.access_token,
              expiresAt,
              channelTitle: status.channelTitle,
            });

            setAccessToken(status.access_token);
            setChannelTitle(status.channelTitle || 'YouTube Channel');
            setConnectingYt(false);
            setConnectError(null);
            onNotifyRef.current(
              'success',
              status.channelTitle
                ? `Connected to ${status.channelTitle}`
                : 'Connected to YouTube ✓'
            );
          }
        } catch {
          // Ignore transient network hiccups while user is still authenticating
        } finally {
          statusCheckInFlightRef.current = false;
        }
      };

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          void checkStatus();
        }
      };

      const handleWindowFocus = () => {
        void checkStatus();
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('focus', handleWindowFocus);

      const pollTimer = window.setInterval(() => {
        void checkStatus();
      }, 2500);

      const countdownTimer = window.setInterval(() => {
        setConnectSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(countdownTimer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      const timeoutTimer = window.setTimeout(() => {
        if (cancelled) return;
        setConnectingYt(false);
        setConnectError(
          'Connection timed out after 30 seconds. Finish signing in or click "Connect YouTube" again.'
        );
      }, 30_000);

      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', handleWindowFocus);
        window.clearInterval(pollTimer);
        window.clearInterval(countdownTimer);
        window.clearTimeout(timeoutTimer);
      };
    }, [connectingYt, deviceId]);

    useEffect(() => {
      return () => {
        if (debounceTimerRef.current !== null) {
          window.clearTimeout(debounceTimerRef.current);
        }
      };
    }, []);

    useEffect(() => {
      if (accessToken || renderedVideo) {
        setUploadError(null);
      }
    }, [accessToken, renderedVideo]);

    useEffect(() => {
      if (!isExporting) {
        setWaitingForRenderNotice(false);
      }
    }, [isExporting]);

    const executeAutoSeo = useCallback(
      async (topic: string, style: ShivaMusicStyle, isAutoTrigger: boolean) => {
        const cleanTopic = topic.trim() || DEFAULT_MAIN_TOPIC;
        const reqId = ++seoReqIdRef.current;

        setSeoError(null);
        setSeoLoading(true);
        if (!isAutoTrigger) {
          setSeoUpdated(false);
        }

        try {
          const setup = await generateProYouTubeSeo({
            topic: cleanTopic,
            style,
            userApiKey: geminiApiKeyRef.current,
          });

          if (reqId !== seoReqIdRef.current) return;

          onApplyAiSetupRef.current(setup);
          setYtTitle(setup.youtubeTitle);
          setYtDescription(setup.youtubeDescription);
          const tags =
            setup.youtubeTags && setup.youtubeTags.length > 0
              ? setup.youtubeTags
              : SHIVA_MASTER_TAGS;
          setYtTagsText(tags.join(', '));

          const presetName = MOOD_PRESETS[setup.presetId]?.name ?? setup.presetId;
          setSeoSummary(`${presetName} · ${style}`);
          setSeoUpdated(true);
          setSeoError(null);

          if (!isAutoTrigger) {
            onNotifyRef.current('success', `SEO Updated! Applied ${presetName} preset.`);
          }
        } catch (err) {
          if (reqId !== seoReqIdRef.current) return;
          const msg = err instanceof Error ? err.message : 'Gemini SEO request failed.';
          setSeoError(msg);
          setSeoUpdated(false);
          if (msg.toLowerCase().includes('api key')) {
            setGeminiKeyOpen(true);
          }
          if (!isAutoTrigger) {
            onNotifyRef.current('error', msg);
          }
        } finally {
          if (reqId === seoReqIdRef.current) {
            setSeoLoading(false);
          }
        }
      },
      []
    );

    // Zero-click Auto-SEO trigger when an audio/video file or demo beat finishes style detection
    useEffect(() => {
      if (autoSeoSignal === prevAutoSeoSignalRef.current) return;
      prevAutoSeoSignalRef.current = autoSeoSignal;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const fallbackName = audioFileName
        ? cleanSongFilename(audioFileName)
        : cleanSongFilename(defaultTitle);
      const topicToUse = themeTopicRef.current.trim() || fallbackName || DEFAULT_MAIN_TOPIC;

      const liveTitle = buildLiveYouTubeTitle(topicToUse, detectedStyle);
      setYtTitle(liveTitle);
      setYtDescription((prev) => syncDescriptionTitleLine(prev, liveTitle));

      void executeAutoSeo(topicToUse, detectedStyle, true);
    }, [autoSeoSignal, audioFileName, defaultTitle, detectedStyle, executeAutoSeo]);

    const cleanedFileTopic = audioFileName ? cleanSongFilename(audioFileName) : '';
    const effectiveMainTopic =
      themeTopic.trim() || cleanedFileTopic || DEFAULT_MAIN_TOPIC;

    // Auto-regenerate 1280x720 HD YouTube Thumbnail preview (debounced 400ms)
    useEffect(() => {
      if (isCustomThumbnail) return;

      const reqId = ++thumbGenSeqRef.current;
      const timer = window.setTimeout(() => {
        setThumbnailBusy(true);
        void generateShivaThumbnail({
          mainTopic: effectiveMainTopic,
          detectedStyle,
          assetSelection: assetPackSelection,
          assetPack,
          artworkStudio,
          activeArtwork,
          vaultArtwork,
          customBgImage: firstCustomBgImage,
          resolvedSceneId,
          presetId,
          variantSeed: thumbnailVariantSeed,
          visualDna,
        })
          .then((res) => {
            if (thumbGenSeqRef.current !== reqId) return;
            setThumbnailPreviewUrl(res.dataUrl);
            setThumbnailBlob(res.blob);
            setThumbnailSizeKb(Math.round(res.blob.size / 1024));
          })
          .catch(() => {
            // Keep prior thumbnail on transient draw errors
          })
          .finally(() => {
            if (thumbGenSeqRef.current === reqId) {
              setThumbnailBusy(false);
            }
          });
      }, 400);

      return () => {
        window.clearTimeout(timer);
      };
    }, [
      effectiveMainTopic,
      detectedStyle,
      assetPack,
      assetPackSelection,
      artworkStudio,
      activeArtwork,
      vaultArtwork,
      firstCustomBgImage,
      resolvedSceneId,
      presetId,
      thumbnailVariantSeed,
      visualDna,
      isCustomThumbnail,
    ]);

    if (!isOpen) return null;

    const hasConfiguredClientGeminiKey = Boolean(resolveClientGeminiKey(geminiApiKey));

    const scheduleDebouncedSeo = (topic: string, style: ShivaMusicStyle) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void executeAutoSeo(topic, style, true);
      }, 1200);
    };

    const handleMainTopicChange = (nextVal: string) => {
      setThemeTopic(nextVal);
      if (seoError) setSeoError(null);

      const nextTopic = nextVal.trim() || cleanedFileTopic || DEFAULT_MAIN_TOPIC;
      onMainTopicChange(nextTopic);
      const nextLiveTitle = buildLiveYouTubeTitle(nextTopic, detectedStyle);
      setYtTitle(nextLiveTitle);
      setYtDescription((prev) => syncDescriptionTitleLine(prev, nextLiveTitle));

      if (activeBatchItemId) {
        setBatchQueue((prev) =>
          prev.map((item) =>
            item.id === activeBatchItemId
              ? {
                  ...item,
                  mainTopic: nextVal,
                  seo: {
                    title: nextLiveTitle,
                    description: syncDescriptionTitleLine(
                      item.seo?.description || buildMasterDescription(nextLiveTitle),
                      nextLiveTitle
                    ),
                    tags: item.seo?.tags || [...SHIVA_MASTER_TAGS],
                  },
                }
              : item
          )
        );
      }

      scheduleDebouncedSeo(nextTopic, detectedStyle);
    };

    const handlePickStyle = (style: ShivaMusicStyle) => {
      onSelectStyle(style);
      const nextLiveTitle = buildLiveYouTubeTitle(effectiveMainTopic, style);
      setYtTitle(nextLiveTitle);
      setYtDescription((prev) => syncDescriptionTitleLine(prev, nextLiveTitle));

      scheduleDebouncedSeo(effectiveMainTopic, style);
    };

    const handleSaveGeminiKey = () => {
      const trimmed = geminiKeyDraft.trim();
      geminiApiKeyRef.current = trimmed;
      setGeminiApiKey(trimmed);
      try {
        if (trimmed) {
          localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
        } else {
          localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      setSeoError(null);
      setGeminiKeySavedNotice(true);
      window.setTimeout(() => setGeminiKeySavedNotice(false), 2500);
      if (trimmed) {
        void executeAutoSeo(effectiveMainTopic, detectedStyle, true);
      }
    };

    const handleGenerateSeo = async (e: React.FormEvent) => {
      e.preventDefault();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      await executeAutoSeo(effectiveMainTopic, detectedStyle, false);
    };

    const youtubeAuthUrl = `/api/youtube/auth?deviceId=${encodeURIComponent(deviceId)}`;

    const handleConnectYouTube = () => {
      setConnectError(null);
      setUploadError(null);
      setConnectingYt(true);

      try {
        window.open(youtubeAuthUrl, '_blank', 'noopener');
      } catch {
        // Non-blocking fallback link remains clickable inside the connecting box
      }
    };

    const handleCancelConnect = () => {
      setConnectingYt(false);
      setConnectError(null);
    };

    const handleApplyConnectionCode = () => {
      setConnectError(null);
      try {
        const applied = parseAndApplyConnectionCode(connectionCodeInput);
        setAccessToken(applied.accessToken);
        setChannelTitle(applied.channelTitle);
        setConnectingYt(false);
        setConnectionCodeInput('');
        onNotify('success', `Connected to ${applied.channelTitle}`);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Invalid Connection Code.';
        setConnectError(msg);
      }
    };

    const handleUploadToYouTube = async () => {
      setUploadError(null);

      if (isExporting) {
        setWaitingForRenderNotice(true);
        return;
      }

      setWaitingForRenderNotice(false);

      if (!renderedVideo) {
        const msg = 'No rendered video found. Click "Start Render Video" first.';
        setUploadError(msg);
        onNotify('error', msg);
        return;
      }
      if (!ytTitle.trim()) {
        const msg = 'Please enter a YouTube title before uploading.';
        setUploadError(msg);
        onNotify('error', msg);
        return;
      }

      let activeToken = accessToken;
      try {
        const valid = await ensureValidYouTubeAccessToken();
        if (valid?.accessToken) {
          activeToken = valid.accessToken;
          setAccessToken(valid.accessToken);
          if (valid.channelTitle) setChannelTitle(valid.channelTitle);
        } else {
          activeToken = null;
        }
      } catch (refreshErr) {
        const msg =
          refreshErr instanceof Error
            ? refreshErr.message
            : 'YouTube session expired. Please reconnect.';
        setAccessToken(null);
        setUploadError(msg);
        onNotify('error', msg);
        return;
      }

      if (!activeToken) {
        const msg = 'Connect your YouTube channel first before uploading.';
        setUploadError(msg);
        onNotify('error', msg);
        return;
      }

      setIsUploading(true);
      setUploadStage('uploading-video');
      setUploadProgress(1);
      setUploadError(null);
      setUploadResult(null);
      setThumbnailPublishNote(null);

      try {
        const tags = ytTagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

        const result = await uploadVideoToYouTube({
          accessToken: activeToken,
          videoBlob: renderedVideo.blob,
          title: ytTitle,
          description: ytDescription,
          tags,
          privacyStatus,
          categoryId,
          locationDescription: videoLocation,
          location: selectedCoords,
          onProgress: setUploadProgress,
        });

        setUploadResult(result);
        setUploadError(null);

        // Automatically generate/apply 1280x720 HD YouTube thumbnail
        setUploadStage('applying-thumbnail');
        let thumbBlobToUpload = thumbnailBlob;
        if (!thumbBlobToUpload) {
          const generated = await generateShivaThumbnail({
            mainTopic: effectiveMainTopic,
            detectedStyle,
            assetSelection: assetPackSelection,
            assetPack,
            artworkStudio,
            activeArtwork,
            vaultArtwork,
            customBgImage: firstCustomBgImage,
            resolvedSceneId,
            presetId,
            variantSeed: thumbnailVariantSeed,
            visualDna,
          });
          thumbBlobToUpload = generated.blob;
          setThumbnailPreviewUrl(generated.dataUrl);
          setThumbnailBlob(generated.blob);
          setThumbnailSizeKb(Math.round(generated.blob.size / 1024));
        }

        const thumbRes = await uploadYouTubeThumbnail({
          accessToken: activeToken,
          videoId: result.videoId,
          thumbnailBlob: thumbBlobToUpload,
        });

        if (thumbRes.ok) {
          setThumbnailPublishNote({
            status: 'success',
            message: '✅ Video & Custom Thumbnail Published!',
          });
          onNotify('success', '✅ Video & Custom Thumbnail Published!');
        } else if (thumbRes.forbidden) {
          const tip =
            'Video uploaded! Verify phone number once in YouTube Studio to enable auto-thumbnails.';
          setThumbnailPublishNote({ status: 'warning', message: tip });
          onNotify('success', tip);
        } else {
          setThumbnailPublishNote({
            status: 'warning',
            message: thumbRes.message || 'Video uploaded, but auto-thumbnail could not be applied.',
          });
          onNotify('success', 'Video uploaded directly to YouTube.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'YouTube upload failed.';
        if (msg.toLowerCase().includes('expired')) {
          clearYouTubeCredentials();
          setAccessToken(null);
          setChannelTitle(null);
        }
        setUploadError(msg);
        onNotify('error', msg);
      } finally {
        setIsUploading(false);
        setUploadStage('idle');
      }
    };

    const handleShuffleThumbnail = () => {
      setIsCustomThumbnail(false);
      setThumbnailVariantSeed((n) => n + 1);
      onShuffleThumbnailDesign();
    };

    const handleUploadCustomThumbnailFile = async (file: File) => {
      try {
        setThumbnailBusy(true);
        const normalized = await normalizeCustomThumbnailFile(file);
        thumbGenSeqRef.current += 1;
        setIsCustomThumbnail(true);
        setThumbnailPreviewUrl(normalized.dataUrl);
        setThumbnailBlob(normalized.blob);
        setThumbnailSizeKb(Math.round(normalized.blob.size / 1024));
        onNotify('success', `Custom thumbnail loaded (${Math.round(normalized.blob.size / 1024)} KB JPEG)`);
      } catch (err) {
        onNotify(
          'error',
          err instanceof Error ? err.message : 'Failed to process custom thumbnail image.'
        );
      } finally {
        setThumbnailBusy(false);
      }
    };

    const batchBusy = batchOpMode !== 'idle';

    const updateBatchScheduleConfig = (
      nextStartDate: string,
      nextPublishTime: string,
      nextInterval: BatchScheduleInterval
    ) => {
      setBatchStartDate(nextStartDate);
      setBatchPublishTime(nextPublishTime);
      setBatchInterval(nextInterval);
      setBatchQueue((prev) =>
        recomputeQueueSchedules(prev, nextStartDate, nextPublishTime, nextInterval)
      );
    };

    const handleAddBatchFiles = async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const incoming = Array.from(fileList).filter(
        (f) =>
          /\.(mp3|wav|ogg|m4a|aac|flac|mp4|mov|webm|mkv)$/i.test(f.name) ||
          f.type.startsWith('audio/') ||
          f.type.startsWith('video/')
      );
      if (incoming.length === 0) {
        onNotify('error', 'Please select audio or MP4/video files for the batch queue.');
        return;
      }

      const currentItems = batchQueueRef.current;
      const remainingSlots = Math.max(0, MAX_BATCH_VIDEOS - currentItems.length);
      if (remainingSlots === 0) {
        onNotify('error', `Batch queue is full (maximum ${MAX_BATCH_VIDEOS} videos).`);
        return;
      }

      const accepted = incoming.slice(0, remainingSlots);
      const builtItems = await onBuildBatchQueueItems(accepted, currentItems);

      setBatchNotice(null);
      setBatchQueue((prev) =>
        recomputeQueueSchedules(
          [...prev, ...builtItems],
          batchStartDate,
          batchPublishTime,
          batchInterval
        )
      );

      if (incoming.length > accepted.length) {
        onNotify(
          'success',
          `Added ${accepted.length} track(s) (capped at ${MAX_BATCH_VIDEOS} videos per batch).`
        );
      } else {
        onNotify(
          'success',
          `Added ${accepted.length} track(s) — click any song card to preview & customize.`
        );
      }
    };

    const handleSelectBatchCard = async (targetItem: BatchQueueItem) => {
      if (batchBusy) {
        onNotify('error', 'Wait for the active batch operation to finish or stop it first.');
        return;
      }

      const item =
        batchQueueRef.current.find((it) => it.id === targetItem.id) ?? targetItem;

      if (restoreTimerRef.current !== null) {
        window.clearTimeout(restoreTimerRef.current);
        restoreTimerRef.current = null;
      }

      restoringBatchRef.current = true;
      setActiveBatchItemId(item.id);

      const cleanTopic = item.mainTopic.trim() || DEFAULT_MAIN_TOPIC;
      setThemeTopic(item.mainTopic);
      const restoredTitle =
        item.seo?.title || buildLiveYouTubeTitle(cleanTopic, item.detectedStyle);
      setYtTitle(restoredTitle);
      setYtDescription(item.seo?.description || buildMasterDescription(restoredTitle));
      setYtTagsText((item.seo?.tags || SHIVA_MASTER_TAGS).join(', '));

      try {
        await onActivateBatchItem(item);
      } finally {
        restoreTimerRef.current = window.setTimeout(() => {
          restoringBatchRef.current = false;
          restoreTimerRef.current = null;
        }, 120);
      }
    };

    const handleBatchTopicEdit = (id: string, nextTopic: string) => {
      const cleanNext = nextTopic.trim() || DEFAULT_MAIN_TOPIC;
      setBatchQueue((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextTitle = buildLiveYouTubeTitle(cleanNext, item.detectedStyle);
          return {
            ...item,
            mainTopic: nextTopic,
            visualSettings: {
              ...item.visualSettings,
              trackTitle: cleanNext.toUpperCase().slice(0, 48),
            },
            seo: {
              title: nextTitle,
              description: syncDescriptionTitleLine(
                item.seo?.description || buildMasterDescription(nextTitle),
                nextTitle
              ),
              tags: item.seo?.tags || [...SHIVA_MASTER_TAGS],
            },
          };
        })
      );

      if (id === activeBatchItemId) {
        setThemeTopic(nextTopic);
        onMainTopicChange(cleanNext);
        const liveTitle = buildLiveYouTubeTitle(cleanNext, detectedStyle);
        setYtTitle(liveTitle);
        setYtDescription((prev) => syncDescriptionTitleLine(prev, liveTitle));
      }
    };

    const handleBatchItemScheduleEdit = (id: string, dateTimeStr: string) => {
      if (!dateTimeStr) return;
      const parsed = new Date(dateTimeStr).getTime();
      if (!Number.isFinite(parsed)) return;
      setBatchQueue((prev) =>
        prev.map((item) => (item.id === id ? { ...item, scheduledAt: parsed } : item))
      );
    };

    const handleRemoveBatchItem = (id: string) => {
      if (batchBusy) return;
      if (activeBatchItemId === id) {
        setActiveBatchItemId(null);
      }
      setBatchQueue((prev) =>
        recomputeQueueSchedules(
          prev.filter((item) => item.id !== id),
          batchStartDate,
          batchPublishTime,
          batchInterval
        )
      );
    };

    const handleClearCompletedBatch = () => {
      if (batchBusy) return;
      setBatchQueue((prev) =>
        recomputeQueueSchedules(
          prev.filter((item) => item.status !== 'scheduled'),
          batchStartDate,
          batchPublishTime,
          batchInterval
        )
      );
    };

    const handleClearAllBatch = () => {
      if (batchBusy) return;
      setActiveBatchItemId(null);
      setBatchQueue([]);
      setBatchNotice(null);
    };

    const updateBatchItemState = (id: string, patch: Partial<BatchQueueItem>) => {
      setBatchQueue((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    };

    const handleStopBatchOperation = () => {
      batchStopRequestedRef.current = true;
      batchAbortRef.current?.abort();
    };

    // STEP 2: Render Only (Single Item OR All Pending Items) — NEVER uploads to YouTube
    const runRenderOnlyTargets = async (targetIds: string[]) => {
      if (batchBusy) return;
      if (isExporting || isUploading) {
        onNotify(
          'error',
          'Wait for the active single video render/upload to finish before batch rendering.'
        );
        return;
      }

      const queueSnapshot = targetIds
        .map((id) => batchQueueRef.current.find((item) => item.id === id))
        .filter(
          (item): item is BatchQueueItem =>
            item !== undefined && item.status !== 'scheduled' && item.status !== 'uploading'
        );

      if (queueSnapshot.length === 0) {
        onNotify('error', 'No pending tracks to render.');
        return;
      }

      const controller = new AbortController();
      batchAbortRef.current = controller;
      batchStopRequestedRef.current = false;
      setBatchOpMode('rendering');
      setBatchNotice({
        type: 'info',
        message: `Rendering ${queueSnapshot.length} track${queueSnapshot.length > 1 ? 's' : ''} (Render Only — nothing will upload automatically).`,
      });

      try {
        const navWithWakeLock = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (navWithWakeLock.wakeLock) {
          wakeLockRef.current = await navWithWakeLock.wakeLock
            .request('screen')
            .catch(() => null);
        }

        let renderedCount = 0;

        for (const snapshot of queueSnapshot) {
          if (batchStopRequestedRef.current || controller.signal.aborted) break;

          const latestItem =
            batchQueueRef.current.find((it) => it.id === snapshot.id) ?? snapshot;
          if (latestItem.status === 'scheduled') continue;

          const previousStatus = latestItem.status;

          try {
            updateBatchItemState(latestItem.id, {
              status: 'rendering',
              progress: 1,
              stageLabel: 'Rendering with saved artwork & settings...',
              errorMessage: undefined,
            });

            const res = await onBatchRenderOnlyItem({
              item: latestItem,
              userApiKey: geminiApiKeyRef.current,
              signal: controller.signal,
              onProgress: (pct, stageLabel) => {
                updateBatchItemState(latestItem.id, {
                  status: 'rendering',
                  progress: pct,
                  stageLabel: stageLabel || `Rendering ${pct}%`,
                });
              },
            });

            if (batchStopRequestedRef.current || controller.signal.aborted) {
              updateBatchItemState(latestItem.id, {
                status: previousStatus === 'ready' ? 'ready' : 'pending',
                progress: 0,
                stageLabel: undefined,
              });
              break;
            }

            renderedCount += 1;
            updateBatchItemState(latestItem.id, {
              status: 'ready',
              progress: 100,
              stageLabel: 'Ready to Upload',
              renderedVideoBlob: res.videoBlob,
              renderedVideoFilename: res.filename,
              thumbnailBlob: res.thumbnailBlob,
              thumbnailPreviewUrl: res.thumbnailPreviewUrl,
              seo: res.seo,
              errorMessage: undefined,
            });
          } catch (err) {
            if (batchStopRequestedRef.current || controller.signal.aborted) {
              updateBatchItemState(latestItem.id, {
                status: previousStatus === 'ready' ? 'ready' : 'pending',
                progress: 0,
                stageLabel: undefined,
              });
              break;
            }

            const errMsg = err instanceof Error ? err.message : 'Render failed.';
            updateBatchItemState(latestItem.id, {
              status: 'error',
              progress: 0,
              stageLabel: undefined,
              errorMessage: errMsg,
            });
            onNotifyRef.current('error', `${latestItem.mainTopic}: ${errMsg}`);
          }
        }

        if (batchStopRequestedRef.current) {
          setBatchNotice({
            type: 'info',
            message: 'Rendering stopped. Completed videos remain Ready to Upload ✅.',
          });
        } else if (renderedCount > 0) {
          const msg = `Rendered ${renderedCount} video${renderedCount > 1 ? 's' : ''} — click "Upload Ready Videos to YouTube" when ready.`;
          setBatchNotice({ type: 'success', message: msg });
          onNotifyRef.current('success', msg);
        }
      } finally {
        batchAbortRef.current = null;
        setBatchOpMode('idle');
        if (wakeLockRef.current) {
          await wakeLockRef.current.release().catch(() => {});
          wakeLockRef.current = null;
        }
      }
    };

    // STEP 3: Separate Upload-Only Runner (Strictly for Ready to Upload ✅ items)
    const runUploadReadyTargets = async (targetIds: string[]) => {
      if (batchBusy) return;
      if (isExporting || isUploading) {
        onNotify(
          'error',
          'Wait for the active single video render/upload to finish before uploading ready videos.'
        );
        return;
      }

      const readySnapshot = targetIds
        .map((id) => batchQueueRef.current.find((item) => item.id === id))
        .filter(
          (item): item is BatchQueueItem =>
            item !== undefined &&
            item.status === 'ready' &&
            Boolean(item.renderedVideoBlob) &&
            Boolean(item.thumbnailBlob)
        );

      if (readySnapshot.length === 0) {
        onNotify('error', 'No rendered videos are Ready to Upload yet.');
        return;
      }

      try {
        const preAuth = await ensureValidYouTubeAccessToken();
        if (!preAuth?.accessToken) {
          const msg = 'Connect your YouTube channel first before uploading.';
          setBatchNotice({ type: 'error', message: msg });
          onNotify('error', msg);
          return;
        }
        setAccessToken(preAuth.accessToken);
        if (preAuth.channelTitle) setChannelTitle(preAuth.channelTitle);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'YouTube session expired. Reconnect before uploading.';
        setAccessToken(null);
        setBatchNotice({ type: 'error', message: msg });
        onNotify('error', msg);
        return;
      }

      const controller = new AbortController();
      batchAbortRef.current = controller;
      batchStopRequestedRef.current = false;
      setBatchOpMode('uploading');
      setBatchNotice({
        type: 'info',
        message: `Uploading ${readySnapshot.length} ready video${readySnapshot.length > 1 ? 's' : ''} to YouTube sequentially...`,
      });

      try {
        const navWithWakeLock = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (navWithWakeLock.wakeLock) {
          wakeLockRef.current = await navWithWakeLock.wakeLock
            .request('screen')
            .catch(() => null);
        }

        let uploadedCount = 0;

        for (const snapshot of readySnapshot) {
          if (batchStopRequestedRef.current || controller.signal.aborted) break;

          const latestItem =
            batchQueueRef.current.find((it) => it.id === snapshot.id) ?? snapshot;
          if (
            latestItem.status !== 'ready' ||
            !latestItem.renderedVideoBlob ||
            !latestItem.thumbnailBlob
          ) {
            continue;
          }

          try {
            const validAuth = await ensureValidYouTubeAccessToken();
            if (!validAuth?.accessToken) {
              throw new Error('YouTube OAuth session expired. Reconnect and resume upload.');
            }
            setAccessToken(validAuth.accessToken);
            if (validAuth.channelTitle) setChannelTitle(validAuth.channelTitle);

            updateBatchItemState(latestItem.id, {
              status: 'uploading',
              progress: 2,
              stageLabel: 'Uploading video to YouTube...',
              errorMessage: undefined,
            });

            const safeScheduleMs = Math.max(
              latestItem.scheduledAt,
              Date.now() + 3 * 60 * 1000
            );
            const publishAtIso = new Date(safeScheduleMs).toISOString();

            const seoTitle =
              latestItem.seo?.title?.trim() ||
              buildLiveYouTubeTitle(latestItem.mainTopic, latestItem.detectedStyle);
            const seoDescription =
              latestItem.seo?.description?.trim() || buildMasterDescription(seoTitle);
            const seoTags =
              latestItem.seo?.tags && latestItem.seo.tags.length > 0
                ? latestItem.seo.tags
                : [...SHIVA_MASTER_TAGS];

            const uploadRes = await uploadVideoToYouTube({
              accessToken: validAuth.accessToken,
              videoBlob: latestItem.renderedVideoBlob,
              title: seoTitle,
              description: seoDescription,
              tags: seoTags,
              privacyStatus: 'private',
              publishAt: publishAtIso,
              categoryId,
              locationDescription: videoLocation,
              location: selectedCoords,
              signal: controller.signal,
              onProgress: (pct) => {
                updateBatchItemState(latestItem.id, {
                  status: 'uploading',
                  progress: pct,
                  stageLabel: `Uploading ${pct}%`,
                });
              },
            });

            updateBatchItemState(latestItem.id, {
              status: 'uploading',
              progress: 100,
              stageLabel: 'Applying 1280×720 thumbnail...',
            });

            const thumbRes = await uploadYouTubeThumbnail({
              accessToken: validAuth.accessToken,
              videoId: uploadRes.videoId,
              thumbnailBlob: latestItem.thumbnailBlob,
              signal: controller.signal,
            });

            uploadedCount += 1;
            // Release renderedVideoBlob & thumbnailBlob memory right after upload completes
            updateBatchItemState(latestItem.id, {
              status: 'scheduled',
              scheduledAt: safeScheduleMs,
              progress: 100,
              stageLabel: thumbRes.ok
                ? 'Scheduled on YouTube'
                : 'Scheduled (thumbnail skipped)',
              renderedVideoBlob: null,
              thumbnailBlob: null,
              videoId: uploadRes.videoId,
              studioUrl: uploadRes.studioUrl,
              watchUrl: uploadRes.watchUrl,
            });

            if (thumbRes.quotaExceeded) {
              const quotaMsg =
                'Daily YouTube API quota reached. Ready videos are saved—resume uploading tomorrow.';
              setBatchNotice({ type: 'warning', message: quotaMsg });
              onNotifyRef.current('error', quotaMsg);
              break;
            }
          } catch (err) {
            if (batchStopRequestedRef.current || controller.signal.aborted) {
              updateBatchItemState(latestItem.id, {
                status: 'ready',
                progress: 100,
                stageLabel: 'Ready to Upload',
              });
              break;
            }

            if (isYouTubeQuotaError(err)) {
              const quotaMsg =
                'Daily YouTube API quota reached. Ready videos are saved—resume uploading tomorrow.';
              updateBatchItemState(latestItem.id, {
                status: 'ready',
                progress: 100,
                stageLabel: 'Ready to Upload',
                errorMessage: undefined,
              });
              setBatchNotice({ type: 'warning', message: quotaMsg });
              onNotifyRef.current('error', quotaMsg);
              break;
            }

            const errMsg = err instanceof Error ? err.message : 'Upload failed.';
            if (/expired|reconnect/i.test(errMsg)) {
              clearYouTubeCredentials();
              setAccessToken(null);
              setChannelTitle(null);
              updateBatchItemState(latestItem.id, {
                status: 'ready',
                progress: 100,
                stageLabel: 'Ready to Upload',
              });
              setBatchNotice({ type: 'error', message: errMsg });
              onNotifyRef.current('error', errMsg);
              break;
            }

            updateBatchItemState(latestItem.id, {
              status: 'ready',
              progress: 100,
              stageLabel: 'Ready to Upload',
              errorMessage: errMsg,
            });
            onNotifyRef.current('error', `${latestItem.mainTopic}: ${errMsg}`);
          }
        }

        if (batchStopRequestedRef.current) {
          setBatchNotice({
            type: 'info',
            message: 'Upload paused. Remaining Ready videos are saved for later upload.',
          });
        } else if (uploadedCount > 0) {
          setBatchNotice((prev) =>
            prev?.type === 'warning' || prev?.type === 'error'
              ? prev
              : {
                  type: 'success',
                  message: `Scheduled ${uploadedCount} ready video${uploadedCount > 1 ? 's' : ''} on YouTube ✅`,
                }
          );
        }
      } finally {
        batchAbortRef.current = null;
        setBatchOpMode('idle');
        if (wakeLockRef.current) {
          await wakeLockRef.current.release().catch(() => {});
          wakeLockRef.current = null;
        }
      }
    };

    const videoSizeMb = renderedVideo
      ? (renderedVideo.blob.size / (1024 * 1024)).toFixed(1)
      : null;

    const batchPendingCount = batchQueue.filter(
      (i) => i.status === 'pending' || i.status === 'error'
    ).length;
    const batchReadyCount = batchQueue.filter((i) => i.status === 'ready').length;
    const batchScheduledCount = batchQueue.filter((i) => i.status === 'scheduled').length;

    return (
      <aside className="order-4 lg:order-none lg:col-auto lg:col-end-[-1] lg:row-start-1 lg:row-span-2 w-full max-w-full lg:w-[320px] xl:w-[355px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0A0E18]/85 backdrop-blur-xl flex flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto studio-scroll">
        <div className="p-4 sm:p-5 space-y-5">
          {/* Panel Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Youtube className="w-4 h-4 text-[#FF6B00] shrink-0" />
              <h2 className="text-xs font-semibold text-white tracking-wide truncate">
                AI SEO & YouTube Upload
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close YouTube Studio panel"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 1. Gemini Auto-SEO & Preset */}
          <section className="space-y-3 pt-3 border-t border-white/10">
            <form onSubmit={handleGenerateSeo} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="yt-theme-topic" className="block text-xs font-medium text-slate-300">
                  Main Topic
                </label>
                {seoLoading ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00F0FF]/10 border border-[#00F0FF]/35 text-[10px] font-medium text-[#00F0FF]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Auto-generating SEO...</span>
                  </span>
                ) : seoUpdated && !seoError ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>SEO Auto-Updated ✓</span>
                  </span>
                ) : null}
              </div>

              <input
                id="yt-theme-topic"
                type="text"
                value={themeTopic}
                onChange={(e) => handleMainTopicChange(e.target.value)}
                placeholder="Type Main Topic (e.g. Mahakal Ka Raudra Roop)"
                className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF]"
              />

              {/* Detected Style Badge + Quick-Override Style Pills */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 font-medium">
                    <span className="text-slate-400">Detected Style:</span>
                    <span className="text-[#FF8C38]">{detectedStyle}</span>
                  </span>
                  {audioAnalysis && (
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {audioAnalysis.bpm} BPM
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SHIVA_MUSIC_STYLES.map((styleOpt) => {
                    const active = detectedStyle === styleOpt;
                    return (
                      <button
                        key={styleOpt}
                        type="button"
                        onClick={() => handlePickStyle(styleOpt)}
                        className={`px-2 py-1 rounded-full border text-[10px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#FF6B00]/60 bg-[#FF6B00]/20 text-[#FF9B4E]'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {styleOpt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Divine Scene Pills + Auto-Evolve + Custom Backgrounds */}
              <div className="p-2.5 rounded-lg bg-[#07090F] border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-slate-300">Divine Animation Scene</span>
                  <label className="inline-flex items-center gap-1.5 text-[10px] text-[#00F0FF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoEvolveScenes}
                      onChange={(e) => onToggleAutoEvolveScenes(e.target.checked)}
                      className="accent-[#00F0FF] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>Auto-Evolve Scenes During Video</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectSceneMode('auto')}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold transition-colors cursor-pointer ${
                      sceneMode === 'auto'
                        ? 'border-[#00F0FF]/60 bg-[#00F0FF]/18 text-[#00F0FF]'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Auto Match
                  </button>
                  {DIVINE_SCENES.map((sc) => {
                    const isSelected =
                      sceneMode === sc.id ||
                      (sceneMode === 'auto' && resolvedSceneId === sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onSelectSceneMode(sc.id)}
                        title={sc.name}
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#FF6B00]/65 bg-[#FF6B00]/20 text-[#FF9B4E]'
                            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sc.shortName}
                      </button>
                    );
                  })}
                </div>

                <input
                  ref={panelBgImagesInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onAddCustomBackgrounds(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => panelBgImagesInputRef.current?.click()}
                  className="w-full px-2.5 py-1.5 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3 h-3 text-[#00F0FF]" />
                  <span>
                    {customBgCount > 0
                      ? `+ Add Custom Background Images (${customBgCount} active)`
                      : '+ Add Custom Background Images'}
                  </span>
                </button>
              </div>

              <button
                type="submit"
                disabled={seoLoading}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/12 hover:bg-[#00F0FF]/20 disabled:opacity-45 text-xs font-semibold text-[#00F0FF] flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                {seoLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Generating Viral SEO...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Generate SEO & Preset</span>
                  </>
                )}
              </button>
            </form>

            {seoError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-red-950/75 border border-red-500/45 flex items-start gap-2 text-[11px] text-red-200 leading-relaxed"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>{seoError}</span>
              </div>
            )}

            {seoSummary && !seoError && (
              <p className="text-[11px] text-slate-400 truncate">
                Applied <span className="text-[#00F0FF]">·</span> {seoSummary}
              </p>
            )}

            {/* Collapsible Gemini API Key Fallback (for Vercel / static deploys) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setGeminiKeyOpen((v) => !v)}
                className="w-full flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200 py-1 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  {geminiKeyOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>Gemini API Key (Vercel / Custom)</span>
                </span>
                <span
                  className={
                    hasConfiguredClientGeminiKey ? 'text-emerald-400 font-medium' : 'text-slate-500'
                  }
                >
                  {geminiApiKey.trim()
                    ? 'Saved'
                    : hasConfiguredClientGeminiKey
                      ? 'Env Active'
                      : 'Optional'}
                </span>
              </button>

              {geminiKeyOpen && (
                <div className="mt-1.5 p-2.5 rounded-lg bg-[#07090F] border border-white/10 space-y-2">
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Calls Gemini directly from browser (no backend needed on Vercel). Saved locally
                    in your browser.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="password"
                      value={geminiKeyDraft}
                      onChange={(e) => setGeminiKeyDraft(e.target.value)}
                      placeholder="AIzaSy..."
                      aria-label="Gemini API Key"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#0A0E18] border border-white/15 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00F0FF]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGeminiKey}
                      className="px-2.5 py-1.5 rounded-md bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 border border-[#00F0FF]/35 text-[11px] font-semibold text-[#00F0FF] shrink-0 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                  {geminiKeySavedNotice && (
                    <p className="text-[10px] text-emerald-400">Gemini API key saved locally.</p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 2. Rendered Video Status */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <input
              ref={panelAudioInputRef}
              type="file"
              accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.mov,.webm,.mkv,audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onAudioUpload(file);
              }}
            />

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-300">Ready Video File</span>
              {isExporting ? (
                <span className="font-mono text-[11px] text-[#00F0FF] tabular-nums">
                  {exportProgress}%
                </span>
              ) : renderedVideo ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-semibold text-emerald-300">
                  Video Ready for YouTube ✓
                </span>
              ) : renderCancelled ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-500/40 text-[10px] font-semibold text-amber-200">
                  Render Cancelled
                </span>
              ) : null}
            </div>

            {isExporting ? (
              <div className="p-3 rounded-lg bg-[#07090F] border border-[#00F0FF]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#00F0FF] font-medium min-w-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="truncate font-mono tabular-nums">
                      Rendering Video: {exportProgress}%...
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelExport}
                    className="px-2 py-0.5 rounded border border-white/15 bg-white/[0.05] hover:bg-red-500/20 hover:border-red-500/40 text-[10px] text-slate-300 hover:text-red-200 transition-colors cursor-pointer shrink-0"
                  >
                    Cancel Render
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#FF6B00] to-[#00F0FF] transition-all duration-150"
                    style={{ width: `${Math.max(2, exportProgress)}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400">
                  Rendering quietly in background — play, scrub &amp; edit SEO freely.
                </p>
              </div>
            ) : renderedVideo ? (
              <div className="p-3 rounded-lg bg-white/[0.04] border border-emerald-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-emerald-300">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{renderedVideo.filename}</span>
                  </div>
                  {videoSizeMb && (
                    <span className="font-mono text-[11px] text-[#00F0FF] tabular-nums shrink-0">
                      {videoSizeMb} MB
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onDownloadRendered}
                    className="px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#00F0FF]" />
                    <span>Download Copy</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasAudio}
                    onClick={onRenderVideo}
                    className="px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-slate-300 hover:text-white disabled:opacity-40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#FF8C38]" />
                    <span>Re-Render</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (panelAudioInputRef.current) {
                      panelAudioInputRef.current.value = '';
                    }
                    panelAudioInputRef.current?.click();
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-[11px] font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#00F0FF]" />
                  <span>Upload New MP4 / Audio</span>
                </button>
              </div>
            ) : (
              <div
                className={`p-3 rounded-lg space-y-2.5 border ${
                  renderCancelled
                    ? 'bg-amber-950/20 border-amber-500/30'
                    : 'bg-[#07090F] border-white/10'
                }`}
              >
                <p
                  className={`text-[11px] leading-relaxed ${
                    renderCancelled ? 'text-amber-200/90' : 'text-slate-400'
                  }`}
                >
                  {renderCancelled
                    ? 'Render Cancelled — your track remains playable in the preview player. Click Start Render Video or upload a new track below.'
                    : 'Ready when you are — preview and adjust your Shiva visuals first, then click Start Render Video.'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!hasAudio}
                    onClick={onRenderVideo}
                    className="px-2.5 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Start Render Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (panelAudioInputRef.current) {
                        panelAudioInputRef.current.value = '';
                      }
                      panelAudioInputRef.current?.click();
                    }}
                    className="px-2.5 py-2 rounded-lg bg-[#00F0FF]/12 hover:bg-[#00F0FF]/22 border border-[#00F0FF]/35 text-[11px] font-semibold text-[#00F0FF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Upload MP4 / Audio</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. YouTube OAuth Settings */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">YouTube Channel</span>
              <span
                className={`flex items-center gap-1 text-[11px] font-medium ${
                  accessToken ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {accessToken ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Connected to YouTube ✓</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" />
                    <span>Not Connected</span>
                  </>
                )}
              </span>
            </div>

            {accessToken && channelTitle && (
              <div className="px-3 py-2 rounded-lg bg-emerald-950/35 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-emerald-200 font-medium truncate">{channelTitle}</span>
                <span className="text-[10px] text-emerald-400 shrink-0">Auto-Refresh On</span>
              </div>
            )}

            {inIframe && !accessToken && (
              <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-500/35 text-[11px] text-amber-200 space-y-1.5 leading-relaxed">
                <p>
                  Running inside an embedded preview iframe. Connecting opens Google Login in a
                  new tab — or open the app in a full tab if your browser blocks popups.
                </p>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#00F0FF] hover:underline"
                >
                  <span>Open App in New Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {connectingYt ? (
              <div className="p-3 rounded-lg bg-[#07090F] border border-[#00F0FF]/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#00F0FF] font-medium min-w-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="truncate">
                      Waiting for Google Sign-In ({connectSecondsLeft}s)...
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelConnect}
                    className="px-2.5 py-1 rounded border border-white/15 bg-white/[0.05] hover:bg-red-500/20 hover:border-red-500/40 text-[11px] text-slate-300 hover:text-red-200 transition-colors cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Complete login in the browser tab, then close it and return here — your channel
                  will connect automatically.
                </p>
                <a
                  href={youtubeAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FF8C38] hover:underline"
                >
                  <span>Open Google Login Tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnectYouTube}
                  className="flex-1 px-3.5 py-2 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.11] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Youtube className="w-3.5 h-3.5 text-[#FF6B00]" />
                  <span>{accessToken ? 'Reconnect YouTube' : 'Connect YouTube'}</span>
                </button>

                {accessToken && (
                  <button
                    type="button"
                    onClick={() => {
                      clearYouTubeCredentials();
                      setAccessToken(null);
                      setChannelTitle(null);
                      setConnectError(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                )}
              </div>
            )}

            {!accessToken && (
              <div className="pt-1 space-y-1.5">
                <label
                  htmlFor="yt-connection-code"
                  className="block text-[10px] text-slate-400"
                >
                  Switched apps manually? Paste Connection Code:
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="yt-connection-code"
                    type="text"
                    value={connectionCodeInput}
                    onChange={(e) => {
                      setConnectionCodeInput(e.target.value);
                      if (connectError) setConnectError(null);
                    }}
                    placeholder="Paste Connection Code..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#07090F] border border-white/15 text-[11px] font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00F0FF]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyConnectionCode}
                    className="px-2.5 py-1.5 rounded-md bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 border border-[#00F0FF]/35 text-[11px] font-semibold text-[#00F0FF] shrink-0 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}

            {connectError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/40 flex items-start gap-2 text-[11px] text-red-200 leading-relaxed"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>{connectError}</span>
              </div>
            )}
          </section>

          {/* 4. YouTube Upload Form */}
          <section className="space-y-3 pt-3 border-t border-white/10 pb-2">
            <h3 className="text-xs font-semibold text-slate-300">Video Metadata</h3>

            <div>
              <label htmlFor="yt-title-input" className="block text-[11px] text-slate-400 mb-1">
                YouTube Title
              </label>
              <input
                id="yt-title-input"
                type="text"
                maxLength={100}
                value={ytTitle}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setYtTitle(nextTitle);
                  setYtDescription((prev) => syncDescriptionTitleLine(prev, nextTitle));
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div>
              <label htmlFor="yt-desc-input" className="block text-[11px] text-slate-400 mb-1">
                Description
              </label>
              <textarea
                id="yt-desc-input"
                rows={6}
                value={ytDescription}
                onChange={(e) => setYtDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF] studio-scroll resize-y"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="yt-tags-input" className="block text-[11px] text-slate-400">
                  Tags (comma-separated)
                </label>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    ytTagsText.length >= 490 ? 'text-red-400' : 'text-slate-500'
                  }`}
                >
                  {ytTagsText.length}/490
                </span>
              </div>
              <input
                id="yt-tags-input"
                type="text"
                value={ytTagsText}
                onChange={(e) => setYtTagsText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="yt-privacy" className="block text-[11px] text-slate-400 mb-1">
                  Privacy
                </label>
                <select
                  id="yt-privacy"
                  value={privacyStatus}
                  onChange={(e) => setPrivacyStatus(e.target.value as YouTubePrivacyStatus)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </div>

              <div>
                <label htmlFor="yt-category" className="block text-[11px] text-slate-400 mb-1">
                  Category
                </label>
                <select
                  id="yt-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                >
                  <option value="10">Music (10)</option>
                  <option value="24">Entertainment (24)</option>
                  <option value="22">People & Blogs (22)</option>
                </select>
              </div>
            </div>

            {/* Video Location (Defaults to India + Sacred Presets) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="yt-location-input"
                  className="flex items-center gap-1.5 text-[11px] text-slate-400"
                >
                  <MapPin className="w-3 h-3 text-[#FF8C38]" />
                  <span>Video Location</span>
                </label>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {selectedCoords.latitude.toFixed(4)}, {selectedCoords.longitude.toFixed(4)}
                </span>
              </div>
              <input
                id="yt-location-input"
                type="text"
                value={videoLocation}
                onChange={(e) => {
                  const val = e.target.value;
                  setVideoLocation(val);
                  const matched = SACRED_LOCATIONS.find(
                    (loc) => loc.label.toLowerCase() === val.trim().toLowerCase()
                  );
                  if (matched) {
                    setSelectedCoords({
                      latitude: matched.latitude,
                      longitude: matched.longitude,
                    });
                  }
                }}
                placeholder="India"
                className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF]"
              />
              <div className="flex flex-wrap gap-1.5">
                {SACRED_LOCATIONS.map((loc) => {
                  const active =
                    videoLocation.trim().toLowerCase() === loc.label.toLowerCase() &&
                    selectedCoords.latitude === loc.latitude &&
                    selectedCoords.longitude === loc.longitude;
                  return (
                    <button
                      key={loc.label}
                      type="button"
                      onClick={() => {
                        setVideoLocation(loc.label);
                        setSelectedCoords({
                          latitude: loc.latitude,
                          longitude: loc.longitude,
                        });
                      }}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#FF6B00]/65 bg-[#FF6B00]/20 text-[#FF9B4E]'
                          : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {loc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* YouTube Thumbnail (Auto-Generated 1280x720) */}
            <div className="p-3 rounded-lg bg-[#07090F] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-200 truncate">
                  YouTube Thumbnail (Auto-Generated 1280×720)
                </span>
                {thumbnailSizeKb !== null && (
                  <span className="font-mono text-[10px] text-[#00F0FF] tabular-nums shrink-0">
                    {isCustomThumbnail ? 'Custom · ' : ''}
                    {thumbnailSizeKb} KB
                  </span>
                )}
              </div>

              <div className="relative aspect-video w-full rounded-md overflow-hidden border border-white/15 bg-[#05070C]">
                {thumbnailPreviewUrl ? (
                  <img
                    src={thumbnailPreviewUrl}
                    alt="Auto-generated 1280x720 YouTube thumbnail preview"
                    className="w-full h-full object-cover block"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-500">
                    Generating 1280×720 preview...
                  </div>
                )}
                {thumbnailBusy && (
                  <div className="absolute inset-0 bg-[#05070C]/45 backdrop-blur-[1px] flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-[#00F0FF]" />
                  </div>
                )}
              </div>

              <input
                ref={customThumbInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleUploadCustomThumbnailFile(file);
                }}
              />

              <div className="flex flex-wrap items-center gap-1.5">
                {vaultStats.totalCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomThumbnail(false);
                      onShuffleVaultArtwork();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#FF6B00]/16 hover:bg-[#FF6B00]/26 border border-[#FF6B00]/45 text-[11px] font-semibold text-[#FFB275] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3 text-[#FF8C38] shrink-0" />
                    <span>
                      Shuffle Artwork ({vaultStats.unusedCount} Unused / {vaultStats.totalCount})
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShuffleThumbnail}
                  className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3 h-3 text-[#FF8C38] shrink-0" />
                  <span>Shuffle Design</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (customThumbInputRef.current) {
                      customThumbInputRef.current.value = '';
                    }
                    customThumbInputRef.current?.click();
                  }}
                  className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3 h-3 text-[#00F0FF] shrink-0" />
                  <span>Upload Custom Image</span>
                </button>
                {isCustomThumbnail && (
                  <button
                    type="button"
                    onClick={() => setIsCustomThumbnail(false)}
                    className="w-full px-2.5 py-1 rounded-md border border-[#00F0FF]/35 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/18 text-[10px] font-medium text-[#00F0FF] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Auto</span>
                  </button>
                )}
              </div>
            </div>

            {isUploading && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    {uploadStage === 'applying-thumbnail'
                      ? 'Applying Auto-Thumbnail...'
                      : 'Uploading Video...'}
                  </span>
                  <span className="font-mono text-[#00F0FF] tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#FF6B00] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isUploading}
              onClick={() => void handleUploadToYouTube()}
              className={`w-full px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                renderedVideo && accessToken && !isExporting
                  ? 'bg-[#FF6B00] hover:bg-[#FF8124] text-white shadow-[0_0_20px_rgba(255,107,0,0.28)]'
                  : 'bg-[#FF6B00]/35 hover:bg-[#FF6B00]/50 border border-[#FF6B00]/40 text-orange-100'
              }`}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    {uploadStage === 'applying-thumbnail'
                      ? 'Applying Auto-Thumbnail...'
                      : `Uploading Video... ${uploadProgress}%`}
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>Upload Directly to YouTube</span>
                </>
              )}
            </button>

            {waitingForRenderNotice && isExporting && (
              <div
                role="status"
                className="p-2.5 rounded-lg bg-[#00F0FF]/10 border border-[#00F0FF]/35 flex items-start gap-2 text-[11px] text-[#B8FAFF] leading-relaxed"
              >
                <Loader2 className="w-3.5 h-3.5 text-[#00F0FF] animate-spin shrink-0 mt-0.5" />
                <span>
                  Finishing video render ({exportProgress}%) — will be ready in a few seconds...
                </span>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-red-950/70 border border-red-500/40 flex items-start gap-2 text-[11px] text-red-200 leading-relaxed"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadResult && (
              <div className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {thumbnailPublishNote?.status === 'success'
                      ? thumbnailPublishNote.message
                      : 'Published to YouTube'}
                  </span>
                </div>
                {thumbnailPublishNote?.status === 'warning' && (
                  <p className="text-[11px] text-amber-200/95 bg-amber-950/45 border border-amber-500/35 rounded-md px-2.5 py-1.5 leading-relaxed">
                    {thumbnailPublishNote.message}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <a
                    href={uploadResult.studioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#00F0FF] hover:underline flex items-center gap-1 font-medium"
                  >
                    <span>Open in YouTube Studio</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={uploadResult.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-300 hover:text-white hover:underline flex items-center gap-1"
                  >
                    <span>Watch Video</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}
          </section>

          {/* 5. Collapsible Batch Queue & Auto-Schedule (3-Step Manual Workflow) */}
          <section className="pt-3 border-t border-white/10 pb-2">
            <button
              type="button"
              onClick={() => setBatchOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer group"
            >
              <span className="flex items-center gap-2 min-w-0">
                {batchOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <ListVideo className="w-3.5 h-3.5 text-[#FF8C38] shrink-0" />
                <span className="text-xs font-semibold text-slate-200 group-hover:text-white truncate">
                  Batch Queue &amp; Auto-Schedule (Up to 10)
                </span>
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[10px] text-[#00F0FF] shrink-0 tabular-nums">
                {batchQueue.length}/{MAX_BATCH_VIDEOS}
              </span>
            </button>

            {batchOpen && (
              <div className="mt-2.5 p-3 rounded-lg bg-[#07090F] border border-white/10 space-y-3">
                {/* 3-Step Flow Guide */}
                <div className="grid grid-cols-3 gap-1 text-[9px] font-semibold text-center">
                  <div className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10 text-[#00F0FF]">
                    1. Select &amp; Setup
                  </div>
                  <div className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10 text-[#FFB275]">
                    2. Render Only
                  </div>
                  <div className="px-1.5 py-1 rounded bg-white/[0.05] border border-white/10 text-emerald-300">
                    3. Upload Ready
                  </div>
                </div>

                <input
                  ref={batchFilesInputRef}
                  type="file"
                  accept="audio/*,video/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.mov,.webm,.mkv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleAddBatchFiles(e.target.files);
                    e.target.value = '';
                  }}
                />

                {/* Step 1: Multi-file Picker + Schedule Config */}
                <button
                  type="button"
                  disabled={batchBusy || batchQueue.length >= MAX_BATCH_VIDEOS}
                  onClick={() => batchFilesInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-lg bg-[#00F0FF]/12 hover:bg-[#00F0FF]/20 disabled:opacity-40 disabled:cursor-not-allowed border border-[#00F0FF]/35 text-[11px] font-semibold text-[#00F0FF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {batchQueue.length >= MAX_BATCH_VIDEOS
                      ? `Queue Full (${MAX_BATCH_VIDEOS}/${MAX_BATCH_VIDEOS} Videos)`
                      : 'Select Multiple MP3 / MP4 Files (Up to 10)'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="batch-start-date"
                      className="block text-[10px] text-slate-400 mb-1"
                    >
                      Start Date
                    </label>
                    <input
                      id="batch-start-date"
                      type="date"
                      disabled={batchBusy}
                      value={batchStartDate}
                      onChange={(e) =>
                        updateBatchScheduleConfig(
                          e.target.value,
                          batchPublishTime,
                          batchInterval
                        )
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#0A0E18] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="batch-publish-time"
                      className="block text-[10px] text-slate-400 mb-1"
                    >
                      Publish Time
                    </label>
                    <input
                      id="batch-publish-time"
                      type="time"
                      disabled={batchBusy}
                      value={batchPublishTime}
                      onChange={(e) =>
                        updateBatchScheduleConfig(
                          batchStartDate,
                          e.target.value,
                          batchInterval
                        )
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#0A0E18] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="batch-interval"
                    className="block text-[10px] text-slate-400 mb-1"
                  >
                    Schedule Interval
                  </label>
                  <select
                    id="batch-interval"
                    disabled={batchBusy}
                    value={batchInterval}
                    onChange={(e) =>
                      updateBatchScheduleConfig(
                        batchStartDate,
                        batchPublishTime,
                        e.target.value as BatchScheduleInterval
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#0A0E18] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] disabled:opacity-50"
                  >
                    <option value="1d">Every 1 Day</option>
                    <option value="2d">Every 2 Days</option>
                    <option value="12h">Every 12 Hours</option>
                  </select>
                </div>

                <p className="text-[10px] text-slate-400 bg-white/[0.03] border border-white/10 rounded-md px-2.5 py-1.5 leading-relaxed">
                  Tip: Click any song card below to load &amp; play it on the player, customize
                  its Shiva artwork/effects, then Render Only before uploading ready videos.
                </p>

                {/* Interactive Queue List */}
                {batchQueue.length > 0 && (
                  <div className="space-y-2 max-h-[360px] overflow-y-auto studio-scroll pr-0.5">
                    {batchQueue.map((item, idx) => {
                      const sizeMb = (item.fileSizeBytes / (1024 * 1024)).toFixed(1);
                      const isProcessing =
                        item.status === 'rendering' || item.status === 'uploading';
                      const isSelected = item.id === activeBatchItemId;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => void handleSelectBatchCard(item)}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              void handleSelectBatchCard(item);
                            }
                          }}
                          className={`p-2.5 rounded-md border space-y-2 transition-colors cursor-pointer select-none ${
                            isSelected
                              ? 'bg-[#091628] border-[#00F0FF] ring-1 ring-[#00F0FF]/50 shadow-[0_0_14px_rgba(0,240,255,0.2)]'
                              : isProcessing
                                ? 'bg-[#091322] border-[#00F0FF]/55'
                                : item.status === 'ready'
                                  ? 'bg-cyan-950/20 border-cyan-500/40 hover:border-cyan-400/70'
                                  : item.status === 'scheduled'
                                    ? 'bg-emerald-950/30 border-emerald-500/35'
                                    : item.status === 'error'
                                      ? 'bg-red-950/35 border-red-500/40'
                                      : 'bg-[#0A0E18] border-white/10 hover:border-[#00F0FF]/45 hover:bg-white/[0.03]'
                          }`}
                        >
                          {/* Clickable Card Header Row */}
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <span
                                className={`font-mono text-[10px] shrink-0 px-1.5 py-0.5 rounded ${
                                  isSelected
                                    ? 'bg-[#00F0FF] text-[#050811] font-bold'
                                    : 'bg-white/[0.06] text-slate-300'
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <span
                                className={`text-[11px] font-semibold truncate ${
                                  isSelected ? 'text-[#00F0FF]' : 'text-white'
                                }`}
                              >
                                {item.mainTopic.trim() || item.fileName}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={batchBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleSelectBatchCard(item);
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#00F0FF]/20 border border-[#00F0FF]/50 text-[#00F0FF]'
                                    : 'bg-white/[0.08] hover:bg-[#00F0FF]/20 border border-white/15 hover:border-[#00F0FF]/45 text-slate-200 hover:text-[#00F0FF]'
                                }`}
                              >
                                {isSelected ? 'Selected ✓' : 'Select / Play'}
                              </button>
                              {!isProcessing && (
                                <button
                                  type="button"
                                  disabled={batchBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveBatchItem(item.id);
                                  }}
                                  aria-label={`Remove ${item.fileName}`}
                                  className="p-1 rounded text-slate-400 hover:text-red-300 hover:bg-red-500/15 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Editable Main Topic Sub-Row (only the input stops propagation) */}
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 shrink-0">
                              Topic
                            </span>
                            <input
                              type="text"
                              disabled={batchBusy || item.status === 'scheduled'}
                              value={item.mainTopic}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleBatchTopicEdit(item.id, e.target.value)}
                              aria-label={`Main topic for track ${idx + 1}`}
                              className="flex-1 min-w-0 px-2 py-1 rounded bg-[#07090F] border border-white/10 text-[11px] font-medium text-white focus:outline-none focus:border-[#00F0FF] disabled:opacity-70"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                            <span className="text-slate-400 truncate max-w-[145px]">
                              {item.fileName} · {sizeMb} MB
                            </span>
                            <span className="text-[#FF9B4E] truncate max-w-[125px]">
                              {item.vaultArtworkId ? 'Vault Art' : item.artworkId || 'Shiva Art'} ·{' '}
                              {item.detectedStyle.split(' ')[0]}
                            </span>
                          </div>

                          {/* Per-Item Editable Schedule Date & Time */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                            <span className="inline-flex items-center gap-1 text-[#FFB275] shrink-0">
                              <CalendarClock className="w-3 h-3 shrink-0" />
                              <span>{formatScheduledBadge(item.scheduledAt)}</span>
                            </span>
                            {item.status !== 'scheduled' && (
                              <input
                                type="datetime-local"
                                disabled={batchBusy}
                                value={toLocalDateTimeInputValue(item.scheduledAt)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  handleBatchItemScheduleEdit(item.id, e.target.value)
                                }
                                aria-label={`Schedule time for track ${idx + 1}`}
                                className="px-1.5 py-0.5 rounded bg-[#07090F] border border-white/10 text-[10px] text-slate-200 focus:outline-none focus:border-[#00F0FF] max-w-[148px]"
                              />
                            )}
                          </div>

                          {/* Status Pill + Per-Item Action Buttons */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold ${
                                item.status === 'scheduled'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : item.status === 'ready'
                                    ? 'bg-cyan-500/20 text-cyan-200'
                                    : item.status === 'rendering'
                                      ? 'bg-[#00F0FF]/15 text-[#00F0FF]'
                                      : item.status === 'uploading'
                                        ? 'bg-[#FF6B00]/20 text-[#FF9B4E]'
                                        : item.status === 'error'
                                          ? 'bg-red-500/20 text-red-300'
                                          : 'bg-white/[0.06] text-slate-300'
                              }`}
                            >
                              {item.status === 'pending' && 'Pending'}
                              {item.status === 'rendering' && (
                                <>
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  <span>Rendering... {item.progress}%</span>
                                </>
                              )}
                              {item.status === 'ready' && 'Ready to Upload ✅'}
                              {item.status === 'uploading' && (
                                <>
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  <span>
                                    {item.stageLabel || `Uploading... ${item.progress}%`}
                                  </span>
                                </>
                              )}
                              {item.status === 'scheduled' && 'Scheduled on YouTube ✅'}
                              {item.status === 'error' && 'Error'}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {isSelected && (
                                <span className="px-1.5 py-0.5 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[9px] font-semibold text-[#00F0FF]">
                                  Loaded in Player
                                </span>
                              )}

                              {(item.status === 'pending' ||
                                item.status === 'error' ||
                                item.status === 'ready') && (
                                <button
                                  type="button"
                                  disabled={batchBusy || isExporting || isUploading}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void runRenderOnlyTargets([item.id]);
                                  }}
                                  className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-40 border border-white/15 text-[10px] font-semibold text-white transition-colors cursor-pointer"
                                >
                                  {item.status === 'ready' ? 'Re-Render' : 'Render'}
                                </button>
                              )}

                              {item.status === 'ready' && (
                                <button
                                  type="button"
                                  disabled={batchBusy || isExporting || isUploading}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void runUploadReadyTargets([item.id]);
                                  }}
                                  className="px-2 py-0.5 rounded bg-[#FF6B00] hover:bg-[#FF8124] disabled:opacity-40 text-[10px] font-semibold text-white transition-colors cursor-pointer"
                                >
                                  Upload
                                </button>
                              )}

                              {item.status === 'scheduled' && item.studioUrl && (
                                <a
                                  href={item.studioUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[#00F0FF] hover:underline font-medium"
                                >
                                  <span>Studio</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          </div>

                          {isProcessing && (
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-150 ${
                                  item.status === 'uploading'
                                    ? 'bg-[#FF6B00]'
                                    : 'bg-gradient-to-r from-[#FF6B00] to-[#00F0FF]'
                                }`}
                                style={{ width: `${Math.max(3, item.progress)}%` }}
                              />
                            </div>
                          )}

                          {item.errorMessage && (
                            <p className="text-[10px] text-red-300 leading-snug break-words">
                              {item.errorMessage}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {batchNotice && (
                  <div
                    role="status"
                    className={`p-2 rounded-md border flex items-start gap-1.5 text-[10px] leading-relaxed ${
                      batchNotice.type === 'warning'
                        ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                        : batchNotice.type === 'error'
                          ? 'bg-red-950/60 border-red-500/40 text-red-200'
                          : batchNotice.type === 'success'
                            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                            : 'bg-[#00F0FF]/10 border-[#00F0FF]/35 text-[#B8FAFF]'
                    }`}
                  >
                    {batchNotice.type === 'warning' ? (
                      <PauseCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    ) : batchNotice.type === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    ) : batchNotice.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Loader2 className="w-3.5 h-3.5 text-[#00F0FF] animate-spin shrink-0 mt-0.5" />
                    )}
                    <span>{batchNotice.message}</span>
                  </div>
                )}

                {/* Step 2 & Step 3 Separate Action Controls */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {batchOpMode === 'rendering' ? (
                      <button
                        type="button"
                        onClick={handleStopBatchOperation}
                        className="flex-1 px-3 py-2 rounded-lg bg-red-600/25 hover:bg-red-600/35 border border-red-500/50 text-xs font-semibold text-red-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop Rendering</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          batchBusy || batchPendingCount === 0 || isExporting || isUploading
                        }
                        onClick={() =>
                          void runRenderOnlyTargets(
                            batchQueue
                              .filter((i) => i.status === 'pending' || i.status === 'error')
                              .map((i) => i.id)
                          )
                        }
                        className="flex-1 px-3 py-2 rounded-lg bg-[#00F0FF]/18 hover:bg-[#00F0FF]/28 disabled:opacity-40 disabled:cursor-not-allowed border border-[#00F0FF]/45 text-xs font-semibold text-[#B8FAFF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Render All Pending ({batchPendingCount})</span>
                      </button>
                    )}

                    {!batchBusy && batchScheduledCount > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCompletedBatch}
                        className="px-2.5 py-2 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-[11px] text-slate-300 transition-colors cursor-pointer"
                      >
                        Clear Done
                      </button>
                    )}

                    {!batchBusy && batchQueue.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllBatch}
                        className="px-2.5 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-red-500/15 hover:text-red-200 text-[11px] text-slate-400 transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {batchOpMode === 'uploading' ? (
                    <button
                      type="button"
                      onClick={handleStopBatchOperation}
                      className="w-full px-3 py-2.5 rounded-lg bg-red-600/25 hover:bg-red-600/35 border border-red-500/50 text-xs font-semibold text-red-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Uploading</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        batchBusy || batchReadyCount === 0 || isExporting || isUploading
                      }
                      onClick={() =>
                        void runUploadReadyTargets(
                          batchQueue.filter((i) => i.status === 'ready').map((i) => i.id)
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>Upload Ready Videos to YouTube ({batchReadyCount})</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </aside>
    );
  }
);
