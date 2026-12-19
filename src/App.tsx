import { useEffect, useMemo, useRef, useState } from 'react';
import { AudioMeterSnapshot, DualWebAudioEngine, StreamId } from './audio/DualWebAudioEngine';
import { ExternalAppsPanel } from './components/ExternalAppsPanel';
import { FloatingGlassDock } from './components/FloatingGlassDock';
import { MediaSourceModal } from './components/MediaSourceModal';
import { OutputDeviceSheet } from './components/OutputDeviceSheet';
import { PodSplitCard } from './components/PodSplitCard';
import { StreamPlayerCard } from './components/StreamPlayerCard';
import {
  AppTab,
  AudioDevice,
  evaluateDevicePair,
  ExternalAppSession,
  ShizukuMode,
  StreamSlotState,
} from './types/audio';

const COVER_A_URL = '/src/assets/images/cover_stream_a_1796745698994.jpg';
const COVER_B_URL = '/src/assets/images/cover_stream_b_1796745699237.jpg';

const BASE_DEVICES: AudioDevice[] = [
  {
    id: 'living-room-speaker',
    name: 'Living Room Speaker',
    transport: 'a2dp',
    codecLabel: 'Classic A2DP',
    sampleRateLabel: '44.1 kHz',
    batteryPercent: 64,
  },
  {
    id: 'galaxy-buds-3',
    name: 'Galaxy Buds3 Pro',
    transport: 'le_audio',
    codecLabel: 'LE Audio · LC3',
    sampleRateLabel: '48 kHz',
    batteryPercent: 86,
  },
  {
    id: 'usb-c-dac',
    name: 'USB-C Headphones',
    transport: 'usb_wired',
    codecLabel: 'USB Audio · PCM',
    sampleRateLabel: '96 kHz',
  },
  {
    id: 'phone-speaker',
    name: 'Phone Speaker',
    transport: 'speaker',
    codecLabel: 'Built-in Stereo',
    sampleRateLabel: '48 kHz',
  },
];

const INITIAL_EXTERNAL_APPS: ExternalAppSession[] = [
  {
    packageName: 'com.spotify.music',
    appName: 'Spotify',
    trackTitle: 'Late Night Radio',
    uid: 10284,
    isPlaying: true,
  },
  {
    packageName: 'com.zhiliaoapp.musically',
    appName: 'TikTok',
    trackTitle: 'For You Feed',
    uid: 10319,
    isPlaying: true,
  },
  {
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    trackTitle: 'Audio Deep Dive',
    uid: 10192,
    isPlaying: false,
  },
];

export default function App() {
  const engineRef = useRef<DualWebAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new DualWebAudioEngine();
  }

  const [activeTab, setActiveTab] = useState<AppTab>('output');
  const [devices, setDevices] = useState<AudioDevice[]>(BASE_DEVICES);
  const [isLeAudioSupported, setIsLeAudioSupported] = useState(false);
  const [shizukuMode, setShizukuMode] = useState<ShizukuMode>('authorized');
  const [primaryAppPackage, setPrimaryAppPackage] = useState<string>('com.spotify.music');
  const [externalDiagnostic, setExternalDiagnostic] = useState<string | null>(null);

  const [streamA, setStreamA] = useState<StreamSlotState>({
    id: 'A',
    title: 'Midnight Architecture',
    artistOrSource: 'Built-in Synth',
    sourceType: 'demo',
    artworkUrl: COVER_A_URL,
    isPlaying: false,
    volume: 0.82,
    deviceId: 'living-room-speaker',
    panMode: 'stereo',
  });

  const [streamB, setStreamB] = useState<StreamSlotState>({
    id: 'B',
    title: 'Studio Pulse Sessions',
    artistOrSource: 'Built-in Synth',
    sourceType: 'demo',
    artworkUrl: COVER_B_URL,
    isPlaying: false,
    volume: 0.76,
    deviceId: 'galaxy-buds-3',
    panMode: 'stereo',
  });

  const [podSplitEnabled, setPodSplitEnabled] = useState(false);
  const [podSplitSwapped, setPodSplitSwapped] = useState(false);

  const [meters, setMeters] = useState<AudioMeterSnapshot>({
    streamALevel: 0,
    streamBLevel: 0,
    leftEarLevel: 0,
    rightEarLevel: 0,
  });

  const [outputSheetSlot, setOutputSheetSlot] = useState<StreamId | null>(null);
  const [sourceModalSlot, setSourceModalSlot] = useState<StreamId | null>(null);

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    void navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        const realOutputs = list.filter(
          (d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.label.trim().length > 0
        );
        if (realOutputs.length > 0) {
          const mapped: AudioDevice[] = realOutputs.slice(0, 2).map((d, idx) => ({
            id: `browser-sink-${idx}`,
            name: d.label,
            transport: 'usb_wired',
            codecLabel: 'Browser Output',
            sampleRateLabel: '48 kHz',
            browserSinkId: d.deviceId,
          }));
          setDevices([...BASE_DEVICES, ...mapped]);
        }
      })
      .catch(() => {
        // Ignore browser permission restrictions cleanly
      });
  }, []);

  useEffect(() => {
    let frameId = 0;
    const tick = () => {
      if (engineRef.current) {
        setMeters(engineRef.current.getMeterSnapshot());
      }
      frameId = window.requestAnimationFrame(tick);
    };
    if (streamA.isPlaying || streamB.isPlaying) {
      frameId = window.requestAnimationFrame(tick);
    } else {
      setMeters({ streamALevel: 0, streamBLevel: 0, leftEarLevel: 0, rightEarLevel: 0 });
    }
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [streamA.isPlaying, streamB.isPlaying]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  const device1 = useMemo(
    () => devices.find((d) => d.id === streamA.deviceId) ?? devices[0],
    [devices, streamA.deviceId]
  );
  const device2 = useMemo(
    () => devices.find((d) => d.id === streamB.deviceId) ?? devices[1] ?? devices[0],
    [devices, streamB.deviceId]
  );

  const compatibility = useMemo(
    () => evaluateDevicePair(device1, device2, isLeAudioSupported),
    [device1, device2, isLeAudioSupported]
  );

  const syncPanModes = (enabled: boolean, swapped: boolean) => {
    const panA = !enabled ? 'stereo' : swapped ? 'right' : 'left';
    const panB = !enabled ? 'stereo' : swapped ? 'left' : 'right';
    engineRef.current?.setPanMode('A', panA);
    engineRef.current?.setPanMode('B', panB);
    setStreamA((prev) => ({ ...prev, panMode: panA }));
    setStreamB((prev) => ({ ...prev, panMode: panB }));
  };

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePlay = (slot: StreamId) => {
    if (slot === 'A') {
      const next = !streamA.isPlaying;
      engineRef.current?.setPlaying('A', next);
      engineRef.current?.setVolume('A', streamA.volume);
      engineRef.current?.setPanMode('A', streamA.panMode);
      setStreamA((prev) => ({ ...prev, isPlaying: next }));
    } else {
      const next = !streamB.isPlaying;
      engineRef.current?.setPlaying('B', next);
      engineRef.current?.setVolume('B', streamB.volume);
      engineRef.current?.setPanMode('B', streamB.panMode);
      setStreamB((prev) => ({ ...prev, isPlaying: next }));
    }
  };

  const handleVolumeChange = (slot: StreamId, volume: number) => {
    engineRef.current?.setVolume(slot, volume);
    if (slot === 'A') setStreamA((prev) => ({ ...prev, volume }));
    else setStreamB((prev) => ({ ...prev, volume }));
  };

  const handleTogglePodSplit = () => {
    const next = !podSplitEnabled;
    setPodSplitEnabled(next);
    syncPanModes(next, podSplitSwapped);
    if (next) {
      setStreamA((prev) => ({ ...prev, deviceId: 'galaxy-buds-3' }));
      setStreamB((prev) => ({ ...prev, deviceId: 'galaxy-buds-3' }));
    }
  };

  const handleSwapPodChannels = () => {
    const nextSwapped = !podSplitSwapped;
    setPodSplitSwapped(nextSwapped);
    syncPanModes(podSplitEnabled, nextSwapped);
  };

  const handleLoadLocalFile = (slot: StreamId, file: File) => {
    const objectUrl = URL.createObjectURL(file);
    engineRef.current?.loadMediaUrl(slot, objectUrl);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artistOrSource: 'Local File',
      sourceType: 'local_file',
      isPlaying: true,
      webviewUrl: undefined,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleLoadDirectUrl = (slot: StreamId, url: string, title: string) => {
    engineRef.current?.loadMediaUrl(slot, url);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title,
      artistOrSource: 'Media URL',
      sourceType: 'direct_url',
      isPlaying: true,
      webviewUrl: undefined,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleLoadWebView = (slot: StreamId, url: string) => {
    engineRef.current?.setPlaying(slot, false);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title: new URL(url).hostname,
      artistOrSource: 'Web Link',
      sourceType: 'webview',
      isPlaying: false,
      webviewUrl: url,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleRestoreDemo = (slot: StreamId) => {
    engineRef.current?.resetToBuiltInDemo(slot, true);
    if (slot === 'A') {
      setStreamA((prev) => ({
        ...prev,
        title: 'Midnight Architecture',
        artistOrSource: 'Built-in Synth',
        sourceType: 'demo',
        isPlaying: true,
        webviewUrl: undefined,
      }));
    } else {
      setStreamB((prev) => ({
        ...prev,
        title: 'Studio Pulse Sessions',
        artistOrSource: 'Built-in Synth',
        sourceType: 'demo',
        isPlaying: true,
        webviewUrl: undefined,
      }));
    }
  };

  const handleSelectOutputDevice = (device: AudioDevice) => {
    if (!outputSheetSlot) return;
    if (device.browserSinkId) {
      void engineRef.current?.setSinkDevice(outputSheetSlot, device.browserSinkId);
    }
    if (outputSheetSlot === 'A') {
      setStreamA((prev) => ({ ...prev, deviceId: device.id }));
    } else {
      setStreamB((prev) => ({ ...prev, deviceId: device.id }));
    }
    setExternalDiagnostic(null);
  };

  const handleApplyDualRoute = () => {
    const primaryApp =
      INITIAL_EXTERNAL_APPS.find((a) => a.packageName === primaryAppPackage) ??
      INITIAL_EXTERNAL_APPS[0];

    if (shizukuMode !== 'authorized') {
      setExternalDiagnostic(
        `Shizuku is ${shizukuMode === 'permission_required' ? 'waiting for permission' : 'off'}. Enable Shizuku or open Samsung Separate App Sound.`
      );
      return;
    }

    if (compatibility.level === 'a2dp_limited') {
      setExternalDiagnostic(
        `Requested ${primaryApp.appName} → ${device1.name} and all other apps → ${device2.name}. Classic A2DP only allows one active Bluetooth media stream on most phones—try Earbud Split (L / R) or pair one Bluetooth device with USB-C / Phone Speaker.`
      );
      return;
    }

    setExternalDiagnostic(
      `Applied route: ${primaryApp.appName} → ${device1.name} · all other apps → ${device2.name}.`
    );
  };

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9] flex flex-col">
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-28 sm:pb-32">
        <div className="mb-7 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs font-semibold tracking-wide text-slate-400 mb-1.5">
              SplitStream Audio
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              {activeTab === 'output' ? 'Media output' : 'App routing'}
            </h1>
          </div>

          {activeTab === 'output' && (
            <button
              type="button"
              onClick={() => {
                const shouldPlay = !(streamA.isPlaying && streamB.isPlaying);
                engineRef.current?.setPlaying('A', shouldPlay);
                engineRef.current?.setPlaying('B', shouldPlay);
                engineRef.current?.setVolume('A', streamA.volume);
                engineRef.current?.setVolume('B', streamB.volume);
                engineRef.current?.setPanMode('A', streamA.panMode);
                engineRef.current?.setPanMode('B', streamB.panMode);
                setStreamA((prev) => ({ ...prev, isPlaying: shouldPlay }));
                setStreamB((prev) => ({ ...prev, isPlaying: shouldPlay }));
              }}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#171B24] hover:bg-[#202634] border border-white/[0.08] text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              {streamA.isPlaying && streamB.isPlaying ? 'Pause both' : 'Play both'}
            </button>
          )}
        </div>

        {activeTab === 'output' ? (
          <div className="space-y-5">
            <StreamPlayerCard
              stream={streamA}
              assignedDevice={device1}
              audioLevel={meters.streamALevel}
              accentHex="#38BDF8"
              onTogglePlay={() => handleTogglePlay('A')}
              onVolumeChange={(v) => handleVolumeChange('A', v)}
              onOpenOutputPicker={() => setOutputSheetSlot('A')}
              onOpenSourceModal={() => setSourceModalSlot('A')}
              onCloseWebView={() => handleRestoreDemo('A')}
            />

            <StreamPlayerCard
              stream={streamB}
              assignedDevice={device2}
              audioLevel={meters.streamBLevel}
              accentHex="#F59E0B"
              onTogglePlay={() => handleTogglePlay('B')}
              onVolumeChange={(v) => handleVolumeChange('B', v)}
              onOpenOutputPicker={() => setOutputSheetSlot('B')}
              onOpenSourceModal={() => setSourceModalSlot('B')}
              onCloseWebView={() => handleRestoreDemo('B')}
            />

            <PodSplitCard
              enabled={podSplitEnabled}
              swapped={podSplitSwapped}
              streamATitle={streamA.title}
              streamBTitle={streamB.title}
              leftEarLevel={meters.leftEarLevel}
              rightEarLevel={meters.rightEarLevel}
              onToggle={handleTogglePodSplit}
              onSwap={handleSwapPodChannels}
            />
          </div>
        ) : (
          <ExternalAppsPanel
            devices={devices}
            externalApps={INITIAL_EXTERNAL_APPS}
            primaryAppPackage={primaryAppPackage}
            device1Id={device1.id}
            device2Id={device2.id}
            compatibility={compatibility}
            shizukuMode={shizukuMode}
            isLeAudioSupported={isLeAudioSupported}
            onSelectPrimaryApp={setPrimaryAppPackage}
            onPickDevice1={() => setOutputSheetSlot('A')}
            onPickDevice2={() => setOutputSheetSlot('B')}
            onChangeShizukuMode={(mode) => {
              setShizukuMode(mode);
              setExternalDiagnostic(null);
            }}
            onToggleLeAudio={() => {
              setIsLeAudioSupported((v) => !v);
              setExternalDiagnostic(null);
            }}
            onApplyRoute={handleApplyDualRoute}
            onSwitchToPodSplit={() => {
              if (!podSplitEnabled) handleTogglePodSplit();
              handleTabChange('output');
            }}
            diagnosticMessage={externalDiagnostic}
            onTriggerCompanionShortcut={(label) =>
              setExternalDiagnostic(`Opened ${label} on Android.`)
            }
          />
        )}
      </main>

      <FloatingGlassDock activeTab={activeTab} onSelectTab={handleTabChange} />

      <OutputDeviceSheet
        isOpen={outputSheetSlot !== null}
        targetLabel={outputSheetSlot === 'A' ? 'Device 1' : 'Device 2'}
        devices={devices}
        selectedDeviceId={outputSheetSlot === 'A' ? streamA.deviceId : streamB.deviceId}
        otherStreamDeviceId={outputSheetSlot === 'A' ? streamB.deviceId : streamA.deviceId}
        isLeAudioSupported={isLeAudioSupported}
        onSelect={handleSelectOutputDevice}
        onClose={() => setOutputSheetSlot(null)}
      />

      {sourceModalSlot && (
        <MediaSourceModal
          isOpen={Boolean(sourceModalSlot)}
          slot={sourceModalSlot}
          onClose={() => setSourceModalSlot(null)}
          onLoadFile={handleLoadLocalFile}
          onLoadDirectUrl={handleLoadDirectUrl}
          onLoadWebView={handleLoadWebView}
          onRestoreDemo={handleRestoreDemo}
        />
      )}
    </div>
  );
}
