import React from 'react';
import { Bluetooth, Check, Headphones, Smartphone, Speaker, Usb, X } from 'lucide-react';
import { AudioDevice, TransportType } from '../types/audio';

interface OutputDeviceSheetProps {
  isOpen: boolean;
  targetLabel: string;
  devices: AudioDevice[];
  selectedDeviceId: string;
  otherStreamDeviceId?: string;
  isLeAudioSupported: boolean;
  onSelect: (device: AudioDevice) => void;
  onClose: () => void;
}

export function DeviceTransportIcon({
  transport,
  className = 'w-5 h-5',
}: {
  transport: TransportType;
  className?: string;
}) {
  switch (transport) {
    case 'le_audio':
      return <Headphones className={className} />;
    case 'a2dp':
      return <Bluetooth className={className} />;
    case 'usb_wired':
      return <Usb className={className} />;
    case 'speaker':
      return <Smartphone className={className} />;
    default:
      return <Speaker className={className} />;
  }
}

export const OutputDeviceSheet: React.FC<OutputDeviceSheetProps> = ({
  isOpen,
  targetLabel,
  devices,
  selectedDeviceId,
  otherStreamDeviceId,
  isLeAudioSupported,
  onSelect,
  onClose,
}) => {
  if (!isOpen) return null;

  const otherDevice = devices.find((d) => d.id === otherStreamDeviceId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Select output device for ${targetLabel}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl md:rounded-3xl bg-[#14171D] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-semibold text-white">Output device for {targetLabel}</h2>
            <p className="text-xs text-slate-400 mt-1">
              Enumerated from AudioManager.GET_DEVICES_OUTPUTS · Zero-root ExoPlayer routing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close output sheet"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 max-h-[65vh] overflow-y-auto divide-y divide-white/[0.06]">
          {devices.map((device) => {
            const isSelected = device.id === selectedDeviceId;
            const dualA2dpWarning =
              !isLeAudioSupported &&
              device.transport === 'a2dp' &&
              otherDevice &&
              otherDevice.transport === 'a2dp' &&
              otherDevice.id !== device.id;

            return (
              <button
                key={device.id}
                type="button"
                onClick={() => {
                  onSelect(device);
                  onClose();
                }}
                className={`w-full text-left px-4 py-3.5 min-h-[64px] flex items-center justify-between gap-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl ${
                  isSelected
                    ? 'bg-[#3B82F6]/15 text-white'
                    : 'hover:bg-white/[0.04] text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#3B82F6] text-white' : 'bg-[#1D222C] text-slate-300'
                    }`}
                  >
                    <DeviceTransportIcon transport={device.transport} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{device.name}</div>
                    <div className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5">
                      <span>{device.codecLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{device.sampleRateLabel}</span>
                      {typeof device.batteryPercent === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-300">
                            {device.batteryPercent}% battery
                          </span>
                        </>
                      )}
                    </div>
                    {dualA2dpWarning && (
                      <div className="text-xs text-amber-400 mt-1">
                        Classic A2DP supports 1 active BT sink natively; LE Audio or Speaker recommended for dual output.
                      </div>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#60A5FA] whitespace-nowrap">
                      <Check className="w-4 h-4" />
                      Active
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 whitespace-nowrap">Select</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
