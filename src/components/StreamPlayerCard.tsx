import React, { useState } from 'react';
import { ChevronDown, FolderOpen, Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { AudioDevice, StreamSlotState } from '../types/audio';
import { DeviceTransportIcon } from './OutputDeviceSheet';

interface StreamPlayerCardProps {
  stream: StreamSlotState;
  assignedDevice: AudioDevice;
  audioLevel: number;
  accentHex: string;
  onTogglePlay: () => void;
  onVolumeChange: (val: number) => void;
  onOpenOutputPicker: () => void;
  onOpenSourceModal: () => void;
  onCloseWebView: () => void;
}

export const StreamPlayerCard: React.FC<StreamPlayerCardProps> = ({
  stream,
  assignedDevice,
  audioLevel,
  accentHex,
  onTogglePlay,
  onVolumeChange,
  onOpenOutputPicker,
  onOpenSourceModal,
  onCloseWebView,
}) => {
  const [imgError, setImgError] = useState(false);

  const channelSuffix =
    stream.panMode === 'left'
      ? 'Left Pod (100% L)'
      : stream.panMode === 'right'
        ? 'Right Pod (100% R)'
        : 'Full Stereo';

  const volumePct = Math.round(stream.volume * 100);

  return (
    <article className="rounded-3xl bg-[#14171D] border border-white/[0.08] p-5 sm:p-6 transition-colors">
      {/* Top row: Artwork + Title/Metadata + Play/Pause */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#1D222C] shrink-0 relative border border-white/[0.08]">
            {!imgError ? (
              <img
                src={stream.artworkUrl}
                alt={`${stream.title} cover artwork`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`w-full h-full object-cover ${stream.id === 'A' ? 'scale-125' : ''}`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1E293B] to-[#0F172A]">
                <Music2 className="w-6 h-6 text-slate-300" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h3 className="text-base font-semibold text-white truncate">{stream.title}</h3>
            <div className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap mt-1">
              <span>{stream.id === 'A' ? 'Device 1' : 'Device 2'}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[160px] sm:max-w-none">{stream.artistOrSource}</span>
              <span aria-hidden="true">·</span>
              <span
                className="font-medium"
                style={{ color: stream.panMode === 'stereo' ? '#94A3B8' : accentHex }}
              >
                {channelSuffix}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={stream.isPlaying ? `Pause Stream ${stream.id}` : `Play Stream ${stream.id}`}
          className="w-12 h-12 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] active:scale-95 text-white flex items-center justify-center shrink-0 transition-transform"
        >
          {stream.isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Live audio level bar */}
      <div className="mt-4 h-1.5 w-full rounded-full bg-[#0D1015] overflow-hidden">
        <div
          className="h-full rounded-full transition-[width] duration-75"
          style={{
            width: `${Math.max(stream.isPlaying ? 8 : 0, Math.min(100, Math.round(audioLevel * 100)))}%`,
            backgroundColor: accentHex,
          }}
        />
      </div>

      {/* Independent Volume Slider */}
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onVolumeChange(stream.volume > 0 ? 0 : 0.8)}
          aria-label={stream.volume === 0 ? `Unmute Stream ${stream.id}` : `Mute Stream ${stream.id}`}
          className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-full text-slate-400 hover:text-white transition-colors"
        >
          {stream.volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={stream.volume}
          aria-label={`Stream ${stream.id} volume`}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          className="oneui-slider flex-1"
          style={{
            background: `linear-gradient(to right, ${accentHex} 0%, ${accentHex} ${volumePct}%, #232936 ${volumePct}%, #232936 100%)`,
          }}
        />
        <span className="w-10 text-right text-xs font-mono tabular-nums text-slate-300">
          {volumePct}%
        </span>
      </div>

      {/* Hairline divider + Output Device pill selector & Source loader */}
      <div className="mt-4 pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onOpenOutputPicker}
          className="min-h-[42px] px-4 py-2 rounded-full bg-[#1E2430] hover:bg-[#272F3F] border border-white/[0.08] text-sm font-medium text-white inline-flex items-center gap-2.5 transition-colors max-w-full"
        >
          <DeviceTransportIcon transport={assignedDevice.transport} className="w-4 h-4 text-[#60A5FA] shrink-0" />
          <span className="truncate max-w-[180px] sm:max-w-[220px]">{assignedDevice.name}</span>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenSourceModal}
          className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-4 h-4 text-slate-400" />
          Change source
        </button>
      </div>

      {/* Optional embedded media link frame */}
      {stream.sourceType === 'webview' && stream.webviewUrl && (
        <div className="mt-4 pt-4 border-t border-white/[0.07]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400 truncate">
              Embedded link: {stream.webviewUrl}
            </span>
            <button
              type="button"
              onClick={onCloseWebView}
              className="text-xs font-medium text-[#60A5FA] hover:text-white whitespace-nowrap ml-3"
            >
              Close player
            </button>
          </div>
          <iframe
            src={stream.webviewUrl}
            title={`Stream ${stream.id} embedded media`}
            className="w-full h-44 rounded-2xl bg-[#090B0E] border border-white/[0.08]"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="autoplay; encrypted-media"
          />
        </div>
      )}
    </article>
  );
};
