import React, { useRef, useState } from 'react';
import { FolderOpen, Globe, Link2, Music, X } from 'lucide-react';
import { StreamId } from '../audio/DualWebAudioEngine';

interface MediaSourceModalProps {
  isOpen: boolean;
  slot: StreamId;
  onClose: () => void;
  onLoadFile: (slot: StreamId, file: File) => void;
  onLoadDirectUrl: (slot: StreamId, url: string, title: string) => void;
  onLoadWebView: (slot: StreamId, url: string) => void;
  onRestoreDemo: (slot: StreamId) => void;
}

export const MediaSourceModal: React.FC<MediaSourceModalProps> = ({
  isOpen,
  slot,
  onClose,
  onLoadFile,
  onLoadDirectUrl,
  onLoadWebView,
  onRestoreDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlValue, setUrlValue] = useState('');
  const [titleValue, setTitleValue] = useState('');
  const [mode, setMode] = useState<'direct' | 'webview'>('direct');

  if (!isOpen) return null;

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlValue.trim();
    if (!cleaned) return;
    if (mode === 'webview') {
      onLoadWebView(slot, cleaned);
    } else {
      const derivedTitle =
        titleValue.trim() || cleaned.split('/').pop()?.split('?')[0] || 'Direct Media Stream';
      onLoadDirectUrl(slot, cleaned, derivedTitle);
    }
    setUrlValue('');
    setTitleValue('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Change media source for Stream ${slot}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl md:rounded-3xl bg-[#14171D] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-semibold text-white">Load source into Stream {slot}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Local audio/video files, direct stream URLs, or embedded media links
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source loader"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Local File Picker */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onLoadFile(slot, file);
                  onClose();
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#1C212B] hover:bg-[#242B38] border border-white/[0.08] flex items-center justify-between text-sm font-medium text-white transition-colors"
            >
              <span className="flex items-center gap-3">
                <FolderOpen className="w-5 h-5 text-[#60A5FA]" />
                Choose local audio or video file
              </span>
              <span className="text-xs text-slate-400">MP3 · WAV · MP4</span>
            </button>
          </div>

          <div className="border-t border-white/[0.08] pt-5">
            <div className="flex items-center gap-1 p-1 bg-[#0D1015] rounded-xl mb-4">
              <button
                type="button"
                onClick={() => setMode('direct')}
                className={`flex-1 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'direct'
                    ? 'bg-[#1F2633] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  Direct Media URL
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode('webview')}
                className={`flex-1 min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'webview'
                    ? 'bg-[#1F2633] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Embedded Web Link
                </span>
              </button>
            </div>

            <form onSubmit={handleSubmitUrl} className="space-y-3">
              <input
                type="url"
                required
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                placeholder={
                  mode === 'direct'
                    ? 'https://example.com/audio-track.mp3'
                    : 'https://soundcloud.com/... or embeddable player URL'
                }
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D1015] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
              {mode === 'direct' && (
                <input
                  type="text"
                  value={titleValue}
                  onChange={(e) => setTitleValue(e.target.value)}
                  placeholder="Optional display title"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D1015] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                />
              )}
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-sm font-semibold text-white transition-colors"
              >
                {mode === 'direct' ? 'Load into ExoPlayer Stream' : 'Open Embedded Media Link'}
              </button>
            </form>
          </div>

          <div className="border-t border-white/[0.08] pt-4 flex items-center justify-between">
            <span className="text-xs text-slate-400">Built-in dual-stream Web Audio synthesizer</span>
            <button
              type="button"
              onClick={() => {
                onRestoreDemo(slot);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA] hover:text-white min-h-[36px] px-2 transition-colors whitespace-nowrap"
            >
              <Music className="w-3.5 h-3.5" />
              Use Built-in Track
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
