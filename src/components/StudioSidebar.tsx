import React, { useEffect, useRef } from 'react';
import {
  Music,
  Image as ImageIcon,
  Sparkles,
  Flame,
  Eye,
  EyeOff,
  Trash2,
  Monitor,
  Smartphone,
  Shuffle,
  Shield,
  Package,
  Dices,
} from 'lucide-react';
import { MOOD_PRESET_LIST } from '../presets/moodPresets';
import {
  CustomBackgroundAsset,
  DivineSceneMode,
  AspectRatioMode,
  ExportQualityMode,
  GeometryMotif,
  LoadedVaultArtwork,
  MoodPresetId,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaVaultStats,
  StudioSettings,
  VisualizerStyle,
} from '../types/studio';
import { DIVINE_SCENES } from '../utils/divineScenes';

interface StudioSidebarProps {
  isOpen: boolean;
  settings: StudioSettings;
  audioFileName: string | null;
  isDemoMode: boolean;
  customBgAssets: CustomBackgroundAsset[];
  emblemFileName: string | null;
  autoEmblemLabel: string | null;
  assetPack: ShivaAssetPackEngine | null;
  assetPackName: string | null;
  assetPackSelection: ShivaAssetSelection | null;
  assetPackAutoMatch: boolean;
  artworkStudio: ShivaArtworkStudioEngine | null;
  artworkStudioName: string | null;
  activeArtwork: ShivaArtworkItem | null;
  artworkAutoMatch: boolean;
  vaultStats: ShivaVaultStats;
  activeVaultArtwork: LoadedVaultArtwork | null;
  vaultAutoPick: boolean;
  vaultUploadProgress: { processed: number; total: number } | null;
  isExporting: boolean;
  resetFileInputSignal: number;
  onAudioUpload: (file: File) => void;
  onPlayDemoBeat: () => void;
  onAddCustomBackgrounds: (files: FileList | File[]) => void;
  onRemoveCustomBackground: (id: string) => void;
  onClearCustomBackgrounds: () => void;
  onEmblemUpload: (file: File) => void;
  onClearEmblem: () => void;
  onUploadVaultImages: (files: FileList | File[]) => void;
  onShuffleVaultArtwork: () => void;
  onClearArtVault: () => void;
  onToggleVaultAutoPick: (enabled: boolean) => void;
  onToggleVaultBlendMode: (id: string, blendMode: 'normal' | 'screen') => void;
  onLoadAssetPackHtml: (file: File) => void;
  onClearAssetPack: () => void;
  onSelectAssetCombo: (selection: ShivaAssetSelection) => void;
  onToggleAssetPackAutoMatch: (enabled: boolean) => void;
  onRandomAssetCombo: () => void;
  onLoadArtworkStudioHtml: (file: File) => void;
  onClearArtworkStudio: () => void;
  onSelectArtworkItem: (artwork: ShivaArtworkItem) => void;
  onToggleArtworkAutoMatch: (enabled: boolean) => void;
  onPickUniqueArtwork: () => void;
  onSelectPreset: (presetId: MoodPresetId) => void;
  onSelectSceneMode: (mode: DivineSceneMode) => void;
  onToggleAutoEvolveScenes: (enabled: boolean) => void;
  onShuffleSongTheme: () => void;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onOpenAiModal: () => void;
}

const VISUALIZER_OPTIONS: Array<{ id: VisualizerStyle; label: string }> = [
  { id: 'circular', label: 'Circular Ring' },
  { id: 'bars', label: 'Bottom Bars' },
  { id: 'mirror', label: 'Mirror Wave' },
  { id: 'both', label: 'Both' },
];

const GEOMETRY_OPTIONS: Array<{ id: GeometryMotif; label: string }> = [
  { id: 'trishul-lotus', label: 'Trishul Lotus' },
  { id: 'sri-yantra', label: 'Sri Yantra' },
  { id: 'damaru-vortex', label: 'Damaru Vortex' },
  { id: 'kailash-chakra', label: 'Kailash Chakra' },
  { id: 'cosmic-orbit', label: 'Cosmic Orbit' },
];

export const StudioSidebar: React.FC<StudioSidebarProps> = React.memo(
  ({
    isOpen,
    settings,
    audioFileName,
    isDemoMode,
    customBgAssets,
    emblemFileName,
    autoEmblemLabel,
    assetPack,
    assetPackName,
    assetPackSelection,
    assetPackAutoMatch,
    artworkStudio,
    artworkStudioName,
    activeArtwork,
    artworkAutoMatch,
    vaultStats,
    activeVaultArtwork,
    vaultAutoPick,
    vaultUploadProgress,
    isExporting,
    resetFileInputSignal,
    onAudioUpload,
    onPlayDemoBeat,
    onAddCustomBackgrounds,
    onRemoveCustomBackground,
    onClearCustomBackgrounds,
    onEmblemUpload,
    onClearEmblem,
    onUploadVaultImages,
    onShuffleVaultArtwork,
    onClearArtVault,
    onToggleVaultAutoPick,
    onToggleVaultBlendMode,
    onLoadAssetPackHtml,
    onClearAssetPack,
    onSelectAssetCombo,
    onToggleAssetPackAutoMatch,
    onRandomAssetCombo,
    onLoadArtworkStudioHtml,
    onClearArtworkStudio,
    onSelectArtworkItem,
    onToggleArtworkAutoMatch,
    onPickUniqueArtwork,
    onSelectPreset,
    onSelectSceneMode,
    onToggleAutoEvolveScenes,
    onShuffleSongTheme,
    onUpdateSettings,
    onOpenAiModal,
  }) => {
    const audioInputRef = useRef<HTMLInputElement | null>(null);
    const bgImagesInputRef = useRef<HTMLInputElement | null>(null);
    const emblemInputRef = useRef<HTMLInputElement | null>(null);
    const vaultInputRef = useRef<HTMLInputElement | null>(null);
    const assetPackInputRef = useRef<HTMLInputElement | null>(null);
    const artworkStudioInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (audioInputRef.current) {
        audioInputRef.current.value = '';
      }
    }, [resetFileInputSignal]);

    if (!isOpen) return null;

    return (
      <aside className="order-3 lg:order-none lg:col-start-1 lg:row-start-1 lg:row-span-2 w-full max-w-full lg:w-[296px] xl:w-[316px] shrink-0 border-t lg:border-t-0 lg:border-r border-white/10 bg-[#0A0E18]/80 backdrop-blur-xl flex flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto studio-scroll">
        <div className="p-4 sm:p-5 space-y-6">
          {/* AI Auto-Setup Button */}
          <button
            type="button"
            onClick={onOpenAiModal}
            className="w-full px-4 py-2.5 rounded-lg border border-[#00F0FF]/35 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/18 text-sm font-medium text-[#00F0FF] flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Auto-Setup & YouTube SEO</span>
          </button>

          {/* Media Inputs */}
          <section className="space-y-3 pt-1 border-t border-white/10">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Media Inputs</h2>

            <input
              ref={audioInputRef}
              type="file"
              accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.mov,.webm,.mkv,audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onAudioUpload(file);
              }}
            />

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (audioInputRef.current) {
                    audioInputRef.current.value = '';
                  }
                  audioInputRef.current?.click();
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-left flex items-center gap-3 transition-colors cursor-pointer"
              >
                <Music className="w-4 h-4 text-[#FF6B00] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-white truncate">
                    {audioFileName
                      ? audioFileName
                      : isDemoMode
                        ? 'Demo Tandav Beat (Active)'
                        : 'Upload MP4 / Audio'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {audioFileName
                      ? 'Audio-only extraction · Click to replace'
                      : 'MP3, WAV, OGG, MP4, MOV, WebM, MKV'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onPlayDemoBeat}
                className="w-full px-3.5 py-2 rounded-lg border border-[#FF6B00]/35 bg-[#FF6B00]/10 hover:bg-[#FF6B00]/20 text-xs font-semibold text-[#FF8C38] flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Play Demo Tandav Beat</span>
              </button>
            </div>

            {/* Multi-Background Custom Images (Ken Burns Crossfade) */}
            <input
              ref={bgImagesInputRef}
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

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bgImagesInputRef.current?.click()}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-left flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-[#00F0FF] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">
                      + Add Custom Background Images
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {customBgAssets.length > 0
                        ? `${customBgAssets.length} custom image${customBgAssets.length > 1 ? 's' : ''} · Ken Burns crossfade`
                        : 'Optional Shiva/God images behind scenes'}
                    </div>
                  </div>
                </button>

                {customBgAssets.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCustomBackgrounds}
                    title="Clear all custom backgrounds"
                    aria-label="Clear all custom backgrounds"
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {customBgAssets.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto studio-scroll pr-1">
                  {customBgAssets.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-[#07090F] border border-white/10"
                    >
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-7 h-5 rounded object-cover shrink-0 border border-white/10"
                      />
                      <span className="text-[11px] text-slate-200 truncate flex-1">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveCustomBackground(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Center Emblem / Channel Logo Upload */}
            <input
              ref={emblemInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onEmblemUpload(file);
                e.target.value = '';
              }}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => emblemInputRef.current?.click()}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-left flex items-center gap-3 transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4 text-[#FF8C38] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-white truncate">
                    {emblemFileName
                      ? emblemFileName
                      : autoEmblemLabel || 'Auto Sacred Shiva Emblem'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {emblemFileName
                      ? 'Custom emblem · Click to replace'
                      : 'Auto-generated · Click to override'}
                  </div>
                </div>
              </button>

              {emblemFileName && (
                <button
                  type="button"
                  onClick={onClearEmblem}
                  title="Revert to auto-generated Shiva emblem"
                  aria-label="Revert to auto-generated Shiva emblem"
                  className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Persistent Shiva Art Vault (IndexedDB Bulk Image Library) */}
            <input
              ref={vaultInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadVaultImages(e.target.files);
                }
                e.target.value = '';
              }}
            />

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (vaultInputRef.current) {
                      vaultInputRef.current.value = '';
                    }
                    vaultInputRef.current?.click();
                  }}
                  className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    vaultStats.totalCount > 0
                      ? 'bg-[#FF6B00]/12 hover:bg-[#FF6B00]/18 border-[#FF6B00]/45'
                      : 'bg-white/[0.05] hover:bg-white/[0.09] border-white/10'
                  }`}
                >
                  <ImageIcon
                    className={`w-4 h-4 shrink-0 ${
                      vaultStats.totalCount > 0 ? 'text-[#FF8C38]' : 'text-[#00F0FF]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">
                      Upload Shiva Art Collection
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {vaultStats.totalCount > 0
                        ? `Shiva Art Vault: ${vaultStats.totalCount} Total • ${vaultStats.unusedCount} Unused`
                        : 'Select multiple JPG/PNG/WEBP artworks'}
                    </div>
                  </div>
                </button>

                {vaultStats.totalCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearArtVault}
                    title="Clear Vault"
                    aria-label="Clear Vault"
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {vaultUploadProgress && (
                <div className="p-2.5 rounded-lg bg-[#07090F] border border-[#00F0FF]/30 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#00F0FF]">
                    <span>Saving artworks to IndexedDB...</span>
                    <span className="font-mono tabular-nums">
                      {vaultUploadProgress.processed}/{vaultUploadProgress.total}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FF6B00] to-[#00F0FF] transition-all duration-150"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.round(
                            (vaultUploadProgress.processed /
                              Math.max(1, vaultUploadProgress.total)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {vaultStats.totalCount > 0 && (
                <div className="p-3 rounded-lg bg-[#07090F] border border-[#FF6B00]/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#FF9B4E] truncate">
                      Shiva Art Vault: {vaultStats.totalCount} Total • {vaultStats.unusedCount} Unused
                    </span>
                  </div>

                  {activeVaultArtwork && (
                    <div className="space-y-2 p-2 rounded-md bg-white/[0.03] border border-white/10">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={activeVaultArtwork.objectUrl}
                          alt={activeVaultArtwork.meta.name}
                          className="w-10 h-10 rounded object-cover shrink-0 border border-white/15 bg-black"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-white truncate">
                            {activeVaultArtwork.meta.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {activeVaultArtwork.meta.blendMode === 'screen'
                              ? 'Black-BG Screen'
                              : 'Original Colors'}{' '}
                            · Used {activeVaultArtwork.meta.usedCount}×
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onToggleVaultBlendMode(activeVaultArtwork.meta.id, 'normal')
                          }
                          className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                            activeVaultArtwork.meta.blendMode !== 'screen'
                              ? 'border-[#00F0FF]/55 bg-[#00F0FF]/15 text-[#00F0FF]'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400'
                          }`}
                        >
                          Original
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleVaultBlendMode(activeVaultArtwork.meta.id, 'screen')
                          }
                          className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                            activeVaultArtwork.meta.blendMode === 'screen'
                              ? 'border-[#FF6B00]/60 bg-[#FF6B00]/20 text-[#FF9B4E]'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400'
                          }`}
                        >
                          Black-BG Screen
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onShuffleVaultArtwork}
                      className="px-2.5 py-1.5 rounded-md border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-3 h-3 text-[#00F0FF]" />
                      <span>Shuffle Artwork</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClearArtVault}
                      className="px-2.5 py-1.5 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-[11px] font-medium text-red-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear Vault</span>
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <span>Auto-Pick Next Unused Artwork</span>
                    <input
                      type="checkbox"
                      checked={vaultAutoPick}
                      onChange={(e) => onToggleVaultAutoPick(e.target.checked)}
                      className="accent-[#FF6B00] w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Divine Assets Pack (.html) Loader */}
            <input
              ref={assetPackInputRef}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onLoadAssetPackHtml(file);
              }}
            />

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (assetPackInputRef.current) {
                      assetPackInputRef.current.value = '';
                    }
                    assetPackInputRef.current?.click();
                  }}
                  className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    assetPack
                      ? 'bg-emerald-500/10 hover:bg-emerald-500/16 border-emerald-500/35'
                      : 'bg-white/[0.05] hover:bg-white/[0.09] border-white/10'
                  }`}
                >
                  <Package
                    className={`w-4 h-4 shrink-0 ${
                      assetPack ? 'text-emerald-400' : 'text-[#00F0FF]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">
                      {assetPack ? assetPackName || 'shiva-assets-pack.html' : 'Load Divine Assets Pack (.html)'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {assetPack
                        ? `${assetPack.totalCombinations.toLocaleString()} combos · Saved offline · Click to swap`
                        : 'Unlock 1,200+ Emblems, Backdrops & FX'}
                    </div>
                  </div>
                </button>

                {assetPack && (
                  <button
                    type="button"
                    onClick={onClearAssetPack}
                    title="Unload Divine Assets Pack"
                    aria-label="Unload Divine Assets Pack"
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {assetPack && assetPackSelection && (
                <div className="p-3 rounded-lg bg-[#07090F] border border-emerald-500/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-300">
                      Pack v{assetPack.version} Active
                    </span>
                    <button
                      type="button"
                      onClick={onRandomAssetCombo}
                      className="px-2 py-1 rounded border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-medium text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Dices className="w-3 h-3 text-[#00F0FF]" />
                      <span>Random</span>
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <span>Auto-Match Song &amp; Topic</span>
                    <input
                      type="checkbox"
                      checked={assetPackAutoMatch}
                      onChange={(e) => onToggleAssetPackAutoMatch(e.target.checked)}
                      className="accent-emerald-400 w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>

                  <div className="space-y-2">
                    <div>
                      <label
                        htmlFor="asset-pack-emblem-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Sacred Emblem ({assetPack.emblems.length})
                      </label>
                      <select
                        id="asset-pack-emblem-select"
                        value={assetPackSelection.emblemId}
                        onChange={(e) =>
                          onSelectAssetCombo({
                            ...assetPackSelection,
                            emblemId: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] cursor-pointer"
                      >
                        {assetPack.emblems.map((emb) => (
                          <option key={emb.id} value={emb.id}>
                            {emb.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="asset-pack-bg-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Cosmic Background ({assetPack.backgrounds.length})
                      </label>
                      <select
                        id="asset-pack-bg-select"
                        value={assetPackSelection.backgroundId}
                        onChange={(e) =>
                          onSelectAssetCombo({
                            ...assetPackSelection,
                            backgroundId: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] cursor-pointer"
                      >
                        {assetPack.backgrounds.map((bg) => (
                          <option key={bg.id} value={bg.id}>
                            {bg.name} ({bg.mood})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="asset-pack-particle-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Beat-Reactive Particles ({assetPack.particles.length})
                      </label>
                      <select
                        id="asset-pack-particle-select"
                        value={assetPackSelection.particleId}
                        onChange={(e) =>
                          onSelectAssetCombo({
                            ...assetPackSelection,
                            particleId: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00F0FF] cursor-pointer"
                      >
                        {assetPack.particles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Shiva 1,200 Artworks Studio (.html) Loader */}
            <input
              ref={artworkStudioInputRef}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onLoadArtworkStudioHtml(file);
              }}
            />

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (artworkStudioInputRef.current) {
                      artworkStudioInputRef.current.value = '';
                    }
                    artworkStudioInputRef.current?.click();
                  }}
                  className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    artworkStudio
                      ? 'bg-amber-500/10 hover:bg-amber-500/16 border-amber-500/35'
                      : 'bg-white/[0.05] hover:bg-white/[0.09] border-white/10'
                  }`}
                >
                  <Sparkles
                    className={`w-4 h-4 shrink-0 ${
                      artworkStudio ? 'text-amber-400' : 'text-[#FF8C38]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">
                      {artworkStudio
                        ? artworkStudioName || 'shiva-1200-artworks-studio.html'
                        : 'Load Shiva 1,200 Artworks (.html)'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {artworkStudio
                        ? `${artworkStudio.totalArtworks.toLocaleString()} artworks · Saved offline · Click to swap`
                        : 'Upload 1,200 unique Shiva artworks'}
                    </div>
                  </div>
                </button>

                {artworkStudio && (
                  <button
                    type="button"
                    onClick={onClearArtworkStudio}
                    title="Unload Shiva 1,200 Artworks"
                    aria-label="Unload Shiva 1,200 Artworks"
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {artworkStudio && activeArtwork && (
                <div className="p-3 rounded-lg bg-[#07090F] border border-amber-500/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-amber-300 truncate">
                      {activeArtwork.code} · {activeArtwork.title}
                    </span>
                    <button
                      type="button"
                      onClick={onPickUniqueArtwork}
                      className="px-2 py-1 rounded border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-medium text-slate-200 flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                    >
                      <Dices className="w-3 h-3 text-amber-400" />
                      <span>Next Unique</span>
                    </button>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300 cursor-pointer">
                    <span>Auto-Pick Unique Per Song</span>
                    <input
                      type="checkbox"
                      checked={artworkAutoMatch}
                      onChange={(e) => onToggleArtworkAutoMatch(e.target.checked)}
                      className="accent-amber-400 w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>

                  <div className="space-y-2">
                    <div>
                      <label
                        htmlFor="artwork-archetype-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Shiva Archetype ({artworkStudio.archetypes.length})
                      </label>
                      <select
                        id="artwork-archetype-select"
                        value={activeArtwork.archetype.id}
                        onChange={(e) => {
                          const targetId = `${e.target.value}__${activeArtwork.halo.id}__${activeArtwork.palette.id}`;
                          const found = artworkStudio.catalog.find((c) => c.id === targetId);
                          if (found) onSelectArtworkItem(found);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                      >
                        {artworkStudio.archetypes.map((arch) => (
                          <option key={arch.id} value={arch.id}>
                            {arch.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="artwork-halo-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Sacred Halo ({artworkStudio.halos.length})
                      </label>
                      <select
                        id="artwork-halo-select"
                        value={activeArtwork.halo.id}
                        onChange={(e) => {
                          const targetId = `${activeArtwork.archetype.id}__${e.target.value}__${activeArtwork.palette.id}`;
                          const found = artworkStudio.catalog.find((c) => c.id === targetId);
                          if (found) onSelectArtworkItem(found);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                      >
                        {artworkStudio.halos.map((halo) => (
                          <option key={halo.id} value={halo.id}>
                            {halo.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="artwork-palette-select"
                        className="block text-[10px] text-slate-400 mb-1"
                      >
                        Signature Palette ({artworkStudio.palettes.length})
                      </label>
                      <select
                        id="artwork-palette-select"
                        value={activeArtwork.palette.id}
                        onChange={(e) => {
                          const targetId = `${activeArtwork.archetype.id}__${activeArtwork.halo.id}__${e.target.value}`;
                          const found = artworkStudio.catalog.find((c) => c.id === targetId);
                          if (found) onSelectArtworkItem(found);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-white/15 text-[11px] text-white focus:outline-none focus:border-amber-400 cursor-pointer"
                      >
                        {artworkStudio.palettes.map((pal) => (
                          <option key={pal.id} value={pal.id}>
                            {pal.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Aspect Ratio */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Export Format</h2>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#07090F] border border-white/10">
              {(['16:9', '9:16'] as AspectRatioMode[]).map((ratio) => {
                const active = settings.aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onUpdateSettings({ aspectRatio: ratio })}
                    className={`px-3 py-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white/12 text-white border border-white/15'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ratio === '16:9' ? (
                      <Monitor className="w-3.5 h-3.5 text-[#00F0FF]" />
                    ) : (
                      <Smartphone className="w-3.5 h-3.5 text-[#FF6B00]" />
                    )}
                    <span>{ratio === '16:9' ? '16:9 YouTube' : '9:16 Shorts'}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#07090F] border border-white/10">
              {(
                [
                  { id: 'full-hd', label: '1080p Full HD' },
                  { id: 'fast-hd', label: '720p Fast HD' },
                ] as Array<{ id: ExportQualityMode; label: string }>
              ).map((q) => {
                const active = settings.exportQuality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onUpdateSettings({ exportQuality: q.id })}
                    className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/35'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
            {isExporting && (
              <p className="text-[10px] text-slate-400">
                Background render running — format changes apply on next render.
              </p>
            )}
          </section>

          {/* 8 Beat-Reactive Divine Canvas Scenes */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
                Divine Canvas Scenes
              </h2>
              <span className="text-[10px] font-medium text-[#00F0FF]">
                {settings.sceneMode === 'auto' ? 'Auto Matched' : 'Manual'}
              </span>
            </div>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#07090F] border border-white/10 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-200">
                  Auto-Evolve Scenes During Video
                </div>
                <div className="text-[10px] text-slate-400">
                  Crossfade Intro → Bass Drop → Climax
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoEvolveScenes}
                onChange={(e) => onToggleAutoEvolveScenes(e.target.checked)}
                className="accent-[#00F0FF] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onSelectSceneMode('auto')}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                  settings.sceneMode === 'auto'
                    ? 'border-[#00F0FF]/60 bg-[#00F0FF]/18 text-[#00F0FF]'
                    : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-300'
                }`}
              >
                Auto Match
              </button>
              {DIVINE_SCENES.map((scene) => {
                const isSelected =
                  settings.sceneMode === scene.id ||
                  (settings.sceneMode === 'auto' && settings.resolvedSceneId === scene.id);
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onSelectSceneMode(scene.id)}
                    title={scene.mantraHint}
                    className={`px-2.5 py-1 rounded-full border text-[10px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#FF6B00]/65 bg-[#FF6B00]/20 text-[#FF9B4E]'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {scene.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Song Color & Animation Theme */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
                Song Theme & Color
              </h2>
              <button
                type="button"
                onClick={onShuffleSongTheme}
                className="flex items-center gap-1.5 text-[11px] font-medium text-[#00F0FF] hover:text-white transition-colors cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>New Variation</span>
              </button>
            </div>

            {settings.customPalette && (
              <div className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-200 font-medium truncate">
                  {settings.customPalette?.themeLabel ?? 'Mahakal Raudra Agni'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: settings.customPalette?.primaryColor ?? '#FF6B00' }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: settings.customPalette?.secondaryColor ?? '#E11D48' }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: settings.customPalette?.accentColor ?? '#FACC15' }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              {MOOD_PRESET_LIST.map((preset) => {
                const active = !settings.customPalette && settings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/[0.08] border-[#FF6B00]/60'
                        : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{preset.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: preset.primaryColor }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: preset.secondaryColor }}
                        />
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{preset.genreTag}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sacred Geometry Animation */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
              Sacred Animation Motif
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {GEOMETRY_OPTIONS.map((opt) => {
                const active = settings.geometryMotif === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ geometryMotif: opt.id })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#FF6B00]/15 border-[#FF6B00]/60 text-[#FF8C38]'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Optional Visual FX Toggles (OFF by default in clean Auto Mode) */}
          <section className="space-y-2 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
                Optional Visual FX
              </h2>
              <span className="text-[10px] text-slate-400">Clean Auto by default</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'enableWarpTunnel' as const, label: '3D Warp Tunnel' },
                { key: 'enableGodRays' as const, label: 'God Rays' },
                { key: 'enableChromaticDrop' as const, label: 'Bass Drop Pulse' },
                { key: 'enableReactiveFrame' as const, label: 'Reactive Frame' },
                { key: 'enableMandalaOverlay' as const, label: 'Mandala Overlay' },
                { key: 'enableCameraShake' as const, label: 'Camera Shake' },
                { key: 'enableExtraParticles' as const, label: 'Extra Particles' },
              ].map((fx) => {
                const active = Boolean(settings[fx.key]);
                return (
                  <button
                    key={fx.key}
                    type="button"
                    onClick={() => onUpdateSettings({ [fx.key]: !active })}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#00F0FF]/12 border-[#00F0FF]/45 text-[#00F0FF]'
                        : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {fx.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Visualizer Style */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">Visualizer Style</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {VISUALIZER_OPTIONS.map((opt) => {
                const active = settings.visualizerStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ visualizerStyle: opt.id })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#00F0FF]/15 border-[#00F0FF]/50 text-[#00F0FF]'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Reactivity Sliders */}
          <section className="space-y-4 pt-4 border-t border-white/10">
            <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
              Animation Reactivity
            </h2>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="bass-slider" className="text-slate-300">
                  Bass Pulse Intensity
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(settings.bassPulseIntensity * 100)}%
                </span>
              </div>
              <input
                id="bass-slider"
                type="range"
                min={0.2}
                max={2.0}
                step={0.05}
                value={settings.bassPulseIntensity}
                onChange={(e) => onUpdateSettings({ bassPulseIntensity: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="particle-slider" className="text-slate-300">
                  Particle Density
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(settings.particleDensity * 100)}%
                </span>
              </div>
              <input
                id="particle-slider"
                type="range"
                min={0.1}
                max={2.0}
                step={0.05}
                value={settings.particleDensity}
                onChange={(e) =>
                  onUpdateSettings({
                    particleDensity: Number(e.target.value),
                    enableExtraParticles: true,
                  })
                }
                className="studio-slider studio-slider-cyan w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="glow-slider" className="text-slate-300">
                  Glow Strength
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(settings.glowStrength * 100)}%
                </span>
              </div>
              <input
                id="glow-slider"
                type="range"
                min={0}
                max={2.0}
                step={0.05}
                value={settings.glowStrength}
                onChange={(e) => onUpdateSettings({ glowStrength: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          </section>

          {/* Typography Overlay */}
          <section className="space-y-3 pt-4 border-t border-white/10 pb-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
                Typography & Mantra
              </h2>
              <button
                type="button"
                onClick={() => onUpdateSettings({ showOverlay: !settings.showOverlay })}
                className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                {settings.showOverlay ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#00F0FF]" />
                    <span>Visible</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    <span>Hidden</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="track-title-input" className="block text-[11px] text-slate-400 mb-1">
                  Track Title
                </label>
                <input
                  id="track-title-input"
                  type="text"
                  value={settings.trackTitle}
                  onChange={(e) => onUpdateSettings({ trackTitle: e.target.value })}
                  placeholder="MAHAKAL KA TANDAV"
                  className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#FF6B00]"
                />
              </div>

              <div>
                <label
                  htmlFor="channel-subtitle-input"
                  className="block text-[11px] text-slate-400 mb-1"
                >
                  Channel Subtitle
                </label>
                <input
                  id="channel-subtitle-input"
                  type="text"
                  value={settings.channelSubtitle}
                  onChange={(e) => onUpdateSettings({ channelSubtitle: e.target.value })}
                  placeholder="SHIVA FREQUENCY"
                  className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF]"
                />
              </div>

              <div>
                <label htmlFor="mantra-input" className="block text-[11px] text-slate-400 mb-1">
                  Sacred Mantra / Caption
                </label>
                <input
                  id="mantra-input"
                  type="text"
                  value={settings.mantraCaption}
                  onChange={(e) => onUpdateSettings({ mantraCaption: e.target.value })}
                  placeholder="ॐ नमः शिवाय · हर हर महादेव"
                  className="w-full px-3 py-2 rounded-lg bg-[#07090F] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
            </div>
          </section>
        </div>
      </aside>
    );
  }
);
