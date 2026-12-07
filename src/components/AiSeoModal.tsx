import React, { useState } from 'react';
import { Check, Copy, Sparkles, X, Loader2, AlertCircle } from 'lucide-react';
import { AiSetupResponse } from '../types/studio';
import { MOOD_PRESETS } from '../presets/moodPresets';
import { generateProYouTubeSeo } from '../utils/songThemeGenerator';

interface AiSeoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplySetup: (result: AiSetupResponse) => void;
}

const EXAMPLE_THEMES = [
  'Kaal Bhairav Hip-Hop',
  'Tandav Bass Drop',
  'Kailash Midnight Dhyan',
  'Adiyogi Cosmic Psytrance',
];

export const AiSeoModal: React.FC<AiSeoModalProps> = ({ isOpen, onClose, onApplySetup }) => {
  const [themeInput, setThemeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiSetupResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = themeInput.trim();
    if (!trimmed) {
      setError('Enter a song name or Shiv Puran theme to generate setup.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let savedKey = '';
      try {
        savedKey = localStorage.getItem('shiva_freq_gemini_api_key') || '';
      } catch {
        // Ignore storage errors
      }
      const setup = await generateProYouTubeSeo({
        topic: trimmed,
        userApiKey: savedKey,
      });
      setResult(setup);
      onApplySetup(setup);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error calling Gemini.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-seo-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-[#0B101B]/95 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#00F0FF]" />
            <h2 id="ai-seo-modal-title" className="text-base font-semibold text-white">
              AI Auto-Setup & YouTube SEO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto studio-scroll">
          <form onSubmit={handleGenerate} className="space-y-3">
            <label htmlFor="theme-input" className="block text-sm font-medium text-slate-300">
              Song Name or Shiv Puran Theme
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="theme-input"
                type="text"
                value={themeInput}
                onChange={(e) => setThemeInput(e.target.value)}
                placeholder="e.g., Kaal Bhairav Hip-Hop"
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#07090F] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF] transition-colors"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8124] disabled:opacity-50 text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Auto-Configure</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400">Try:</span>
              {EXAMPLE_THEMES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setThemeInput(sample)}
                  className="text-xs text-slate-300 hover:text-[#00F0FF] underline underline-offset-4 decoration-white/15 hover:decoration-[#00F0FF] transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="space-y-4 pt-2 border-t border-white/10">
              {/* Applied Studio Configuration Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-white/[0.03] border border-white/10">
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                  <span className="text-[#00F0FF] font-semibold">Applied to Studio</span>
                  <span aria-hidden="true">·</span>
                  <span>Preset: {MOOD_PRESETS[result.presetId]?.name ?? result.presetId}</span>
                  <span aria-hidden="true">·</span>
                  <span>Title: {result.trackTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span>Visualizer: {result.visualizerStyle}</span>
                </div>
              </div>

              {/* YouTube Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">YouTube Title</span>
                  <button
                    type="button"
                    onClick={() => copyText('title', result.youtubeTitle)}
                    className="flex items-center gap-1.5 text-xs text-[#00F0FF] hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedField === 'title' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Title</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-[#07090F] border border-white/10 text-sm text-white font-medium">
                  {result.youtubeTitle}
                </div>
              </div>

              {/* YouTube Description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">YouTube Description</span>
                  <button
                    type="button"
                    onClick={() => copyText('description', result.youtubeDescription)}
                    className="flex items-center gap-1.5 text-xs text-[#00F0FF] hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedField === 'description' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Description</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-[#07090F] border border-white/10 text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto studio-scroll">
                  {result.youtubeDescription}
                </pre>
              </div>

              {/* Hashtags */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Hashtags</span>
                  <button
                    type="button"
                    onClick={() => copyText('hashtags', result.hashtags.join(' '))}
                    className="flex items-center gap-1.5 text-xs text-[#00F0FF] hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedField === 'hashtags' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Hashtags</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-[#07090F] border border-white/10 text-xs text-[#FF6B00] leading-relaxed">
                  {result.hashtags.join(' ')}
                </div>
              </div>

              {/* YouTube Tags */}
              {result.youtubeTags && result.youtubeTags.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400">
                      YouTube Tags ({result.youtubeTags.join(', ').length}/490)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('tags', result.youtubeTags!.join(', '))}
                      className="flex items-center gap-1.5 text-xs text-[#00F0FF] hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedField === 'tags' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Tags</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-3 rounded-lg bg-[#07090F] border border-white/10 text-xs text-slate-200 leading-relaxed">
                    {result.youtubeTags.join(', ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
