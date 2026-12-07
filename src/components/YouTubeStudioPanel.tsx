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
} from 'lucide-react';
import {
  AiSetupResponse,
  AudioStyleAnalysis,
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
  onNotify: (type: 'error' | 'success', message: string) => void;
}

const GEMINI_API_KEY_STORAGE_KEY = 'shiva_freq_gemini_api_key';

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
    onNotify,
  }) => {
    const panelAudioInputRef = useRef<HTMLInputElement | null>(null);
    const panelBgImagesInputRef = useRef<HTMLInputElement | null>(null);
    const customThumbInputRef = useRef<HTMLInputElement | null>(null);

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
        const msg = 'No rendered video found. Click "Render Video for Upload" above first.';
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

    const videoSizeMb = renderedVideo
      ? (renderedVideo.blob.size / (1024 * 1024)).toFixed(1)
      : null;

    return (
      <aside className="order-3 w-full lg:w-[320px] xl:w-[355px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0A0E18]/85 backdrop-blur-xl flex flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto studio-scroll">
        <div className="p-5 space-y-5">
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
                      Auto-Rendering Video: {exportProgress}%...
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
                    ? 'Render Cancelled — your track remains playable in the preview player. Re-render the current file or upload a new track below.'
                    : 'Upload an MP4 or audio track to auto-render in the background, or start rendering the active track anytime.'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!hasAudio}
                    onClick={onRenderVideo}
                    className="px-2.5 py-2 rounded-lg bg-[#FF6B00]/20 hover:bg-[#FF6B00]/30 border border-[#FF6B00]/45 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold text-orange-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#FF8C38] shrink-0" />
                    <span className="truncate">Re-Render Current File</span>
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
                    <span className="truncate">Upload New MP4 / Audio</span>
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
        </div>
      </aside>
    );
  }
);
