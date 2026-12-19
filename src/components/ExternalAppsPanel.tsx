import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Radio,
  Shield,
  Sliders,
} from 'lucide-react';
import { AudioDevice, ExternalAppSession, ShizukuMode } from '../types/audio';
import { DeviceTransportIcon } from './OutputDeviceSheet';

interface ExternalAppsPanelProps {
  devices: AudioDevice[];
  externalApps: ExternalAppSession[];
  shizukuMode: ShizukuMode;
  isLeAudioSupported: boolean;
  onChangeShizukuMode: (mode: ShizukuMode) => void;
  onToggleLeAudio: () => void;
  onPickExternalDevice: (app: ExternalAppSession) => void;
  diagnosticMessage: string | null;
  onTriggerCompanionShortcut: (label: string, intentName: string) => void;
  compact?: boolean;
}

export const ExternalAppsPanel: React.FC<ExternalAppsPanelProps> = ({
  devices,
  externalApps,
  shizukuMode,
  isLeAudioSupported,
  onChangeShizukuMode,
  onToggleLeAudio,
  onPickExternalDevice,
  diagnosticMessage,
  onTriggerCompanionShortcut,
  compact = false,
}) => {
  const [selectedIntentPreview, setSelectedIntentPreview] = useState<string | null>(null);

  const handleShortcut = (label: string, intentName: string) => {
    setSelectedIntentPreview(`${label} → ${intentName}`);
    onTriggerCompanionShortcut(label, intentName);
  };

  return (
    <section className="rounded-3xl bg-[#14171D] border border-white/[0.08] p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-semibold text-white">
            External Apps &amp; Shizuku Companion
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Tier 2 routing for Spotify, TikTok, and YouTube via MediaSessionManager + Shizuku or Samsung One UI
          </p>
        </div>
      </div>

      {/* Hardware & Privilege Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Bluetooth LE Audio capability switch */}
        <div className="rounded-2xl bg-[#0E1117] border border-white/[0.06] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300 flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#38BDF8]" />
              Bluetooth Stack
            </span>
            <button
              type="button"
              onClick={onToggleLeAudio}
              className="text-xs font-medium text-[#60A5FA] hover:text-white whitespace-nowrap"
            >
              Switch profile
            </button>
          </div>
          <div>
            <div className="text-sm font-semibold text-white">
              {isLeAudioSupported ? 'Bluetooth LE Audio (API 33+)' : 'Classic A2DP Only'}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isLeAudioSupported
                ? 'BluetoothAdapter.isLeAudioSupported() == FEATURE_SUPPORTED · Multi-stream CIS/BIS ready.'
                : 'Classic A2DP limits Android to 1 active Bluetooth sink; Speaker + BT works natively.'}
            </p>
          </div>
        </div>

        {/* Shizuku Status Selector */}
        <div className="rounded-2xl bg-[#0E1117] border border-white/[0.06] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300 flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#60A5FA]" />
              Shizuku Binder
            </span>
            <span className="text-xs font-mono text-slate-400">
              {shizukuMode === 'authorized'
                ? 'UID 2000'
                : shizukuMode === 'permission_required'
                  ? 'Pending'
                  : 'Inactive'}
            </span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#14171D] rounded-xl">
            {(
              [
                { id: 'authorized', label: 'Authorized' },
                { id: 'permission_required', label: 'Ask' },
                { id: 'not_installed', label: 'Absent' },
              ] as { id: ShizukuMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeShizukuMode(opt.id)}
                className={`flex-1 min-h-[32px] px-2 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  shizukuMode === opt.id
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Diagnostic banner */}
      {diagnosticMessage && (
        <div className="rounded-2xl bg-[#0E1117] border border-white/10 px-4 py-3 flex items-start gap-3 text-xs text-slate-200">
          {shizukuMode === 'authorized' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{diagnosticMessage}</span>
        </div>
      )}

      {/* Detected External Media Sessions */}
      <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
        {(compact ? externalApps.slice(0, 2) : externalApps).map((app) => {
          const assigned = devices.find((d) => d.id === app.assignedDeviceId) ?? devices[0];
          return (
            <div
              key={app.packageName}
              className="py-3.5 flex items-center justify-between gap-3 flex-wrap"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <span className="truncate">{app.appName}</span>
                  <span className="text-xs font-normal text-slate-500 font-mono tabular-nums">
                    UID {app.uid}
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  {app.trackTitle} · {app.isPlaying ? 'Playing' : 'Paused'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPickExternalDevice(app)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#1E2430] hover:bg-[#272F3F] border border-white/[0.08] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <DeviceTransportIcon transport={assigned.transport} className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span className="max-w-[130px] truncate">{assigned.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Samsung Companion Shortcuts */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() =>
              handleShortcut(
                'Samsung Separate App Sound',
                'com.samsung.android.settings.asbase.audio.SecSoundSeparateAppSoundActivity'
              )
            }
            className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#1C212B] hover:bg-[#242B38] border border-white/[0.08] text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Sliders className="w-4 h-4 text-[#60A5FA] shrink-0" />
              Separate App Sound
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() =>
              handleShortcut(
                'Samsung Media Output',
                'com.samsung.android.mdx.quickboard.action.MEDIA_OUTPUT'
              )
            }
            className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#1C212B] hover:bg-[#242B38] border border-white/[0.08] text-xs font-semibold text-white flex items-center justify-between gap-2 transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Radio className="w-4 h-4 text-[#38BDF8] shrink-0" />
              System Media Output
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        </div>

        {selectedIntentPreview && (
          <div className="text-xs font-mono text-slate-400 bg-[#0E1117] border border-white/[0.06] rounded-xl px-3.5 py-2.5 break-all">
            Intent dispatched: {selectedIntentPreview}
          </div>
        )}
      </div>
    </section>
  );
};
