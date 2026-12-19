import React from 'react';
import {
  Bell,
  Bluetooth,
  Headphones,
  Pause,
  Play,
  SlidersHorizontal,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { AudioDevice, StreamSlotState } from '../types/audio';

interface SystemTilePanelProps {
  streamA: StreamSlotState;
  streamB: StreamSlotState;
  deviceA: AudioDevice;
  deviceB: AudioDevice;
  podSplitEnabled: boolean;
  onOpenPanelFromTile: () => void;
  onTogglePlayA: () => void;
  onTogglePlayB: () => void;
}

const ANDROID_PERMISSIONS = [
  {
    name: 'MODIFY_AUDIO_SETTINGS',
    api: 'API 1+',
    tier: 'Tier 1 Native',
    purpose: 'Enumerate outputs via AudioManager and route ExoPlayer AudioTracks.',
  },
  {
    name: 'BLUETOOTH_CONNECT',
    api: 'Android 12+ (API 31)',
    tier: 'Tier 1 Native',
    purpose: 'Read Bluetooth device names, LE Audio status, and headset battery %.',
  },
  {
    name: 'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    api: 'Android 14+ (API 34)',
    tier: 'Tier 1 Native',
    purpose: 'Keep both ExoPlayer pipelines alive with compact ongoing notification.',
  },
  {
    name: 'POST_NOTIFICATIONS',
    api: 'Android 13+ (API 33)',
    tier: 'Tier 1 Native',
    purpose: 'Display live Stream A and Stream B output targets in notification shade.',
  },
  {
    name: 'BIND_QUICK_SETTINGS_TILE',
    api: 'API 24+ (API 34 PendingIntent)',
    tier: 'System Tile',
    purpose: 'Launch SplitStream directly from the Quick Settings shade.',
  },
  {
    name: 'BIND_NOTIFICATION_LISTENER_SERVICE',
    api: 'User Opt-in Settings',
    tier: 'Tier 2 Companion',
    purpose: 'Query MediaSessionManager.getActiveSessions for Spotify & TikTok.',
  },
];

export const SystemTilePanel: React.FC<SystemTilePanelProps> = ({
  streamA,
  streamB,
  deviceA,
  deviceB,
  podSplitEnabled,
  onOpenPanelFromTile,
  onTogglePlayA,
  onTogglePlayB,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Android Quick Settings Shade & Foreground Notification Preview */}
      <section className="lg:col-span-5 rounded-3xl bg-[#14171D] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-white">
            Quick Settings Tile &amp; Foreground Service
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Tap the SplitStream tile below to collapse the shade and open the Media Output panel.
          </p>
        </div>

        {/* Simulated One UI Quick Settings Shade */}
        <div className="rounded-3xl bg-[#0B0D11] border border-white/[0.08] p-4 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-mono tabular-nums">
            <span>09:41</span>
            <span>5G · 92%</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#171B23] p-3.5 flex items-center gap-3 text-slate-300">
              <div className="w-9 h-9 rounded-full bg-[#3B82F6]/20 text-[#60A5FA] flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">Wi-Fi</div>
                <div className="text-[11px] text-slate-400 truncate">Studio_5G</div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#171B23] p-3.5 flex items-center gap-3 text-slate-300">
              <div className="w-9 h-9 rounded-full bg-[#3B82F6]/20 text-[#60A5FA] flex items-center justify-center shrink-0">
                <Bluetooth className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">Bluetooth</div>
                <div className="text-[11px] text-slate-400 truncate">2 connected</div>
              </div>
            </div>

            {/* Interactive SplitStreamTileService Tile */}
            <button
              type="button"
              onClick={onOpenPanelFromTile}
              className="col-span-2 rounded-2xl bg-[#3B82F6] hover:bg-[#2563EB] active:scale-[0.99] p-4 flex items-center justify-between text-left transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">SplitStream</div>
                  <div className="text-xs text-blue-100 truncate">
                    {podSplitEnabled
                      ? 'L/R Pod Split Active · Tap to open'
                      : `${deviceA.name} + ${deviceB.name}`}
                  </div>
                </div>
              </div>
              <SlidersHorizontal className="w-4 h-4 text-white/90 shrink-0" />
            </button>
          </div>

          {/* Persistent MediaPlayback Foreground Notification */}
          <div className="rounded-2xl bg-[#161A22] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[#60A5FA]" />
                SplitStream Audio · MediaPlayback Service
              </span>
              <span className="text-[11px] text-slate-500">Ongoing</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-200 truncate">
                  A → {streamA.title} ({deviceA.name})
                </span>
                <button
                  type="button"
                  onClick={onTogglePlayA}
                  aria-label="Toggle Stream A from notification"
                  className="min-h-[32px] min-w-[32px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-white shrink-0"
                >
                  {streamA.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-200 truncate">
                  B → {streamB.title} ({deviceB.name})
                </span>
                <button
                  type="button"
                  onClick={onTogglePlayB}
                  aria-label="Toggle Stream B from notification"
                  className="min-h-[32px] min-w-[32px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-white shrink-0"
                >
                  {streamB.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Android 13-15 Runtime Permission & Manifest Matrix */}
      <section className="lg:col-span-7 rounded-3xl bg-[#14171D] border border-white/[0.08] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Android 13–15 Runtime Permissions &amp; Services
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Declared in AndroidManifest.xml and handled cleanly in PermissionHandler.kt
            </p>
          </div>
          <Smartphone className="w-5 h-5 text-slate-500 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Permission</th>
                <th className="py-2.5 px-3 font-medium">Target API</th>
                <th className="py-2.5 pl-3 font-medium">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {ANDROID_PERMISSIONS.map((perm) => (
                <tr key={perm.name} className="align-top">
                  <td className="py-3 pr-4">
                    <div className="font-mono text-slate-100 break-all">{perm.name}</div>
                    <div className="text-slate-500 mt-0.5">{perm.tier}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-300 font-mono whitespace-nowrap">
                    {perm.api}
                  </td>
                  <td className="py-3 pl-3 text-slate-400 leading-relaxed">{perm.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
