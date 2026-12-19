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
  subtitle: string;
  uid: number;
  isPlaying: boolean;
  assignedDeviceId: string;
}

export type ShizukuMode = 'authorized' | 'permission_required' | 'not_installed';

export type AppTab = 'output' | 'external' | 'tile' | 'code';
