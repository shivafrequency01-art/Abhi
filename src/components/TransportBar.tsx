import React from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Download,
  Loader2,
  X,
} from 'lucide-react';

interface TransportBarProps {
  hasAudio: boolean;
  isPlaying: boolean;
  isExporting: boolean;
  exportProgress: number;
  currentTime: number;
  duration: number;
  volume: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onDownloadVideo: () => void;
  onCancelExport: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  hasAudio,
  isPlaying,
  isExporting,
  exportProgress,
  currentTime,
  duration,
  volume,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onDownloadVideo,
  onCancelExport,
}) => {
  return (
    <div className="w-full border-t border-white/10 bg-[#0A0E18]/90 backdrop-blur-md px-4 lg:px-6 py-3">
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:gap-5">
        {/* Playback Controls + Seek */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasAudio || isExporting}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0 w-10 text-right">
              {formatTime(currentTime)}
            </span>

            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 1}
              step={0.05}
              value={Math.min(currentTime, duration || 1)}
              disabled={!hasAudio || isExporting}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Audio seek timeline"
              className="studio-slider studio-slider-cyan flex-1 min-w-[80px] disabled:opacity-40"
            />

            <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0 w-10">
              {formatTime(duration)}
            </span>
          </div>

          {/* Volume */}
          <div className="hidden sm:flex items-center gap-2 shrink-0 pl-2 border-l border-white/10">
            <button
              type="button"
              onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
              aria-label={volume === 0 ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Master volume"
              className="studio-slider w-20"
            />
          </div>
        </div>

        {/* Direct 1-Click Download Action */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {isExporting ? (
            <div className="flex items-center gap-2">
              <div className="px-4 py-2.5 rounded-lg bg-[#FF6B00]/20 border border-[#FF6B00]/50 text-xs sm:text-sm font-semibold text-white flex items-center gap-2 font-mono tabular-nums whitespace-nowrap shrink-0">
                <Loader2 className="w-4 h-4 animate-spin text-[#FF8C38]" />
                <span>Downloading {exportProgress}%</span>
              </div>
              <button
                type="button"
                onClick={onCancelExport}
                aria-label="Cancel download"
                className="p-2.5 rounded-lg bg-white/10 hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 text-slate-300 hover:text-red-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onDownloadVideo}
              disabled={!hasAudio}
              className="px-5 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold text-white shadow-[0_0_24px_rgba(255,107,0,0.35)] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Video</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
