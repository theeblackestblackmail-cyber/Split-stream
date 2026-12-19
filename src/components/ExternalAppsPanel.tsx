import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Headphones,
  Info,
  Radio,
  Shield,
  Sliders,
} from 'lucide-react';
import {
  AudioDevice,
  ExternalAppSession,
  PairCompatibility,
  ShizukuMode,
} from '../types/audio';
import { DeviceTransportIcon } from './OutputDeviceSheet';

interface ExternalAppsPanelProps {
  devices: AudioDevice[];
  externalApps: ExternalAppSession[];
  primaryAppPackage: string;
  device1Id: string;
  device2Id: string;
  compatibility: PairCompatibility;
  shizukuMode: ShizukuMode;
  isLeAudioSupported: boolean;
  onSelectPrimaryApp: (packageName: string) => void;
  onPickDevice1: () => void;
  onPickDevice2: () => void;
  onChangeShizukuMode: (mode: ShizukuMode) => void;
  onToggleLeAudio: () => void;
  onApplyRoute: () => void;
  onSwitchToPodSplit: () => void;
  diagnosticMessage: string | null;
  onTriggerCompanionShortcut: (label: string) => void;
}

export const ExternalAppsPanel: React.FC<ExternalAppsPanelProps> = ({
  devices,
  externalApps,
  primaryAppPackage,
  device1Id,
  device2Id,
  compatibility,
  shizukuMode,
  isLeAudioSupported,
  onSelectPrimaryApp,
  onPickDevice1,
  onPickDevice2,
  onChangeShizukuMode,
  onToggleLeAudio,
  onApplyRoute,
  onSwitchToPodSplit,
  diagnosticMessage,
  onTriggerCompanionShortcut,
}) => {
  const primaryApp =
    externalApps.find((a) => a.packageName === primaryAppPackage) ?? externalApps[0];
  const secondaryApps = externalApps.filter((a) => a.packageName !== primaryApp?.packageName);
  const device1 = devices.find((d) => d.id === device1Id) ?? devices[0];
  const device2 = devices.find((d) => d.id === device2Id) ?? devices[1] ?? devices[0];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-[#13161C] border border-white/[0.08] divide-y divide-white/[0.07]">
        {/* Primary App -> Device 1 */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-slate-400">Primary app · Device 1</div>
            <div className="mt-1.5">
              <label htmlFor="primary-app-select" className="sr-only">
                Choose primary app
              </label>
              <select
                id="primary-app-select"
                value={primaryApp?.packageName ?? ''}
                onChange={(e) => onSelectPrimaryApp(e.target.value)}
                className="bg-[#0D1015] border border-white/10 rounded-xl px-3.5 py-2 text-sm font-semibold text-white focus:outline-none focus:border-[#3B82F6] min-h-[42px]"
              >
                {externalApps.map((app) => (
                  <option key={app.packageName} value={app.packageName} className="bg-[#13161C]">
                    {app.appName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onPickDevice1}
            className="min-h-[44px] px-4 py-2 rounded-full bg-[#1E2430] hover:bg-[#272F3F] border border-white/[0.08] text-sm font-medium text-white inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
          >
            <DeviceTransportIcon transport={device1.transport} className="w-4 h-4 text-[#38BDF8]" />
            <span className="max-w-[170px] truncate">{device1.name}</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* All Other Apps -> Device 2 */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-slate-400">All other apps · Device 2</div>
            <div className="mt-1 text-base font-semibold text-white">
              {secondaryApps.map((a) => a.appName).join(', ')} &amp; other audio
            </div>
          </div>

          <button
            type="button"
            onClick={onPickDevice2}
            className="min-h-[44px] px-4 py-2 rounded-full bg-[#1E2430] hover:bg-[#272F3F] border border-white/[0.08] text-sm font-medium text-white inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
          >
            <DeviceTransportIcon transport={device2.transport} className="w-4 h-4 text-[#F59E0B]" />
            <span className="max-w-[170px] truncate">{device2.name}</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Compatibility & Apply */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            {compatibility.level === 'a2dp_limited' ? (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            ) : compatibility.level === 'le_audio' ? (
              <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white">{compatibility.title}</div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{compatibility.detail}</p>
            </div>
          </div>

          {diagnosticMessage && (
            <div className="rounded-2xl bg-[#0D1015] border border-white/[0.08] px-4 py-3 text-xs text-slate-200 leading-relaxed">
              {diagnosticMessage}
            </div>
          )}

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onApplyRoute}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              Apply Route
            </button>

            {compatibility.level === 'a2dp_limited' && (
              <button
                type="button"
                onClick={onSwitchToPodSplit}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E2430] hover:bg-[#272F3F] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 text-[#38BDF8]" />
                Use Earbud Split (L / R)
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-[#13161C] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#38BDF8]" />
                Bluetooth mode
              </span>
              <button
                type="button"
                onClick={onToggleLeAudio}
                className="text-xs font-medium text-[#60A5FA] hover:text-white whitespace-nowrap"
              >
                Switch
              </button>
            </div>
            <div className="text-sm font-semibold text-white">
              {isLeAudioSupported ? 'LE Audio' : 'Classic A2DP'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#60A5FA]" />
                Shizuku
              </span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0D1015] rounded-xl">
              {(
                [
                  { id: 'authorized', label: 'On' },
                  { id: 'permission_required', label: 'Ask' },
                  { id: 'not_installed', label: 'Off' },
                ] as { id: ShizukuMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeShizukuMode(opt.id)}
                  className={`flex-1 min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
                    shizukuMode === opt.id
                      ? 'bg-[#1F2633] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-white/[0.07] pt-4 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => onTriggerCompanionShortcut('Samsung Separate App Sound')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C212B] hover:bg-[#242B38] border border-white/[0.08] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 text-[#60A5FA]" />
            Separate App Sound
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onTriggerCompanionShortcut('Samsung Media Output')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C212B] hover:bg-[#242B38] border border-white/[0.08] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5 text-[#38BDF8]" />
            Media Output
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </section>
    </div>
  );
};
