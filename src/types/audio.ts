import { PanMode, StreamId } from '../audio/DualWebAudioEngine';

export type TransportType = 'le_audio' | 'a2dp' | 'usb_wired' | 'speaker';

export interface AudioDevice {
  id: string;
  name: string;
  transport: TransportType;
  codecLabel: string;
  sampleRateLabel: string;
  batteryPercent?: number;
  browserSinkId?: string;
}

export interface StreamSlotState {
  id: StreamId;
  title: string;
  artistOrSource: string;
  sourceType: 'demo' | 'local_file' | 'direct_url' | 'webview';
  artworkUrl: string;
  isPlaying: boolean;
  volume: number;
  deviceId: string;
  panMode: PanMode;
  webviewUrl?: string;
}

export interface ExternalAppSession {
  packageName: string;
  appName: string;
  trackTitle: string;
  uid: number;
  isPlaying: boolean;
}

export type CompatibilityLevel = 'native' | 'le_audio' | 'a2dp_limited';

export interface PairCompatibility {
  level: CompatibilityLevel;
  title: string;
  detail: string;
}

export type ShizukuMode = 'authorized' | 'permission_required' | 'not_installed';

export type AppTab = 'output' | 'apps';

export function evaluateDevicePair(
  device1: AudioDevice | undefined,
  device2: AudioDevice | undefined,
  isLeAudioSupported: boolean
): PairCompatibility {
  if (!device1 || !device2) {
    return {
      level: 'native',
      title: 'Select two outputs',
      detail: 'Pick Connected Device 1 for your primary app and Device 2 for all other apps.',
    };
  }

  if (device1.id === device2.id) {
    return {
      level: 'native',
      title: 'Shared output selected',
      detail: `Both slots route to ${device1.name}. Pick a second device or turn on Split Earbuds (L / R).`,
    };
  }

  const isBt1 = device1.transport === 'a2dp' || device1.transport === 'le_audio';
  const isBt2 = device2.transport === 'a2dp' || device2.transport === 'le_audio';

  if (!isBt1 || !isBt2) {
    return {
      level: 'native',
      title: 'Native zero-root split',
      detail: `${device1.name} + ${device2.name} use separate audio paths and play simultaneously without root.`,
    };
  }

  if (isLeAudioSupported && device1.transport === 'le_audio' && device2.transport === 'le_audio') {
    return {
      level: 'le_audio',
      title: 'LE Audio capable pair',
      detail: 'Both headsets support LE Audio. Independent per-app unicast routing depends on One UI firmware.',
    };
  }

  return {
    level: 'a2dp_limited',
    title: 'Classic A2DP single-stream limit',
    detail:
      'Classic Bluetooth only streams one independent media audio sink at a time on most phones. Two separate Bluetooth apps simultaneously are blocked by A2DP firmware — use Split Earbuds (L / R) or Bluetooth + USB-C/Speaker.',
  };
}
